/**
 * Interrupt Detection — Shared module for detecting Chairman halt commands
 *
 * When the Chairman says "stop", "hold on", "pause", etc., the system should:
 * 1. Immediately abort all agent LLM streams
 * 2. NOT route the message to agents for individual acknowledgment
 * 3. Show a single brief system message (not per-agent responses)
 * 4. Resume listening for the next command
 *
 * This prevents the cascade of 19 agents each saying "Understood, stopping."
 */

/** Patterns that indicate the Chairman wants all agents to stop */
const INTERRUPT_PATTERNS = [
  /^stop$/i,
  /^stop\b/i,
  /\bstop\s*(talking|please|now|it|everything|all)\b/i,
  /^hold\s*on/i,
  /^hold\s*up/i,
  /^pause/i,
  /^wait/i,
  /^wait\s*a\s*(second|moment|minute|sec|min)/i,
  /^one\s*(second|moment|minute|sec|min)/i,
  /^shut\s*up/i,
  /^quiet/i,
  /^silence/i,
  /^enough/i,
  /^that'?s\s*enough/i,
  /^ok\s*(stop|hold|pause|wait)/i,
  /^okay\s*(stop|hold|pause|wait)/i,
  /^hey\s*(stop|hold|pause|wait)/i,
  /^everybody\s*(stop|shut|quiet|hold|pause)/i,
  /^everyone\s*(stop|shut|quiet|hold|pause)/i,
  /^all\s*(stop|shut|quiet|hold|pause)/i,
  /^let\s*me\s*(talk|speak|say|think|finish)/i,
  /^give\s*me\s*a\s*(second|moment|minute)/i,
  /^hang\s*on/i,
  /^just\s*a\s*(second|moment|minute)/i,
];

/**
 * Check if a message is an interrupt/halt command from the Chairman.
 * Returns true if the message matches any interrupt pattern.
 */
export function isInterruptCommand(message: string): boolean {
  const trimmed = message.trim();
  if (!trimmed || trimmed.length > 200) return false; // Long messages are not interrupts
  return INTERRUPT_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Get the interrupt patterns for testing purposes.
 */
export function getInterruptPatterns(): RegExp[] {
  return [...INTERRUPT_PATTERNS];
}
