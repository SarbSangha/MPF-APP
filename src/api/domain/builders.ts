/**
 * Builders directory: the light builder list (builder/get-all: id, name, slug) grouped A–Z.
 * Names are shown trimmed (the API has e.g. " Aigin Group"); slugs are used exactly as given.
 */

export interface DirectoryBuilder {
  id: number;
  name: string;
  slug: string;
}

export interface DirectorySection {
  /** "A"–"Z", or "#" for names starting with a digit or symbol */
  title: string;
  data: DirectoryBuilder[];
}

export function builderInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    words.length > 1 ? `${words[0]![0]}${words[1]![0]}` : (words[0] ?? '').slice(0, 2);
  return letters.toUpperCase() || '?';
}

const letterOf = (name: string) => {
  const first = name.charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : '#';
};

/** A–Z sections ("#" last), names sorted case-insensitively, filtered by `query` when given. */
export function builderDirectory(
  builders: readonly { id: number; builderName: string; slugUrl: string }[],
  query = '',
): DirectorySection[] {
  const needle = query.trim().toLowerCase();
  const rows = builders
    .map((b) => ({ id: b.id, name: b.builderName.trim().replace(/\s+/g, ' '), slug: b.slugUrl }))
    .filter((b) => b.name && b.slug && (!needle || b.name.toLowerCase().includes(needle)))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  const sections = new Map<string, DirectoryBuilder[]>();
  for (const row of rows) {
    const letter = letterOf(row.name);
    sections.set(letter, [...(sections.get(letter) ?? []), row]);
  }
  return [...sections]
    .sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)))
    .map(([title, data]) => ({ title, data }));
}
