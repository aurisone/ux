/**
 * Narration helpers. `say` may carry ElevenLabs v3/v4 audio tags ("[warmly] ...") and "..." pauses.
 * Tags steer the voice only; captions, subtitles, stitching context and the dry-run voice get the plain sentence.
 */
export const plain = (say: string) =>
  say
    .replace(/\[[^\]]*\]\s*/g, "")
    .replace(/\s*\.\.\.\s*/g, ", ") // a spoken pause reads as a comma in the caption
    .replace(/\s{2,}/g, " ")
    .trim();

const NBSP = " ";

/**
 * Keep numbers and their units on one caption line: "3.5 M", "29.6 %", "EUR 20,000", "12 days", "Q3 2026".
 * Captions are max two lines (the overlay balances them); a number split across lines reads badly.
 */
export const keepTogether = (text: string) =>
  text
    .replace(/(\d)\s+(%|M|k|K|bn|pp|x|days?|months?|years?|hours?|min)\b/g, `$1${NBSP}$2`)
    .replace(/(\d)\s+%/g, `$1${NBSP}%`)
    .replace(/\b(EUR|USD|GBP|CHF|CZK|€|\$|£)\s+(\d)/g, `$1${NBSP}$2`)
    .replace(/\b(Q[1-4]|H[12])\s+(\d{4})\b/g, `$1${NBSP}$2`);

/** Split a paragraph into sentences (one TTS chunk each). Keeps "e.g." and decimals intact. */
export function sentences(paragraph: string): string[] {
  return paragraph
    .replace(/\b(e\.g|i\.e|etc|vs)\./gi, (m) => m.replace(/\./g, "․"))
    .split(/(?<=[.!?])\s+(?=[A-Z[])/)
    .map((s) => s.replace(/․/g, ".").trim())
    .filter(Boolean);
}
