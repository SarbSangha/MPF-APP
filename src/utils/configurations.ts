/**
 * `projectConfiguration` is free text from the API, e.g.
 *   "2 BHK , 3 BHK , 4 BHK "  ·  "3 BHK-3650 sq.ft, 4 BHK-4300 sq.ft"  ·  "Shop, Office, Food Court"
 * Returns the unit types as short chip labels, in order, without duplicates or areas.
 */
export function configurationChips(raw: string | null | undefined, max = 4): string[] {
  const seen = new Set<string>();
  const chips: string[] = [];
  for (const part of (raw ?? '').split(',')) {
    // Drop the "-3650 sq.ft" area suffix and collapse whitespace
    const label = part
      .split(/-\s*\d/)[0]!
      .replace(/\s+/g, ' ')
      .trim();
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    chips.push(label);
  }
  return chips.slice(0, max);
}
