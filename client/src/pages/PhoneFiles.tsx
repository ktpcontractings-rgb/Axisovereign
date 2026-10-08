import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { HardDrive, KeyRound, Loader2, Search, Shield, Smartphone, Unplug } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { DashboardLayout } from "@/components/OriginalDashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PhoneFilesPage() {
  const utils = trpc.useUtils();
  const devices = trpc.phone.devices.useQuery(undefined, { refetchInterval: 8_000, retry: false });
  const pairing = trpc.phone.createPairing.useMutation();
  const revoke = trpc.phone.revoke.useMutation({ onSuccess: () => utils.phone.devices.invalidate() });
  const search = trpc.phone.search.useMutation();
  const importArtifact = trpc.phone.importArtifact.useMutation();
  const [keyword, setKeyword] = useState("");
  const [deviceId, setDeviceId] = useState<number | undefined>();
  const [reveal, setReveal] = useState(false);
  const devicesBeforePairing = useRef(new Set<number>());
  useEffect(() => {
    if (!reveal || !pairing.data) return;
    if (devices.data?.some(phone => !devicesBeforePairing.current.has(phone.id))) {
      setReveal(false);
      return;
    }
    const remaining = new Date(pairing.data.expiresAt).getTime() - Date.now();
    if (remaining <= 0) { setReveal(false); return; }
    const timeout = window.setTimeout(() => setReveal(false), remaining);
    return () => window.clearTimeout(timeout);
  }, [reveal, pairing.data, devices.data]);
  return <DashboardLayout><main className="min-h-screen bg-[#05070a] px-4 py-7 text-slate-100 md:px-8">
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex items-start gap-3"><Smartphone className="mt-1 h-7 w-7 text-emerald-400" aria-hidden="true"/><div>
        <p className="text-xs uppercase tracking-[0.2em] text-emerald-400">Owner-only · Rocky companion</p>
        <h1 className="mt-1 text-3xl font-semibold">Find files on your Android phone</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">The index remains on each phone. Search passes at most 20 matching filenames per phone. You or Rocky can import <strong>one requested indexed file at a time</strong> (up to 5 MB) into your private Vault while the updated companion is open and online. No complete index is uploaded.</p>
      </div></header>
      {devices.error ? <Card className="border-red-600/40 bg-red-950/20"><CardContent className="py-5 text-red-200">Owner access is required. {devices.error.message}</CardContent></Card> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-slate-800 bg-slate-950/80"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><KeyRound className="h-4 w-4 text-emerald-400"/>Pair a phone</CardTitle></CardHeader><CardContent className="space-y-3 text-sm text-slate-300">
          <p>Install the Rocky Android companion on your phone. In Android Settings, grant <strong>Allow access to manage all files</strong>, then index accessible shared files. This is an OS-level broad permission; Rocky's app uses it for read-only search.</p>
          <Button disabled={pairing.isPending || devices.isLoading || !!devices.error} onClick={async () => { devicesBeforePairing.current = new Set(devices.data?.map(phone => phone.id) ?? []); await pairing.mutateAsync({ serverUrl: window.location.origin as "https://hiveccrecov-kx7skx3g.manus.space" | "https://3000-ii0q4g0zox95bgakbor55-e9810cb5.us1.manus.computer" }); setReveal(true); }} className="bg-emerald-500 text-slate-950 hover:bg-emerald-400">Create one-time pairing code</Button>
          {pairing.error ? <p className="text-red-300">Could not create code: {pairing.error.message}</p> : null}
          {pairing.data && reveal ? <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3" role="status"><p className="text-xs text-emerald-300">Type this code into the phone companion within five minutes. It works only once.</p><div className="mt-2 flex flex-wrap items-center gap-3"><code className="break-all text-base font-bold tracking-wider text-white">{pairing.data.code}</code><Button size="sm" variant="outline" onClick={() => setReveal(false)}>Hide</Button></div><p className="mt-2 text-xs text-slate-500">Server: {pairing.data.serverUrl}</p></div> : null}
        </CardContent></Card>
        <Card className="border-slate-800 bg-slate-950/80"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Shield className="h-4 w-4 text-emerald-400"/>Paired devices</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
          {devices.isLoading ? <p className="text-slate-400">Checking your devices…</p> : null}
          {devices.data?.length === 0 ? <p className="text-slate-400">No phones paired yet. Signing in to GitHub or the website does not pair phone storage.</p> : null}
          {devices.data?.map(phone => <div key={phone.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 p-3"><div><p className="font-medium">{phone.name}</p><p className={phone.online ? "text-emerald-400" : "text-amber-300"}>{phone.online ? "Online · companion active" : "Offline · open the companion"}</p></div><Button size="sm" variant="outline" disabled={revoke.isPending} onClick={() => { if (window.confirm(`Unpair ${phone.name}? This immediately revokes its access.`)) revoke.mutate({ deviceId: phone.id }); }}>Unpair</Button></div>)}
        </CardContent></Card>
      </div>
      <Card className="border-slate-800 bg-slate-950/80"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Search className="h-4 w-4 text-emerald-400"/>Live phone search</CardTitle></CardHeader><CardContent>
        <form className="flex flex-wrap gap-3" onSubmit={event => { event.preventDefault(); if (keyword.trim().length >= 2) search.mutate({ keyword: keyword.trim(), deviceId }); }}>
          <Input aria-label="Phone filename keyword" value={keyword} onChange={event => setKeyword(event.target.value)} placeholder="Filename or extension (e.g. weld, PDF)…" className="min-w-48 flex-1 border-slate-700 bg-slate-900 text-white"/>
          <select aria-label="Search device" value={deviceId ?? "all"} onChange={event => setDeviceId(event.target.value === "all" ? undefined : Number(event.target.value))} className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"><option value="all">All online phones</option>{devices.data?.map(phone => <option key={phone.id} value={phone.id}>{phone.name}{phone.online ? " · online" : " · offline"}</option>)}</select>
          <Button type="submit" disabled={search.isPending || keyword.trim().length < 2 || !!devices.error} className="bg-emerald-500 text-slate-950 hover:bg-emerald-400">{search.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Search className="mr-2 h-4 w-4"/>}Search</Button>
        </form>
        {search.isPending ? <p role="status" className="mt-4 text-sm text-slate-400">Waiting for the active phone companion…</p> : null}
        {search.error ? <p role="alert" className="mt-4 text-sm text-red-300">{search.error.message}</p> : null}
        {search.data?.status === "offline" && !devices.data?.some(phone => phone.online && (!deviceId || phone.id === deviceId)) ? <p className="mt-4 flex items-center gap-2 text-amber-300"><Unplug className="h-4 w-4"/>No paired phone is active. Keep Rocky visible in split-screen; a stored pairing token alone is not a live connection.</p> : null}
        {search.data?.status === "offline" && devices.data?.some(phone => phone.online && (!deviceId || phone.id === deviceId)) ? <p role="status" className="mt-4 text-emerald-300">Phone connected since that search. Tap Search again for a fresh result.</p> : null}
        {search.data?.status === "timeout" ? <p className="mt-4 text-amber-300">Phone did not answer in time. Reopen the companion and try again.</p> : null}
        {search.data?.status === "answered" && !search.data.matches.length ? <p className="mt-4 text-slate-400">No accessible phone filenames matched. Try a shorter keyword; private app folders are outside Android's access.</p> : null}
        <div className="mt-4 space-y-2">{search.data?.matches.map((hit, i) => <div key={`${hit.deviceId}-${hit.relativePath}-${i}`} className="rounded-lg border border-slate-800 p-3 text-sm"><div className="flex gap-2"><HardDrive className="h-4 w-4 shrink-0 text-emerald-400"/><span className="break-all font-medium text-white">{hit.name}</span></div><p className="mt-1 break-all text-slate-400">{hit.deviceName}: {hit.relativePath}</p><p className="mt-1 text-xs text-slate-500">{hit.sizeBytes.toLocaleString()} bytes · Modified {new Date(hit.modifiedAt).toLocaleString()} · Search result only</p>{hit.sizeBytes > 5 * 1024 * 1024 ? <p className="mt-2 text-xs text-amber-300">Too large for one-file import (5 MB maximum). Choose a smaller test file.</p> : <Button className="mt-2" size="sm" variant="outline" disabled={importArtifact.isPending || hit.sizeBytes < 1} onClick={() => importArtifact.mutate({ deviceId: hit.deviceId, relativePath: hit.relativePath })}>{importArtifact.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : null}Import this file into private Vault</Button>}</div>)}</div>
        {importArtifact.data ? <p role="status" className="mt-4 text-sm text-emerald-300">{importArtifact.data.status === "imported" ? `One file imported into your Vault as document #${importArtifact.data.vaultDocumentId}. Rocky can now check its actual bytes.` : `Not imported (${importArtifact.data.status}). Keep the updated phone companion open and retry.`}</p> : null}
        {importArtifact.error ? <p role="alert" className="mt-4 text-sm text-red-300">Import failed: {importArtifact.error.message}</p> : null}
      </CardContent></Card>
      <p className="border-t border-slate-800 pt-4 text-xs leading-6 text-slate-500">Ask <Link href="/boardroom" className="text-emerald-400 underline">Rocky in the Boardroom</Link> to find and import one file on a paired phone. Android cannot expose another app's private storage, passwords, or cloud accounts to this companion. A matching filename is only a location lead; a byte hash match is not proof of technical or physical validity.</p>
    </div>
  </main></DashboardLayout>;
}
