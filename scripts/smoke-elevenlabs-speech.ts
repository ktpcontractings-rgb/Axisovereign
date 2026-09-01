import { mkdir, writeFile } from "node:fs/promises";
import { synthesizeAgentSpeech } from "../server/elevenLabs";

const outputDirectory = "/home/ubuntu/webdev-static-assets";
const outputPath = `${outputDirectory}/axi-sigma-boardroom-voice-smoke.mp3`;

const speech = await synthesizeAgentSpeech({
  agentSlug: "sigma",
  content: "Axi Sovereign Boardroom voice integration is online. Evidence boundaries remain active.",
});

await mkdir(outputDirectory, { recursive: true });
await writeFile(outputPath, Buffer.from(speech.audioBase64, "base64"));
console.log(JSON.stringify({
  outputPath,
  voiceName: speech.voiceName,
  characterCost: speech.characterCost,
  requestIdPresent: Boolean(speech.requestId),
}));
