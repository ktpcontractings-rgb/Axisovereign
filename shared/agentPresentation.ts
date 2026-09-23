export function compactAgentLabel(name: string) {
  const clean = name.replace(/^(Dr\.|Director|Captain|Professor)\s+/i, "").trim();
  if (!clean) return name;
  if (/^sigma(?:-2)?$/i.test(clean) || /^archimedes$/i.test(clean)) return clean;
  if (/^lattice engineering agent$/i.test(clean)) return "Lattice Eng.";
  const parts = clean.split(/\s+/);
  return parts.length === 1 ? parts[0] : parts[parts.length - 1];
}
