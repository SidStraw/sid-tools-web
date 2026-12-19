/** Splits a voice-over script into subtitle cues and formats SRT/VTT. */

export interface SubtitleOptions {
  /** Speaking rate in characters per minute, punctuation excluded. */
  rate: number;
  /** Maximum characters per cue line. */
  maxChars: number;
  /** Seconds before the first cue. */
  offset: number;
  /** Extra pause after a sentence-ending punctuation mark, in seconds. */
  pause: number;
}

export interface Cue {
  start: number;
  end: number;
  text: string;
}

const sentenceEnd = /[。！？!?…]/;
const clauseBreak = /[，、；：,;:]/;
const punctuation = /[\p{P}\s]/u;
const closing = /[」』）》〉】〕)"'”’]/;

/** Characters that count toward speaking time (letters, digits, CJK). */
export function spokenLength(text: string): number {
  let n = 0;
  for (const c of text) if (!punctuation.test(c)) n++;
  return n;
}

/** Breaks text into cue texts no longer than maxChars, preferring punctuation. */
export function splitScript(
  script: string,
  maxChars: number,
): { text: string; endsSentence: boolean }[] {
  const pieces: { text: string; endsSentence: boolean }[] = [];
  for (const rawLine of script.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    // First split at clause punctuation, keeping the mark with the clause.
    const clauses: { text: string; endsSentence: boolean }[] = [];
    let buffer = '';
    const chars = Array.from(line);
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i]!;
      buffer += c;
      const next = chars[i + 1];
      const isBreak = sentenceEnd.test(c) || clauseBreak.test(c);
      if (isBreak && !(next && (closing.test(next) || sentenceEnd.test(next)))) {
        clauses.push({ text: buffer, endsSentence: sentenceEnd.test(c) });
        buffer = '';
      }
    }
    if (buffer.trim()) clauses.push({ text: buffer, endsSentence: true });
    else if (clauses.length) clauses[clauses.length - 1]!.endsSentence = true;
    // Merge short clauses, split long ones by length.
    let current = '';
    for (const clause of clauses) {
      const cleaned = stripTrailingComma(clause.text.trim());
      if (
        current &&
        Array.from(current + cleaned).length <= maxChars &&
        !/[。！？!?]$/.test(current)
      ) {
        // The removed comma becomes a space so merged clauses still read apart.
        current += ` ${cleaned}`;
      } else {
        if (current) pieces.push({ text: current, endsSentence: false });
        current = '';
        for (const part of chunk(cleaned, maxChars)) {
          if (current) pieces.push({ text: current, endsSentence: false });
          current = part;
        }
      }
      if (clause.endsSentence) {
        pieces.push({ text: current, endsSentence: true });
        current = '';
      }
    }
    if (current) pieces.push({ text: current, endsSentence: true });
  }
  return pieces.filter((p) => p.text);
}

/** Subtitles usually drop trailing commas; keep sentence marks like ？ and ！. */
function stripTrailingComma(text: string) {
  return text.replace(/[，、；,;。]+$/u, '');
}

/** Splits evenly by length without breaking runs of Latin letters or digits. */
function chunk(text: string, maxChars: number): string[] {
  const length = Array.from(text).length;
  if (length <= maxChars) return [text];
  const size = Math.ceil(length / Math.ceil(length / maxChars));
  const tokens = text.match(/[A-Za-z0-9.,%]+|\s+|./gsu) ?? [];
  const parts: string[] = [];
  let current = '';
  for (const token of tokens) {
    const next = current + token;
    if (current.trim() && Array.from(next.trimEnd()).length > size) {
      parts.push(current.trim());
      current = token.trimStart();
    } else {
      current = next;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

export function buildCues(script: string, options: SubtitleOptions): Cue[] {
  const perChar = 60 / options.rate;
  let time = options.offset;
  return splitScript(script, options.maxChars).map((piece) => {
    const duration = Math.max(0.6, spokenLength(piece.text) * perChar);
    const cue = { start: time, end: time + duration, text: piece.text };
    time = cue.end + (piece.endsSentence ? options.pause : 0);
    return cue;
  });
}

/** Speaking rate that makes the script fill a video of the given length. */
export function rateForDuration(script: string, options: SubtitleOptions, seconds: number): number {
  const pieces = splitScript(script, options.maxChars);
  const chars = pieces.reduce((n, p) => n + spokenLength(p.text), 0);
  const pauses = pieces.filter((p) => p.endsSentence).length - 1;
  const speaking = seconds - options.offset - Math.max(0, pauses) * options.pause;
  if (chars === 0 || speaking <= 0) return NaN;
  return (chars / speaking) * 60;
}

function timestamp(seconds: number, separator: ',' | '.') {
  const ms = Math.round(seconds * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}${separator}${pad(ms % 1000, 3)}`;
}

export function toSrt(cues: readonly Cue[]): string {
  return cues
    .map((c, i) => `${i + 1}\n${timestamp(c.start, ',')} --> ${timestamp(c.end, ',')}\n${c.text}\n`)
    .join('\n');
}

export function toVtt(cues: readonly Cue[]): string {
  return `WEBVTT\n\n${cues.map((c) => `${timestamp(c.start, '.')} --> ${timestamp(c.end, '.')}\n${c.text}\n`).join('\n')}`;
}

export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)} 分 ${String(total % 60).padStart(2, '0')} 秒`;
}
