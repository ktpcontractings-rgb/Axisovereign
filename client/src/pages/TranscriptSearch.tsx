import { useMemo, useState } from "react";
import { Search, RotateCcw, MessageSquareText, ShieldCheck, Loader2, AlertCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardLayout } from "@/components/OriginalDashboardLayout";
import { useAuth } from "@/_core/hooks/useAuth";

function formatDate(value: Date | string | null | undefined) {
  if (!value) return "Unknown time";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown time" : date.toLocaleString();
}

function LoadingResultCard() {
  return (
    <Card className="border-slate-800 bg-slate-950/70" aria-hidden="true">
      <CardContent className="space-y-4 p-5">
        <div className="flex gap-2">
          <div className="h-5 w-24 animate-pulse rounded-full bg-slate-800" />
          <div className="h-5 w-28 animate-pulse rounded-full bg-slate-800" />
          <div className="h-5 w-20 animate-pulse rounded-full bg-slate-800" />
        </div>
        <div className="space-y-2">
          <div className="h-3 w-full animate-pulse rounded bg-slate-800" />
          <div className="h-3 w-11/12 animate-pulse rounded bg-slate-800" />
          <div className="h-3 w-3/5 animate-pulse rounded bg-slate-800" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function TranscriptSearchPage() {
  const { user } = useAuth();
  const [keyword, setKeyword] = useState("");
  const [sessionInput, setSessionInput] = useState("");
  const [submitted, setSubmitted] = useState({ keyword: "", sessionId: undefined as number | undefined });
  const sessionId = useMemo(() => {
    const value = sessionInput.trim();
    if (!value) return undefined;
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
  }, [sessionInput]);
  const search = trpc.session.searchTranscripts.useQuery(submitted, {
    enabled: Boolean(user),
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted({ keyword: keyword.trim(), sessionId });
  };
  const clear = () => {
    setKeyword("");
    setSessionInput("");
    setSubmitted({ keyword: "", sessionId: undefined });
  };

  return (
    <DashboardLayout>
      <main className="min-h-screen bg-[#05070a] px-4 py-6 text-slate-100 md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-400">Internal transcript index</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">Search Boardroom transcripts</h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">Find accessible message text by session ID or keyword. Results are scoped to your authenticated workspace and preserve the recovered-history boundary.</p>
            </div>
            <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/5 px-3 py-2 text-emerald-300"><ShieldCheck className="mr-2 h-4 w-4" />Owner-scoped search</Badge>
          </div>

          <Card className="border-slate-800 bg-slate-950/80 shadow-2xl shadow-black/20">
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Search className="h-4 w-4 text-emerald-400" />Search filters</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_180px_auto_auto]">
                <Input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="Keyword in transcript text…" aria-label="Keyword" className="border-slate-700 bg-slate-900 text-slate-100 placeholder:text-slate-500" />
                <Input value={sessionInput} onChange={(event) => setSessionInput(event.target.value.replace(/[^0-9]/g, ""))} placeholder="Session ID" inputMode="numeric" aria-label="Session ID" className="border-slate-700 bg-slate-900 text-slate-100 placeholder:text-slate-500" />
                <Button type="submit" className="bg-emerald-500 text-slate-950 hover:bg-emerald-400"><Search className="mr-2 h-4 w-4" />Search</Button>
                <Button type="button" variant="outline" onClick={clear} className="border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800"><RotateCcw className="mr-2 h-4 w-4" />Clear</Button>
              </form>
              {sessionInput && !sessionId ? <p className="mt-3 text-xs text-amber-300">Enter a positive numeric session ID, or clear this field.</p> : null}
            </CardContent>
          </Card>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-400">
            <span className="flex items-center gap-2" aria-live="polite">
              {search.isFetching ? <Loader2 className="h-4 w-4 animate-spin text-emerald-400" aria-hidden="true" /> : null}
              {search.isLoading ? "Searching…" : `${search.data?.total ?? 0} result${search.data?.total === 1 ? "" : "s"}`}
            </span>
            <span className="text-xs">Maximum 100 results per search</span>
          </div>

          {search.isLoading ? (
            <div className="mt-4 space-y-3" role="status" aria-label="Loading transcript results">
              <LoadingResultCard />
              <LoadingResultCard />
              <span className="sr-only">Searching accessible transcript messages.</span>
            </div>
          ) : null}

          {search.error ? (
            <Card className="mt-4 border-red-500/40 bg-red-950/20">
              <CardContent className="flex items-start gap-3 py-5 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" aria-hidden="true" />
                <div>
                  <p className="font-medium">Transcript search could not be completed.</p>
                  <p className="mt-1 text-red-200/80">{search.error.message}</p>
                  <Button type="button" variant="outline" size="sm" onClick={() => search.refetch()} className="mt-3 border-red-400/40 bg-transparent text-red-100 hover:bg-red-900/40">Try again</Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {!search.isLoading && !search.error && search.data?.results.length === 0 ? (
            <Card className="mt-4 border-slate-800 bg-slate-950/60">
              <CardContent className="py-10 text-center">
                <MessageSquareText className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-slate-200">
                  {submitted.keyword || submitted.sessionId ? "No transcripts matched these filters" : "No accessible transcripts yet"}
                </p>
                <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-slate-500">
                  {submitted.keyword || submitted.sessionId
                    ? "Try a shorter keyword, check the session ID, or clear the filters to search the full owner-scoped index."
                    : "Boardroom messages will appear here after they are recorded in your authenticated workspace. Historical records without recovered body text remain excluded rather than reconstructed."}
                </p>
                {submitted.keyword || submitted.sessionId ? <Button type="button" variant="outline" onClick={clear} className="mt-4 border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800">Clear filters</Button> : null}
              </CardContent>
            </Card>
          ) : null}

          <div className="mt-4 space-y-3">
            {search.data?.results.map((result) => (
              <Card key={result.messageId} className="border-slate-800 bg-slate-950/70">
                <CardContent className="p-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <Badge variant="outline" className="border-emerald-500/30 text-emerald-300">Session {result.sessionId}</Badge>
                    <Badge variant="outline" className="border-slate-700 text-slate-400">Message {result.messageId}</Badge>
                    <span>{result.role}</span><span>•</span><span>{formatDate(result.createdAt)}</span>
                    {result.sessionTitle ? <span className="ml-auto text-slate-500">{result.sessionTitle}</span> : null}
                  </div>
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-200">{result.content}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <p className="mt-8 border-t border-slate-800 pt-4 text-xs leading-6 text-slate-500">Search indexes the recovered Boardroom message rows available to this deployment. Meeting-transcript records whose original body bytes were not recovered remain metadata/hash-only and do not appear as invented text.</p>
        </div>
      </main>
    </DashboardLayout>
  );
}

export { TranscriptSearchPage };
