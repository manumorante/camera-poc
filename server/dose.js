/** Writes a dose in one way, to compare it: 5', "5 min" and "5 minutos" are the same. */
export function normalizeDose(value) {
  return value
    .toLowerCase()
    .replace(/(\d)\s*(?:''|"|″|segundos?\b|segs?\b|s\b)/g, '$1s')
    .replace(/(\d)\s*(?:'|′|minutos?\b|mins?\b)/g, '$1min')
    .replace(/\s+/g, '');
}
