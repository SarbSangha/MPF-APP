import { configurationChips } from '@/utils/configurations';

/**
 * The configuration line on the website's project card ("3 & 4 BHK Apartments"), from
 * PropertyContainer.jsx `formatConfigChip`:
 * - BHK counts: one → "3 BHK", two → "3 & 4 BHK", more → first & last ("2 & 5 BHK");
 * - followed by the unit word from the configuration and property type: Plots, Villas, Units
 *   (commercial) or Apartments;
 * - no BHK counts: the configuration's own unit types. The website shows only the first; the app
 *   shows up to two ("Offices, Shops") so a mixed project isn't described by one of its types.
 * Delete when the API returns a display summary (backend: see src/api/domain/README.md).
 */
export function configurationSummary(
  configuration: string | null | undefined,
  propertyType: string | null | undefined,
): string | undefined {
  const raw = (configuration ?? '').trim();
  const type = (propertyType ?? '').trim();
  const blob = `${raw} ${type}`;
  const unit = /plot|land/i.test(blob)
    ? 'Plots'
    : /villa/i.test(blob)
      ? 'Villas'
      : /commercial|office|shop|retail|sco/i.test(blob)
        ? 'Units'
        : 'Apartments';

  const bhks = [...new Set([...raw.matchAll(/(\d+)\s*BHK/gi)].map((match) => match[1]))];
  if (bhks.length === 1) return `${bhks[0]} BHK ${unit}`;
  if (bhks.length > 1) return `${bhks[0]} & ${bhks[bhks.length - 1]} BHK ${unit}`;

  const types = configurationChips(raw, 2);
  if (types.length) return types.join(', ');
  return type || undefined;
}
