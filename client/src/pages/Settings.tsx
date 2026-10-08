import { useEffect, useState } from "react";
import { Brain, Database, Save, ShieldCheck } from "lucide-react";
import { DashboardLayout } from "@/components/OriginalDashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";

export default function SettingsPage() {
  const settings = trpc.continuity.get.useQuery();
  const update = trpc.continuity.update.useMutation({ onSuccess: () => void settings.refetch() });
  const [count, setCount] = useState(4);

  useEffect(() => {
    if (settings.data) setCount(settings.data.recentStatementCount);
  }, [settings.data]);

  const min = settings.data?.min ?? 1;
  const max = settings.data?.max ?? 100;
  const dirty = count !== settings.data?.recentStatementCount;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="space-y-2">
          <Badge variant="outline" className="border-emerald-400/30 text-emerald-300">OWNER CONTROL</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-white">Agent memory and continuity</h1>
          <p className="max-w-2xl text-sm leading-6 text-slate-400">
            Tune how many of an agent’s own recent Boardroom statements are placed into the next prompt. This changes the working context window only; it never deletes persistent memory.
          </p>
        </header>

        <Card className="border-emerald-400/20 bg-slate-950/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-white"><Brain className="h-4 w-4 text-emerald-300" />Recent statement reminders</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm text-slate-300">Statements included per agent</p>
                <p className="mt-1 text-xs text-slate-500">Default: 4 · Range: {min}–{max}</p>
              </div>
              <output className="text-4xl font-semibold tabular-nums text-emerald-300" aria-live="polite">{count}</output>
            </div>
            <input type="range" min={min} max={max} step={1} value={count} onChange={event => setCount(Number(event.target.value))} aria-label="Recent statements remembered in prompt" className="h-2 w-full cursor-pointer accent-emerald-400" />
            <div className="flex justify-between text-[11px] font-mono text-slate-500"><span>{min} = lean / faster</span><span>{max} = broader / slower</span></div>
            <Button disabled={!dirty || update.isPending} onClick={() => update.mutate({ recentStatementCount: count })} className="bg-emerald-500 text-slate-950 hover:bg-emerald-400">
              <Save className="mr-2 h-4 w-4" />{update.isPending ? "Saving…" : "Save continuity setting"}
            </Button>
            {settings.data && <p className="text-xs text-emerald-300/80">Saved setting: {settings.data.recentStatementCount} statements.</p>}
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          <Card className="border-slate-800 bg-slate-950/50">
            <CardHeader><CardTitle className="flex items-center gap-2 text-sm text-white"><Database className="h-4 w-4 text-sky-300" />Persistent memory</CardTitle></CardHeader>
            <CardContent className="text-sm leading-6 text-slate-400">Authorized Boardroom messages, historical memories, handoffs, and cited records remain stored and searchable independently of this slider.</CardContent>
          </Card>
          <Card className="border-slate-800 bg-slate-950/50">
            <CardHeader><CardTitle className="flex items-center gap-2 text-sm text-white"><ShieldCheck className="h-4 w-4 text-amber-300" />Sovereignty boundary</CardTitle></CardHeader>
            <CardContent className="text-sm leading-6 text-slate-400">Retrieval remains owner-scoped. Restricted Dynamic Root substance and protected bytes are not exposed by increasing this setting.</CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
