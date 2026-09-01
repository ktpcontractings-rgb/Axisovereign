import { trpc } from "@/lib/trpc";
import { Loader2, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";

function base64AudioUrl(base64: string, contentType: string) {
  const bytes = Uint8Array.from(window.atob(base64), character => character.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: contentType }));
}

export function BoardroomVoiceButton({ messageId, voiceName }: { messageId: number; voiceName: string }) {
  const [audioUrl, setAudioUrl] = useState<string>();
  const speech = trpc.voice.synthesizeMessage.useMutation({
    onSuccess: data => setAudioUrl(current => {
      if (current) URL.revokeObjectURL(current);
      return base64AudioUrl(data.audioBase64, data.contentType);
    }),
  });

  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);

  if (audioUrl) {
    return <div className="mt-4 border-t border-[var(--axi-line)] pt-3">
      <p className="axi-kicker mb-2">ElevenLabs voice · {voiceName}</p>
      <audio className="h-9 w-full max-w-md accent-[var(--axi-gold)]" controls autoPlay preload="metadata" src={audioUrl}>
        Your browser does not support audio playback.
      </audio>
    </div>;
  }

  return <div className="mt-4 border-t border-[var(--axi-line)] pt-3">
    <button type="button" className="axi-chip gap-2 transition-colors hover:border-[var(--axi-gold)] disabled:cursor-not-allowed disabled:opacity-50" disabled={speech.isPending} onClick={() => speech.mutate({ messageId })}>
      {speech.isPending ? <Loader2 size={13} className="animate-spin"/> : <Volume2 size={13}/>} {speech.isPending ? "Generating speech…" : `Speak as ${voiceName}`}
    </button>
    {speech.error ? <p className="mt-2 text-xs leading-5 text-red-300">{speech.error.message}</p> : null}
  </div>;
}
