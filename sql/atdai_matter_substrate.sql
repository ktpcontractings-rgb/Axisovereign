-- Canonical ATDAI PostgreSQL substrate. NOT part of the current MySQL runner.
-- Validated only in a disposable PostgreSQL cluster; no production application.
-- Requires the roles in atdai_disposable_roles.sql (or reviewed equivalent roles).
-- Apply as isolated DDL administrator. No runtime principal provisioning rights.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

CREATE TABLE IF NOT EXISTS public.principals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id integer UNIQUE CHECK (user_id IS NULL OR user_id > 0),
  display_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.matters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_principal_id uuid NOT NULL REFERENCES principals(id),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','closed','archived')),
  matter_type text,
  primary_jurisdiction_code text,
  jurisdiction_confidence numeric(5,4) CHECK (jurisdiction_confidence IS NULL OR jurisdiction_confidence BETWEEN 0 AND 1),
  privacy_class text NOT NULL DEFAULT 'restricted' CHECK (privacy_class IN ('public','restricted','sensitive','highly_sensitive')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.matter_participants (
  matter_id uuid NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
  principal_id uuid NOT NULL REFERENCES principals(id),
  role text NOT NULL CHECK (role IN ('owner','collaborator','lawyer','legal_aid','reviewer','agent','referral_provider')),
  access_scope jsonb NOT NULL DEFAULT '{}'::jsonb,
  added_at timestamptz NOT NULL DEFAULT now(), removed_at timestamptz,
  PRIMARY KEY (matter_id, principal_id)
);
CREATE TABLE IF NOT EXISTS public.agent_memory_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id uuid NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
  principal_id uuid NOT NULL REFERENCES principals(id),
  agent_id text NOT NULL, memory_type text NOT NULL, content text NOT NULL,
  evidence_state text NOT NULL DEFAULT 'unverified' CHECK (evidence_state IN ('unverified','source_verified','user_reported','inference','conflicting_authority','missing_facts','requires_human')),
  source_ref text, memory_hash text NOT NULL CHECK (memory_hash ~ '^[0-9a-fA-F]{64}$'),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.matter_truth_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id uuid NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
  principal_id uuid NOT NULL REFERENCES principals(id), agent_id text,
  label text NOT NULL CHECK (label IN ('unverified','source_verified','user_reported','inference','conflicting_authority','missing_facts','requires_human')),
  claim text NOT NULL, proof_hash text CHECK (proof_hash IS NULL OR proof_hash ~ '^[0-9a-fA-F]{64}$'),
  source_ref text, metadata jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.matter_checkpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id uuid NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
  principal_id uuid NOT NULL REFERENCES principals(id), agent_id text,
  checkpoint_type text NOT NULL CHECK (checkpoint_type IN ('memory','truth_tag','handoff','response','workflow')),
  state jsonb NOT NULL, state_hash text NOT NULL CHECK (state_hash ~ '^[0-9a-fA-F]{64}$'),
  previous_checkpoint_id uuid, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, matter_id, principal_id),
  FOREIGN KEY (previous_checkpoint_id, matter_id, principal_id) REFERENCES matter_checkpoints(id, matter_id, principal_id),
  CHECK (previous_checkpoint_id IS NULL OR previous_checkpoint_id <> id)
);
CREATE TABLE IF NOT EXISTS public.matter_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  matter_id uuid NOT NULL REFERENCES matters(id) ON DELETE CASCADE,
  principal_id uuid NOT NULL REFERENCES principals(id),
  record_type text NOT NULL, payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  evidence_state text NOT NULL DEFAULT 'unverified' CHECK (evidence_state IN ('unverified','source_verified','user_reported','inference','conflicting_authority','missing_facts','requires_human')),
  input_hash text CHECK (input_hash IS NULL OR input_hash ~ '^[0-9a-fA-F]{64}$'),
  output_hash text CHECK (output_hash IS NULL OR output_hash ~ '^[0-9a-fA-F]{64}$'),
  correlation_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (matter_id, correlation_id),
  CHECK (record_type NOT IN ('legacy.boardroom_message','legacy.boardroom_proposal','legacy.research_sprint','legacy.forensic_event','legacy.vault_document','legacy.truth_ledger_entry') OR (payload ? 'id' AND jsonb_typeof(payload->'id') = 'number' AND payload->>'id' ~ '^[1-9][0-9]*$'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_legacy_matter_identity ON public.matter_records(matter_id, record_type, (payload->>'id'))
  WHERE record_type IN ('legacy.boardroom_message','legacy.boardroom_proposal','legacy.research_sprint','legacy.forensic_event','legacy.vault_document','legacy.truth_ledger_entry');
CREATE INDEX IF NOT EXISTS idx_matters_owner_status ON public.matters(owner_principal_id, status);
CREATE INDEX IF NOT EXISTS idx_participants_active ON public.matter_participants(matter_id, principal_id) WHERE removed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_memory_matter_created ON public.agent_memory_records(matter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_truth_matter_created ON public.matter_truth_tags(matter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkpoint_matter_created ON public.matter_checkpoints(matter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_record_matter_created ON public.matter_records(matter_id, record_type, created_at DESC, id);
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['principals','matters','matter_participants','agent_memory_records','matter_truth_tags','matter_checkpoints','matter_records'] LOOP
    EXECUTE format('ALTER TABLE public.%I OWNER TO app_schema_owner', t);
  END LOOP;
END $$;

-- Identity is trusted server context, NOT authentication of individual SQL clients.
CREATE OR REPLACE FUNCTION public.app_current_principal_id()
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE setting text;
BEGIN
  setting := current_setting('app.current_principal_id', true);
  IF setting IS NULL OR setting !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN RETURN NULL; END IF;
  RETURN setting::uuid;
END $$;
-- The helper role has only SELECT on ACL tables and dedicated nonrecursive
-- SELECT policies. FORCE remains on; neither helper nor runtime has BYPASSRLS.
DROP FUNCTION IF EXISTS public.app_can_access_matter(uuid, uuid);
DROP FUNCTION IF EXISTS public.app_can_write_matter(uuid, uuid);
CREATE OR REPLACE FUNCTION public.app_can_access_matter(p_matter_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (SELECT 1 FROM public.matters m WHERE m.id = p_matter_id AND
    (m.owner_principal_id = public.app_current_principal_id() OR EXISTS
      (SELECT 1 FROM public.matter_participants p WHERE p.matter_id = m.id AND p.principal_id = public.app_current_principal_id() AND p.removed_at IS NULL)));
$$;
CREATE OR REPLACE FUNCTION public.app_can_write_matter(p_matter_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (SELECT 1 FROM public.matters m WHERE m.id = p_matter_id AND
    (m.owner_principal_id = public.app_current_principal_id() OR EXISTS
      (SELECT 1 FROM public.matter_participants p WHERE p.matter_id = m.id AND p.principal_id = public.app_current_principal_id() AND p.removed_at IS NULL AND p.role IN ('lawyer','legal_aid','reviewer'))));
$$;
CREATE OR REPLACE FUNCTION public.app_owns_matter(p_matter_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (SELECT 1 FROM public.matters m WHERE m.id = p_matter_id AND m.owner_principal_id = public.app_current_principal_id());
$$;
ALTER FUNCTION public.app_current_principal_id() OWNER TO app_schema_owner;
ALTER FUNCTION public.app_can_access_matter(uuid) OWNER TO app_policy_owner;
ALTER FUNCTION public.app_can_write_matter(uuid) OWNER TO app_policy_owner;
ALTER FUNCTION public.app_owns_matter(uuid) OWNER TO app_policy_owner;
REVOKE ALL ON FUNCTION public.app_current_principal_id(), public.app_can_access_matter(uuid), public.app_can_write_matter(uuid), public.app_owns_matter(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.app_current_principal_id() TO app_runtime, app_policy_owner;
GRANT EXECUTE ON FUNCTION public.app_can_access_matter(uuid), public.app_can_write_matter(uuid), public.app_owns_matter(uuid) TO app_runtime;
GRANT SELECT ON public.matters, public.matter_participants TO app_policy_owner;

ALTER TABLE public.principals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.principals FORCE ROW LEVEL SECURITY;
ALTER TABLE public.matters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matters FORCE ROW LEVEL SECURITY;
ALTER TABLE public.matter_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matter_participants FORCE ROW LEVEL SECURITY;
ALTER TABLE public.agent_memory_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_memory_records FORCE ROW LEVEL SECURITY;
ALTER TABLE public.matter_truth_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matter_truth_tags FORCE ROW LEVEL SECURITY;
ALTER TABLE public.matter_checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matter_checkpoints FORCE ROW LEVEL SECURITY;
ALTER TABLE public.matter_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matter_records FORCE ROW LEVEL SECURITY;
-- Idempotent policy replacement only on this dedicated substrate.
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT schemaname, tablename, policyname FROM pg_policies WHERE schemaname = 'public' AND tablename IN
    ('principals','matters','matter_participants','agent_memory_records','matter_truth_tags','matter_checkpoints','matter_records') LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
  END LOOP;
END $$;
CREATE POLICY acl_helper_matters ON public.matters FOR SELECT TO app_policy_owner USING (true);
CREATE POLICY acl_helper_participants ON public.matter_participants FOR SELECT TO app_policy_owner USING (true);
CREATE POLICY principals_read ON public.principals FOR SELECT TO app_runtime USING (id = public.app_current_principal_id());
CREATE POLICY matters_read ON public.matters FOR SELECT TO app_runtime USING (owner_principal_id = public.app_current_principal_id() OR public.app_can_access_matter(id));
CREATE POLICY matters_insert ON public.matters FOR INSERT TO app_runtime WITH CHECK (owner_principal_id = public.app_current_principal_id());
CREATE POLICY participants_read ON public.matter_participants FOR SELECT TO app_runtime USING (public.app_can_access_matter(matter_id));
CREATE POLICY participants_insert ON public.matter_participants FOR INSERT TO app_runtime WITH CHECK (public.app_owns_matter(matter_id));
CREATE POLICY participants_update ON public.matter_participants FOR UPDATE TO app_runtime USING (public.app_owns_matter(matter_id)) WITH CHECK (public.app_owns_matter(matter_id));
-- Matter members can read shared matter continuity; only authorized writers can
-- append records attributed to themselves. No UPDATE/DELETE on evidence rows.
CREATE POLICY memory_read ON public.agent_memory_records FOR SELECT TO app_runtime USING (public.app_can_access_matter(matter_id));
CREATE POLICY memory_insert ON public.agent_memory_records FOR INSERT TO app_runtime WITH CHECK (public.app_can_write_matter(matter_id) AND principal_id = public.app_current_principal_id());
CREATE POLICY truth_read ON public.matter_truth_tags FOR SELECT TO app_runtime USING (public.app_can_access_matter(matter_id));
CREATE POLICY truth_insert ON public.matter_truth_tags FOR INSERT TO app_runtime WITH CHECK (public.app_can_write_matter(matter_id) AND principal_id = public.app_current_principal_id());
CREATE POLICY checkpoint_read ON public.matter_checkpoints FOR SELECT TO app_runtime USING (public.app_can_access_matter(matter_id));
CREATE POLICY checkpoint_insert ON public.matter_checkpoints FOR INSERT TO app_runtime WITH CHECK (public.app_can_write_matter(matter_id) AND principal_id = public.app_current_principal_id());
CREATE POLICY records_read ON public.matter_records FOR SELECT TO app_runtime USING (public.app_can_access_matter(matter_id));
CREATE POLICY records_insert ON public.matter_records FOR INSERT TO app_runtime WITH CHECK (public.app_can_write_matter(matter_id) AND principal_id = public.app_current_principal_id());
CREATE POLICY records_status_update ON public.matter_records FOR UPDATE TO app_runtime
  USING (record_type = 'legacy.vault_document' AND public.app_can_write_matter(matter_id) AND principal_id = public.app_current_principal_id())
  WITH CHECK (record_type = 'legacy.vault_document' AND public.app_can_write_matter(matter_id) AND principal_id = public.app_current_principal_id());

-- Database guard prevents callers from replacing unrelated payload fields.
CREATE OR REPLACE FUNCTION public.app_guard_vault_status_update() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$ BEGIN
  IF OLD.record_type <> 'legacy.vault_document' OR (NEW.payload - 'status') IS DISTINCT FROM (OLD.payload - 'status')
    OR NEW.payload->>'status' NOT IN ('pending','verified','rejected') OR NOT (NEW.payload ? 'status') THEN
    RAISE EXCEPTION 'Only vault intake status may be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
ALTER FUNCTION public.app_guard_vault_status_update() OWNER TO app_schema_owner;
REVOKE ALL ON FUNCTION public.app_guard_vault_status_update() FROM PUBLIC;
DROP TRIGGER IF EXISTS vault_status_payload_guard ON public.matter_records;
CREATE TRIGGER vault_status_payload_guard BEFORE UPDATE ON public.matter_records FOR EACH ROW EXECUTE FUNCTION public.app_guard_vault_status_update();
REVOKE ALL ON public.principals, public.matters, public.matter_participants, public.agent_memory_records, public.matter_truth_tags, public.matter_checkpoints, public.matter_records FROM PUBLIC, app_runtime;
GRANT SELECT ON public.principals, public.matters, public.matter_participants, public.agent_memory_records, public.matter_truth_tags, public.matter_checkpoints, public.matter_records TO app_runtime;
GRANT INSERT ON public.matters, public.matter_participants, public.agent_memory_records, public.matter_truth_tags, public.matter_checkpoints, public.matter_records TO app_runtime;
GRANT UPDATE(removed_at, access_scope, role) ON public.matter_participants TO app_runtime;
GRANT UPDATE(payload) ON public.matter_records TO app_runtime;
-- No DELETE, table ownership, role membership, DDL, or principal INSERT to runtime.
