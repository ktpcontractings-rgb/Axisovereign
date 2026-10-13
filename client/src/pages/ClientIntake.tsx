import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clipboard,
  Download,
  FileArchive,
  FileCheck2,
  FileJson2,
  FileUp,
  FolderTree,
  Hash,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { DashboardLayout } from "@/components/OriginalDashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_MANIFEST_CHARS = 65_536;
const EMPTY_UUID = "00000000-0000-4000-8000-000000000000";

const EXAMPLE_MANIFEST = `{
  "schemaVersion": 1,
  "runtime": {
    "name": "python",
    "version": "3.11.9",
    "platform": "linux"
  },
  "dependencies": [
    { "name": "numpy", "version": "1.26.4" },
    { "name": "fpylll", "version": "0.6.4" }
  ],
  "source": {
    "revision": "REPLACE_WITH_COMMIT_OR_REVISION",
    "units": "mm",
    "generator": "generator.py"
  }
}`;

type IntakeTier = "forensic" | "digital_thread" | "qualification";
type IntakeDomain = "manufacturing" | "cryptology" | "general";
const clientIntake = trpc.clientIntake;

type SelectedFile = {
  name: string;
  size: number;
  base64: string;
};

function createRequestKey() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
    /[xy]/g,
    (character) => {
      const random = Math.floor(Math.random() * 16);
      const value = character === "x" ? random : (random & 0x3) | 0x8;
      return value.toString(16);
    },
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function formatDate(milliseconds: number) {
  const date = new Date(milliseconds);
  return Number.isNaN(date.getTime())
    ? "Unknown timestamp"
    : date.toLocaleString();
}

function isZip(fileName: string) {
  return fileName.toLowerCase().endsWith(".zip");
}

