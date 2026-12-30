// Count user-visible characters, including joined emoji, once per cue.
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

// Preserve grapheme clusters when a hard line break falls inside an emoji or accent.
export function splitLongClause(text, maxChars, lang) {
  const units = Array.from(graphemes.segment(text), (part) => part.segment);
  const chunks = [];
  let start = 0;
  while (units.length - start > maxChars + 4) {
    let end = start + maxChars;
    if (lang === 'en') {
      const space = units.slice(start, end + 1).lastIndexOf(' ');
      if (space > 8) end = start + space;
    }
    chunks.push(units.slice(start, end).join('').trim());
    start = end;
    while (units[start] === ' ') start++;
  }
  chunks.push(units.slice(start).join(''));
  return chunks;
}

export function readingLength(text) {
  const compact = String(text ?? '').replace(/\s+/gu, '');
  if (/^[\x00-\x7f]*$/.test(compact)) return compact.length;
  let count = 0;
  for (const _ of graphemes.segment(compact)) count++;
  return count;
}

// Reserve space for remaining cues before rounding each proportional boundary.
// A dense scene gets a smaller minimum instead of pushing cues into the next scene.
export function cueBoundaries(weights, startMs, endMs) {
  if (!weights.length) return [];
  const span = endMs - startMs;
  if (!Number.isSafeInteger(span) || span < weights.length) {
    throw new RangeError('Allow at least one millisecond per subtitle or reduce the cue count.');
  }
  const floor = Math.min(400, Math.floor(span / weights.length));
  let remaining = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = startMs;
  return weights.map((weight, i) => {
    const left = weights.length - i - 1;
    const share = Math.round((endMs - cursor) * weight / remaining);
    const end = left === 0 ? endMs : Math.min(endMs - left * floor, cursor + Math.max(floor, share));
    remaining -= weight;
    cursor = end;
    return end;
  });
}
