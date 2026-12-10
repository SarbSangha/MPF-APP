import type { IconName } from '@/components/ui';

/**
 * The website's hand-written copy for its Top Picks spotlight, keyed by project slug (the API has
 * no tagline, possession date or USPs). Copied from my-property-fact/src/app/(home)/components/
 * topPicksContent.js (TOP_PICKS_EDITORIAL). A pick without an entry still shows; the card just
 * leaves those parts out.
 *
 * TODO(backend #15): serve with TOP_PICKS from the app config endpoint.
 */
export interface TopPickEditorial {
  tagline?: string;
  possession?: string;
  usps?: readonly { icon: IconName; title: string; note: string }[];
}

/** The website's USP icons (Lucide leaf, users, shield-check) as Ionicons */
const ICON = {
  green: 'leaf-outline',
  amenities: 'people-outline',
  gated: 'shield-checkmark-outline',
} as const satisfies Record<string, IconName>;

export const TOP_PICK_EDITORIAL: Readonly<Record<string, TopPickEditorial>> = {
  'eldeco-7-peaks-residences': {
    tagline: 'Elevated living across 7 iconic towers',
    possession: 'Dec 2027*',
    usps: [
      { icon: ICON.green, title: 'Lush', note: 'Green Spaces' },
      { icon: ICON.amenities, title: 'World Class', note: 'Amenities' },
      { icon: ICON.gated, title: 'Gated', note: 'Community' },
    ],
  },
  'exotica-132': {
    tagline: 'Grade-A workspaces on the Noida Expressway',
    usps: [
      { icon: ICON.green, title: 'Landscaped', note: 'Open Decks' },
      { icon: ICON.amenities, title: 'Grade-A', note: 'Office Floors' },
      { icon: ICON.gated, title: 'Managed', note: 'Campus' },
    ],
  },
};

export const topPickEditorial = (slug: string): TopPickEditorial =>
  TOP_PICK_EDITORIAL[slug.trim()] ?? {};