async function copyToClipboard(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied.`);
  } catch {
    const fallback = document.createElement("textarea");
    fallback.value = value;
    fallback.setAttribute("readonly", "");
    fallback.style.position = "fixed";
    fallback.style.opacity = "0";
    document.body.appendChild(fallback);
    fallback.select();
    const copied = document.execCommand("copy");
    fallback.remove();
    copied
      ? toast.success(`${label} copied.`)
      : toast.error(`Could not copy ${label.toLowerCase()}.`);
  }
}

function CopyableHash({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-800 bg-slate-950/45 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500">
            {label}
          </p>
          <code className="mt-1 block break-all font-mono text-xs leading-5 text-slate-300">
            {value}
          </code>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="shrink-0 text-slate-400 hover:text-emerald-300"
          onClick={() => void copyToClipboard(value, label)}
          aria-label={`Copy ${label}`}
        >
          <Clipboard className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

function TierBadge({ tier }: { tier: IntakeTier }) {
  const names: Record<IntakeTier, string> = {
    forensic: "Forensic",
    digital_thread: "Digital thread",
    qualification: "Qualification",
  };

  return (
    <Badge variant="outline" className="border-slate-700 text-slate-300">
      {names[tier]}
    </Badge>
  );
}

export default function ClientIntakePage() {
  const { isAuthenticated } = useAuth();
  const artifactInputRef = useRef<HTMLInputElement>(null);
  const manifestInputRef = useRef<HTMLInputElement>(null);
  const [requestKey, setRequestKey] = useState(createRequestKey);
  const [clientReference, setClientReference] = useState("");
  const [tier, setTier] = useState<IntakeTier>("forensic");
  const [domain, setDomain] = useState<IntakeDomain>("manufacturing");
  const [artifact, setArtifact] = useState<SelectedFile | null>(null);
  const [artifactReadState, setArtifactReadState] = useState<
    "idle" | "reading" | "ready"
  >("idle");
  const [manifestText, setManifestText] = useState(EXAMPLE_MANIFEST);
  const [manifestFileName, setManifestFileName] = useState<string | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const listInput = useMemo(() => ({ limit: 25, offset: 0 }), []);
  const detailInput = useMemo(
    () => ({ id: selectedId ?? EMPTY_UUID }),
    [selectedId],
  );
  const recent = clientIntake.list.useQuery(listInput, {
    enabled: isAuthenticated,
  });
  const automation = clientIntake.automation.useQuery(undefined, {
    enabled: isAuthenticated,
    refetchInterval: 5000,
  });
  const activateAutomation = clientIntake.activateAutomation.useMutation({
    onSuccess: () => {
      void automation.refetch();
      toast.success("24-hour review scheduler registered.");
    },
    onError: (e) => toast.error(e.message),
  });
  const toggleAutomation = clientIntake.setAutomation.useMutation({
    onSuccess: () => {
      void automation.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const metrics = clientIntake.metrics.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const detail = clientIntake.get.useQuery(detailInput, {
    enabled: isAuthenticated && Boolean(selectedId),
  });
  const reviewQueue = clientIntake.reviewQueue.useQuery(detailInput, {
    refetchInterval: 5000,
    enabled: isAuthenticated && Boolean(selectedId),
  });
  const sessions = trpc.session.getUserSessions.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const evaluations = clientIntake.evaluations.useQuery(detailInput, {
    refetchInterval: 5000,
    enabled: isAuthenticated && Boolean(selectedId),
  });
  const evaluate = clientIntake.evaluate.useMutation({
    onSuccess: () => {
      toast.success("Actual evidence review recorded; no approval granted.");
      void reviewQueue.refetch();
      void evaluations.refetch();
      void metrics.refetch();
    },
    onError: (e) => toast.error(e.message),
  });
  const [reviewSessionId, setReviewSessionId] = useState("");
  const activeReviewSessionId = Number(
    reviewSessionId || sessions.data?.find((s) => s.isActive)?.id || 0,
  );

  const resetDraft = () => {
    setRequestKey(createRequestKey());
    setClientReference("");
    setTier("forensic");
    setDomain("manufacturing");
    setArtifact(null);
    setArtifactReadState("idle");
    setManifestText(EXAMPLE_MANIFEST);
    setManifestFileName(null);
    setClientError(null);
    if (artifactInputRef.current) artifactInputRef.current.value = "";
    if (manifestInputRef.current) manifestInputRef.current.value = "";
  };

  const submit = clientIntake.submit.useMutation({
    onSuccess: () => {
      toast.success("Artifact received for pending review.");
      resetDraft();
      void recent.refetch();
      void metrics.refetch();
    },
    onError: (error) => {
      toast.error(
        error.message ||
          "The intake could not be submitted. Retry uses the same request key.",
      );
    },
  });
  const download = clientIntake.download.useMutation();

  const markDraftChanged = () => {
    setRequestKey(createRequestKey());
    setClientError(null);
  };

  const updateReference = (value: string) => {
    setClientReference(value);
    markDraftChanged();
  };

  const updateTier = (value: IntakeTier) => {
    setTier(value);
    markDraftChanged();
  };

  const updateDomain = (value: IntakeDomain) => {
    setDomain(value);
    markDraftChanged();
  };

  const updateManifestText = (value: string) => {
    setManifestText(value);
    setManifestFileName(null);
    markDraftChanged();
  };

  const onArtifactSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    markDraftChanged();
    setArtifact(null);
    setArtifactReadState(file ? "reading" : "idle");

    if (!file) return;
    if (file.size > MAX_BYTES) {
      setArtifactReadState("idle");
      setClientError(
        `Artifact exceeds the ${formatBytes(MAX_BYTES)} intake limit.`,
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const delimiter = result.indexOf(",");
      const base64 = delimiter >= 0 ? result.slice(delimiter + 1) : "";

      if (!base64) {
        setArtifactReadState("idle");
        setClientError(
          "The selected artifact could not be encoded for intake.",
        );
        return;
      }

      setArtifact({ name: file.name, size: file.size, base64 });
      setArtifactReadState("ready");
    };
    reader.onerror = () => {
      setArtifactReadState("idle");
      setClientError("The selected artifact could not be read.");
    };
    reader.readAsDataURL(file);
  };

  const onManifestSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    markDraftChanged();
    if (!file) return;

    if (file.size > MAX_MANIFEST_CHARS) {
      setClientError(
        `Manifest file exceeds the ${MAX_MANIFEST_CHARS.toLocaleString()} character limit.`,
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      setManifestText(text);
      setManifestFileName(file.name);
    };
    reader.onerror = () =>
      setClientError("The manifest file could not be read.");
    reader.readAsText(file);
  };

  const validateSubmission = () => {
    const errors: string[] = [];
    const trimmedReference = clientReference.trim();
    const trimmedManifest = manifestText.trim();

    if (!artifact) errors.push("Choose an artifact no larger than 5 MiB.");
    if (artifactReadState === "reading")
      errors.push("Wait for the artifact to finish reading.");
    if (trimmedReference.length < 1 || trimmedReference.length > 120) {
      errors.push("Client reference must be between 1 and 120 characters.");
    }
    if (manifestText.length > MAX_MANIFEST_CHARS) {
      errors.push(
        `Manifest must not exceed ${MAX_MANIFEST_CHARS.toLocaleString()} characters.`,
      );
    }
    if (!trimmedManifest && artifact && !isZip(artifact.name)) {
      errors.push(
        "A sidecar JSON manifest is required unless the artifact is a ZIP with a root manifest.json.",
      );
    }
    if (trimmedManifest) {
      try {
        const parsed = JSON.parse(trimmedManifest) as unknown;
        if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") {
          errors.push("Manifest JSON must be an object.");
        }
      } catch {
        errors.push("Manifest must be valid JSON.");
      }
    }

    return errors;
  };

  const submitArtifact = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateSubmission();
    if (errors.length > 0 || !artifact) {
      setClientError(errors.join(" "));
      return;
    }

    setClientError(null);
    submit.mutate({
      requestKey,
      fileName: artifact.name,
      fileContent: artifact.base64,
      clientReference: clientReference.trim(),
      tier,
      domain,
      manifestText: manifestText.trim(),
    });
  };

  const handleSecureDownload = async (kind: "artifact" | "manifest") => {
    if (!selectedId) return;
    try {
      const authorizedDownload = await download.mutateAsync({
        id: selectedId,
        kind,
      });
      window.open(authorizedDownload.url, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "The authorized download link could not be created.",
      );
    }
  };

  const receiptJson = detail.data
    ? JSON.stringify(
        {
          receiptVersion: 1,
          ...detail.data.receipt,
          reviewBoundary: detail.data.reviewBoundary,
        },
        null,
        2,
      )
    : "";

  const downloadReceipt = () => {
    if (!detail.data || !receiptJson) return;
    const blob = new Blob([receiptJson], { type: "application/json" });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `${detail.data.id}-receipt.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-6 pb-8">
        <header className="space-y-3">
          <Badge
            variant="outline"
            className="border-emerald-400/30 text-emerald-300"
          >
            CLIENT ARTIFACT INTAKE
          </Badge>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight text-white">
                Submit an artifact for controlled review
              </h1>
              <p className="max-w-3xl text-sm leading-6 text-slate-400">
                Upload a bounded artifact and its declared manifest into your
                authenticated, owner-scoped submission namespace. Every
                submission begins in pending review.
              </p>
            </div>
            <div className="rounded-md border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-xs leading-5 text-amber-100/85 sm:max-w-xs">
              Do not upload secrets or regulated technical data unless this
              deployment has been approved for that use.
            </div>
          </div>
        </header>

        <section
          aria-label="Automatic 24-hour review shift"
          className="rounded-lg border border-emerald-800/60 bg-emerald-950/25 p-4 text-sm text-emerald-100"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold">
              24-hour shifts · Rocky → domain reviewers
            </p>
            {!automation.data?.scheduleRegistered && (
              <Button
                type="button"
                size="sm"
                disabled={activateAutomation.isPending}
                onClick={() => activateAutomation.mutate()}
              >
                Activate after publishing (one time)
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!automation.data || toggleAutomation.isPending}
              onClick={() =>
                toggleAutomation.mutate({ enabled: !automation.data?.enabled })
              }
            >
              {automation.data?.enabled
                ? "Pause automatic queue"
                : "Resume automatic queue"}
            </Button>
          </div>
          <p className="mt-2">
            {automation.data?.scheduleRegistered
              ? automation.data.enabled
                ? "Scheduler registered · automatic queue enabled"
                : "Automatic queue paused"
              : "Automatic queue prepared · publish this version; the first submission activates the scheduler automatically"}
            . One internal evidence review at a time; queued work runs without
            an open browser.
          </p>
          <p className="mt-2 text-xs">
            Queued {automation.data?.queued ?? "…"} · Running{" "}
            {automation.data?.running ?? "…"} · Completed{" "}
            {automation.data?.completed ?? "…"} · Blocked{" "}
            {automation.data?.blocked ?? "…"}
          </p>
          <p className="mt-1 text-xs">
            Last server callback:{" "}
            {automation.data?.lastCallbackAtMs
              ? new Date(automation.data.lastCallbackAtMs).toLocaleString()
              : "Not yet observed"}
            . Shift ends:{" "}
            {automation.data
              ? new Date(automation.data.shiftEndsAtMs).toLocaleString()
              : "…"}
            ; the next 24-hour shift continues automatically.
          </p>
          <p className="mt-2 text-xs text-slate-300">
            Rocky retrieves managed evidence and checks hashes; phone files
            require that paired phone online. No code execution, fabrication,
            licensing, or external release.
          </p>
          {automation.error && (
            <p role="alert" className="mt-2 text-red-300">
              {automation.error.message}
            </p>
          )}
        </section>
        {metrics.error && (
          <p role="alert" className="text-sm text-red-300">
            Metrics unavailable: {metrics.error.message}
          </p>
        )}
        <section
          aria-label="Observed intake metrics"
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          {[
            [
              "Sources ingested",
              metrics.data ? String(metrics.data.sourcesIngested) : "…",
            ],
            [
              "Pending review handoffs",
              metrics.data ? String(metrics.data.reviewsPending) : "…",
            ],
            [
              "Actual reviews completed",
              metrics.data ? String(metrics.data.reviewsCompleted) : "…",
            ],
            ["Artifact retrieval latency", "Not measured"],
          ].map(([label, value]) => (
            <Card key={label} className="border-slate-800 bg-slate-950/60">
              <CardContent className="pt-4">
                <p className="text-xs text-slate-400">{label}</p>
                <p className="mt-2 text-xl font-semibold text-emerald-300">
                  {value}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>
        <p className="text-xs leading-5 text-slate-500">
          Last intake:{" "}
          {metrics.data?.lastSuccessfulIntakeAtMs != null
            ? formatDate(metrics.data.lastSuccessfulIntakeAtMs)
            : "None recorded"}{" "}
          · Last actual review:{" "}
          {metrics.data?.lastSuccessfulAgentReview
            ? metrics.data.lastSuccessfulAgentReview.reviewerSlug +
              " · " +
              formatDate(metrics.data.lastSuccessfulAgentReview.completedAtMs)
            : "None recorded"}
          . Memory growth is not instrumented; uploads are not memories.
        </p>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <Card className="border-emerald-400/20 bg-slate-950/70 shadow-[0_0_30px_rgba(16,185,129,0.04)]">
            <CardHeader className="border-b border-slate-800/80">
              <CardTitle className="flex items-center gap-2 text-base text-white">
                <FileUp className="h-4 w-4 text-emerald-300" />
                Artifact submission
              </CardTitle>
              <CardDescription className="leading-6 text-slate-400">
                Files are limited to {formatBytes(MAX_BYTES)}. Submitted code
                and declared dependencies are not executed or installed by this
                intake.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <form className="space-y-6" onSubmit={submitArtifact} noValidate>
                <div className="grid gap-5 md:grid-cols-2">
                  <label
                    className="space-y-2 text-sm font-medium text-slate-200"
                    htmlFor="client-reference"
                  >
                    Client reference
                    <Input
                      id="client-reference"
                      value={clientReference}
                      onChange={(event) => updateReference(event.target.value)}
                      maxLength={120}
                      placeholder="e.g. CAL-2026-014"
                      aria-describedby="client-reference-help"
                      className="border-slate-700 bg-slate-950/60 text-slate-100 placeholder:text-slate-600"
                    />
                    <span
                      id="client-reference-help"
                      className="block text-xs font-normal text-slate-500"
                    >
                      1–120 characters; used to identify this review request.
                    </span>
                  </label>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <label
                      className="space-y-2 text-sm font-medium text-slate-200"
                      htmlFor="intake-tier"
                    >
                      Intake tier
                      <select
                        id="intake-tier"
                        value={tier}
                        onChange={(event) =>
                          updateTier(event.target.value as IntakeTier)
                        }
                        className="h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 text-sm text-slate-100 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20"
                      >
                        <option value="forensic">Forensic</option>
                        <option value="digital_thread">Digital thread</option>
                        <option value="qualification">Qualification</option>
                      </select>
                    </label>
                    <label
                      className="space-y-2 text-sm font-medium text-slate-200"
                      htmlFor="intake-domain"
                    >
                      Domain
                      <select
                        id="intake-domain"
                        value={domain}
                        onChange={(event) =>
                          updateDomain(event.target.value as IntakeDomain)
                        }
                        className="h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 text-sm text-slate-100 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20"
                      >
                        <option value="manufacturing">Manufacturing</option>
                        <option value="cryptology">Cryptology</option>
                        <option value="general">General</option>
                      </select>
                    </label>
                  </div>
                </div>

                <div className="rounded-lg border border-dashed border-emerald-400/30 bg-emerald-400/[0.03] p-4">
                  <label
                    className="flex cursor-pointer flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                    htmlFor="artifact-file"
                  >
                    <span className="flex items-start gap-3">
                      <span className="mt-0.5 rounded-md bg-emerald-400/10 p-2 text-emerald-300">
                        <FileArchive className="h-4 w-4" />
                      </span>
                      <span>
                        <span className="block text-sm font-medium text-slate-100">
                          Artifact file
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-slate-400">
                          Any file type, up to {formatBytes(MAX_BYTES)}. The
                          file payload remains local to this form until you
                          submit.
                        </span>
                      </span>
                    </span>
                    <span className="inline-flex h-8 items-center rounded-md border border-slate-700 bg-slate-950/70 px-3 text-xs font-medium text-slate-200">
                      Choose file
                    </span>
                  </label>
                  <input
                    ref={artifactInputRef}
                    id="artifact-file"
                    type="file"
                    className="sr-only"
                    style={{ left: 0 }}
                    onChange={onArtifactSelected}
                  />
                  <div
                    className="mt-4 flex min-h-6 items-center gap-2 text-xs"
                    aria-live="polite"
                  >
                    {artifactReadState === "reading" ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-300" />{" "}
                        <span className="text-slate-300">
                          Reading selected artifact…
                        </span>
                      </>
                    ) : null}
                    {artifactReadState === "ready" && artifact ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />{" "}
                        <span className="text-slate-300">
                          {artifact.name} · {formatBytes(artifact.size)}
                        </span>
                      </>
                    ) : null}
                    {artifactReadState === "idle" && !artifact ? (
                      <span className="text-slate-500">
                        No artifact selected.
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                    <div>
                      <label
                        className="text-sm font-medium text-slate-200"
                        htmlFor="manifest-text"
                      >
                        Manifest JSON
                      </label>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        Provide a sidecar JSON manifest. A ZIP may leave this
                        blank only when a root{" "}
                        <code className="text-slate-400">manifest.json</code> is
                        included; the backend then uses that embedded manifest.
                      </p>
                    </div>
                    <label
                      className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-emerald-300 hover:text-emerald-200"
                      htmlFor="manifest-file"
                    >
                      <FileJson2 className="h-3.5 w-3.5" /> Load JSON file
                    </label>
                  </div>
                  <input
                    ref={manifestInputRef}
                    id="manifest-file"
                    type="file"
                    accept="application/json,.json"
                    className="sr-only"
                    style={{ left: 0 }}
                    onChange={onManifestSelected}
                  />
                  <Textarea
                    id="manifest-text"
                    value={manifestText}
                    onChange={(event) => updateManifestText(event.target.value)}
                    maxLength={MAX_MANIFEST_CHARS}
                    spellCheck={false}
                    className="min-h-72 resize-y border-slate-700 bg-slate-950/60 font-mono text-xs leading-5 text-slate-200 placeholder:text-slate-600"
                    aria-describedby="manifest-help"
                  />
                  <div
                    id="manifest-help"
                    className="flex flex-col justify-between gap-1 text-xs text-slate-500 sm:flex-row"
                  >
                    <span>
                      {manifestFileName
                        ? `Loaded from ${manifestFileName}.`
                        : "Example manifest shown; edit it for your artifact."}
                    </span>
                    <span>
                      {manifestText.length.toLocaleString()} /{" "}
                      {MAX_MANIFEST_CHARS.toLocaleString()} characters
                    </span>
                  </div>
                  <p className="rounded-md border border-slate-800 bg-slate-950/40 px-3 py-2 text-xs leading-5 text-slate-400">
                    Runtime and dependency versions are{" "}
                    <strong className="font-medium text-slate-300">
                      declared/pinned metadata
                    </strong>
                    ; they are not installed or empirically verified during
                    intake.
                  </p>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-500">
                      Submission request key
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <code className="break-all font-mono text-xs text-slate-400">
                        {requestKey}
                      </code>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="shrink-0 text-slate-500 hover:text-emerald-300"
                        onClick={() =>
                          void copyToClipboard(requestKey, "Request key")
                        }
                        aria-label="Copy submission request key"
                      >
                        <Clipboard className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Retries preserve this key. Editing any intake input
                      creates a new key.
                    </p>
                  </div>
                  <Button
                    type="submit"
                    disabled={
                      submit.isPending || artifactReadState === "reading"
                    }
                    className="bg-emerald-500 text-slate-950 hover:bg-emerald-400 sm:shrink-0"
                  >
                    {submit.isPending ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <ShieldCheck />
                    )}
                    {submit.isPending
                      ? "Submitting…"
                      : "Submit & queue automatic reviews"}
                  </Button>
                </div>

                {clientError ? (
                  <p
                    className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm leading-5 text-red-200"
                    role="alert"
                  >
                    {clientError}
                  </p>
                ) : null}
                {submit.error ? (
                  <p
                    className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm leading-5 text-red-200"
                    role="alert"
                  >
                    {submit.error.message}
                  </p>
                ) : null}
              </form>
            </CardContent>
          </Card>

          <Card className="h-fit border-slate-800 bg-slate-950/55">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-white">
                <LockKeyhole className="h-4 w-4 text-amber-300" />
                What happens next
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm leading-6 text-slate-400">
              <div className="flex gap-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-300" />
                <p>
                  Submitted bytes and declared manifest are recorded for your
                  authenticated owner scope.
                </p>
              </div>
              <div className="flex gap-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-300" />
                <p>
                  The item remains{" "}
                  <strong className="font-medium text-slate-200">
                    pending review
                  </strong>
                  ; reviewers and warnings appear with the submission record.
                </p>
              </div>
              <div className="flex gap-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-300" />
                <p>
                  No submitted code is run and no declared package or dependency
                  is installed.
                </p>
              </div>
              <div className="rounded-md border border-amber-400/20 bg-amber-400/5 p-3 text-xs leading-5 text-amber-100/80">
                A digest identifies received bytes. It is not a signature, WORM
                storage assertion, or compliance certification.
              </div>
            </CardContent>
          </Card>
        </div>

        <section
          className="space-y-4"
          aria-labelledby="recent-submissions-title"
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <Badge
                variant="outline"
                className="border-slate-700 text-slate-400"
              >
                OWNER-SCOPED HISTORY
              </Badge>
              <h2
                id="recent-submissions-title"
                className="mt-2 text-xl font-semibold text-white"
              >
                Recent submissions
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                The most recent 25 submitted artifacts in this namespace.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-slate-700 text-slate-300 hover:bg-slate-800"
              onClick={() => void recent.refetch()}
              disabled={recent.isLoading}
            >
              <RefreshCw className={recent.isLoading ? "animate-spin" : ""} />{" "}
              Refresh
            </Button>
          </div>

          {recent.error ? (
            <p
              className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
              role="alert"
            >
              Could not load recent submissions: {recent.error.message}
            </p>
          ) : null}
          {recent.isLoading ? (
            <Card className="border-slate-800 bg-slate-950/50">
              <CardContent className="flex items-center gap-3 py-10 text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-300" />
                Loading owner-scoped submissions…
              </CardContent>
            </Card>
          ) : null}
          {!recent.isLoading &&
          !recent.error &&
          (recent.data?.items.length ?? 0) === 0 ? (
            <Card className="border-slate-800 bg-slate-950/50">
              <CardContent className="py-10 text-center">
                <FileCheck2 className="mx-auto h-5 w-5 text-slate-600" />
                <p className="mt-3 text-sm text-slate-300">
                  No submissions yet.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Your submitted artifacts will appear here as pending review.
                </p>
              </CardContent>
            </Card>
          ) : null}
          {recent.data?.items.length ? (
            <div className="space-y-3">
              {recent.data.items.map((item) => (
                <Card
                  key={item.id}
                  className={`border-slate-800 bg-slate-950/50 transition-colors ${selectedId === item.id ? "border-emerald-400/40 bg-emerald-400/[0.03]" : ""}`}
                >
                  <CardContent className="pt-6">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className="bg-amber-400/15 text-amber-200 hover:bg-amber-400/15">
                            PENDING REVIEW
                          </Badge>
                          <Badge
                            variant="outline"
                            className={
                              item.manifestState === "complete"
                                ? "border-emerald-400/30 text-emerald-300"
                                : "border-amber-400/30 text-amber-200"
                            }
                          >
                            Manifest {item.manifestState}
                          </Badge>
                          <TierBadge tier={item.tier} />
                          <span className="text-xs text-slate-500">
                            {item.domain.replace("_", " ")}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-slate-100">
                            {item.clientReference}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {item.fileName} · {formatBytes(item.fileSizeBytes)}{" "}
                            · {formatDate(item.createdAtMs)}
                          </p>
                        </div>
                        <CopyableHash
                          label="Artifact SHA-256"
                          value={item.artifactSha256}
                        />
                        {item.warnings.length > 0 ? (
                          <p className="flex items-start gap-2 text-xs leading-5 text-amber-200/80">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            {item.warnings.join(" · ")}
                          </p>
                        ) : null}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="border-slate-700 text-slate-200 hover:bg-slate-800 lg:mt-1"
                        onClick={() => setSelectedId(item.id)}
                      >
                        <FolderTree />{" "}
                        {selectedId === item.id ? "Inspecting" : "Inspect"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {recent.data.hasMore ? (
                <p className="text-center text-xs text-slate-500">
                  More submissions are available; this MVP currently shows the
                  first 25.
                </p>
              ) : null}
            </div>
          ) : null}
        </section>

        {selectedId ? (
          <section aria-labelledby="detail-inspector-title">
            <Card className="border-emerald-400/20 bg-slate-950/70">
              <CardHeader className="border-b border-slate-800/80">
                <CardTitle
                  id="detail-inspector-title"
                  className="flex items-center gap-2 text-base text-white"
                >
                  <Hash className="h-4 w-4 text-emerald-300" />
                  Submission detail inspector
                </CardTitle>
                <CardDescription className="text-slate-400">
                  Receipt, validated manifest, bounded inventory, and authorized
                  download actions for the selected submission.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                {detail.isLoading ? (
                  <div className="flex items-center gap-3 py-8 text-sm text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-300" />
                    Loading submission detail…
                  </div>
                ) : null}
                {detail.error ? (
                  <p
                    className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200"
                    role="alert"
                  >
                    Could not load the selected submission:{" "}
                    {detail.error.message}
                  </p>
                ) : null}
                {detail.data ? (
                  <div className="space-y-6">
                    <div className="flex flex-col justify-between gap-4 rounded-lg border border-slate-800 bg-slate-950/45 p-4 lg:flex-row lg:items-center">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white">
                          {detail.data.clientReference}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {detail.data.fileName} ·{" "}
                          {formatBytes(detail.data.fileSizeBytes)} ·{" "}
                          {formatDate(detail.data.createdAtMs)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="border-slate-700 text-slate-200 hover:bg-slate-800"
                          onClick={() =>
                            void copyToClipboard(receiptJson, "Receipt JSON")
                          }
                        >
                          <Clipboard />
                          Copy receipt JSON
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="border-slate-700 text-slate-200 hover:bg-slate-800"
                          onClick={downloadReceipt}
                        >
                          <Download />
                          Download receipt JSON
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="border-slate-700 text-slate-200 hover:bg-slate-800"
                          onClick={() => void handleSecureDownload("artifact")}
                          disabled={download.isPending}
                        >
                          <Download />
                          Artifact
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="border-slate-700 text-slate-200 hover:bg-slate-800"
                          onClick={() => void handleSecureDownload("manifest")}
                          disabled={download.isPending}
                        >
                          <Download />
                          Manifest
                        </Button>
                      </div>
                    </div>

                    <div className="grid gap-3 lg:grid-cols-3">
                      <CopyableHash
                        label="Artifact SHA-256"
                        value={detail.data.artifactSha256}
                      />
                      <CopyableHash
                        label="Manifest SHA-256"
                        value={detail.data.manifestSha256}
                      />
                      <CopyableHash
                        label="Receipt hash"
                        value={detail.data.receiptHash}
                      />
                    </div>

                    <div className="grid gap-6 xl:grid-cols-2">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className="bg-amber-400/15 text-amber-200 hover:bg-amber-400/15">
                            PENDING REVIEW
                          </Badge>
                          <Badge
                            variant="outline"
                            className={
                              detail.data.manifestState === "complete"
                                ? "border-emerald-400/30 text-emerald-300"
                                : "border-amber-400/30 text-amber-200"
                            }
                          >
                            Manifest {detail.data.manifestState}
                          </Badge>
                          <TierBadge tier={detail.data.tier} />
                        </div>
                        <div className="rounded-lg border border-slate-800 bg-slate-950/45 p-4">
                          <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">
                            Validated manifest
                          </p>
                          <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-md border border-slate-800 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-300">
                            {JSON.stringify(detail.data.manifest, null, 2)}
                          </pre>
                        </div>
                        <div className="rounded-lg border border-slate-800 bg-slate-950/45 p-4 text-sm leading-6 text-slate-400">
                          <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">
                            Review boundary
                          </p>
                          <p className="mt-2">{detail.data.reviewBoundary}</p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="rounded-lg border border-slate-800 bg-slate-950/45 p-4">
                          <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">
                            Inventory
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Maximum {detail.data.intakeLimits.maxZipEntries} ZIP
                            entries and{" "}
                            {formatBytes(
                              detail.data.intakeLimits.maxExpandedBytes,
                            )}{" "}
                            expanded bytes; submitted file limit{" "}
                            {formatBytes(detail.data.intakeLimits.maxBytes)}.
                          </p>
                          {detail.data.inventory.length ? (
                            <div className="mt-4 space-y-3">
                              {detail.data.inventory.map((entry) => (
                                <div
                                  key={`${entry.name}-${entry.sha256}`}
                                  className="rounded-md border border-slate-800 bg-slate-950 p-3"
                                >
                                  <p className="break-all font-mono text-xs text-slate-200">
                                    {entry.name}
                                  </p>
                                  <p className="mt-1 text-xs text-slate-500">
                                    {formatBytes(entry.bytes)}
                                  </p>
                                  <div className="mt-2">
                                    <CopyableHash
                                      label="Entry SHA-256"
                                      value={entry.sha256}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-4 text-sm text-slate-500">
                              No archive inventory is available for this
                              submission.
                            </p>
                          )}
                        </div>
                        <div className="rounded-lg border border-slate-800 bg-slate-950/45 p-4">
                          <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">
                            Review routing
                          </p>
                          <p className="mt-2 text-sm text-slate-400">
                            {detail.data.reviewerSlugs.length
                              ? detail.data.reviewerSlugs.join(", ")
                              : "No reviewer routing has been assigned yet."}
                          </p>
                          <p className="mt-2 text-xs text-amber-200">
                            Queued handoffs are requests, not completed reviews.
                            Automatic 24-hour shifts process Rocky and the
                            assigned reviewers in order. No per-agent Review
                            click is required.
                          </p>
                          {reviewQueue.isLoading && (
                            <p className="text-xs text-slate-400">
                              Loading handoffs…
                            </p>
                          )}
                          {reviewQueue.error && (
                            <p role="alert" className="text-xs text-red-300">
                              {reviewQueue.error.message}
                            </p>
                          )}

                          <label className="mt-3 block text-xs text-slate-300">
                            Optional manual intervention session
                            <select
                              aria-label="Review Boardroom session"
                              className="mt-2 w-full rounded border border-slate-700 bg-slate-950 p-2"
                              value={
                                reviewSessionId ||
                                String(activeReviewSessionId || "")
                              }
                              onChange={(e) =>
                                setReviewSessionId(e.target.value)
                              }
                            >
                              {!activeReviewSessionId && (
                                <option value="">
                                  Open an active Boardroom session first
                                </option>
                              )}
                              {sessions.data
                                ?.filter((s) => s.isActive)
                                .map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.title} · #{s.id}
                                  </option>
                                ))}
                            </select>
                          </label>
                          {reviewQueue.data?.handoffs.map((h) => (
                            <div
                              className="mt-3 text-xs text-slate-300"
                              key={h.id}
                            >
                              <p className="break-all">
                                #{h.id} · {h.recipientSlug} · {h.status}
                                {reviewQueue.data?.jobs.find(
                                  (j) => j.reviewerSlug === h.recipientSlug,
                                )?.state
                                  ? ` · automatic: ${reviewQueue.data.jobs.find((j) => j.reviewerSlug === h.recipientSlug)?.state}`
                                  : ""}
                              </p>
                              {h.status === "proposed" ||
                              h.status === "accepted" ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  className="mt-2"
                                  disabled={
                                    evaluate.isPending || !activeReviewSessionId
                                  }
                                  onClick={() =>
                                    evaluate.mutate({
                                      id: selectedId,
                                      sessionId: activeReviewSessionId,
                                      reviewerSlug: h.recipientSlug,
                                    })
                                  }
                                >
                                  {evaluate.isPending
                                    ? "Review in progress…"
                                    : "Manual retry / intervention"}
                                </Button>
                              ) : null}
                            </div>
                          ))}
                          {evaluations.error && (
                            <p role="alert" className="text-xs text-red-300">
                              {evaluations.error.message}
                            </p>
                          )}
                          {evaluations.data?.map((r) => (
                            <div
                              key={r.id}
                              className="mt-3 rounded border border-slate-700 p-3 text-xs text-slate-300"
                            >
                              <p>
                                {r.reviewerSlug} · {r.state}
                              </p>
                              {r.result && (
                                <>
                                  <p className="mt-2 font-semibold">
                                    {r.result.disposition} — evidence only
                                  </p>
                                  <p className="mt-2 whitespace-pre-wrap">
                                    {r.result.summary}
                                  </p>
                                  <p className="mt-2">
                                    Next: {r.result.recommendedNextAction}
                                  </p>
                                </>
                              )}
                              {r.responseSha256 && (
                                <CopyableHash
                                  label="Actual response SHA-256"
                                  value={r.responseSha256}
                                />
                              )}
                              {r.failureCode && (
                                <p className="mt-2 text-amber-200">
                                  No completed review or approval recorded.
                                  Retry may be possible.
                                </p>
                              )}
                            </div>
                          ))}
                          {detail.data.warnings.length ? (
                            <div className="mt-3 space-y-2">
                              {detail.data.warnings.map((warning) => (
                                <p
                                  className="flex items-start gap-2 text-xs leading-5 text-amber-200/80"
                                  key={warning}
                                >
                                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                  {warning}
                                </p>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-3 text-xs text-emerald-300/80">
                              No intake warnings returned.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </section>
        ) : null}
      </div>
    </DashboardLayout>
  );
}
