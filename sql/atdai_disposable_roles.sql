-- DISPOSABLE DATABASE ONLY. Run with an isolated administrator before the substrate.
-- Never changes roles or data in an existing production database.
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_schema_owner') THEN
    CREATE ROLE app_schema_owner NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_policy_owner') THEN
    CREATE ROLE app_policy_owner NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB;
  END IF;
END $$;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
GRANT USAGE, CREATE ON SCHEMA public TO app_schema_owner;
GRANT USAGE ON SCHEMA public TO app_runtime, app_policy_owner;
-- No GRANT of app_schema_owner or app_policy_owner to app_runtime.
