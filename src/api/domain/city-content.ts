/**
 * City guide clean-up the website applies before showing `cityDescription`
 * (lib/cityMonumentImageUrl.js → sanitizeCityDescriptionHtml). CMS editors repeat the guide
 * title ("About Noida", "Property in Noida: Your Complete Guide") as a heading or a styled first
 * paragraph; the page already shows its own heading, so those are removed.
 *
 * Inline colours and link titles the website also rewrites don't matter in the app: RichText
 * ignores inline styles.
 *
 * TODO(backend): clean the stored descriptions, then delete this file.
 */

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function stripLeadingTitleParagraph(html: string): string {
  const match = /^<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(html);
  if (!match) return html;
  const text = (match[1] ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!/^(property|real estate)\s+in\s+.+guide\s*$/i.test(text)) return html;
  return html.slice(match[0].length);
}

export function cleanCityDescription(html: string | null | undefined, cityName = ''): string {
  if (!html) return '';
  let out = String(html);
  const city = cityName.trim();
  if (city) {
    const name = escapeRegExp(city);
    out = out.replace(new RegExp(`<h[1-3][^>]*>\\s*About\\s+${name}\\s*<\\/h[1-3]>`, 'gi'), '');
    out = out.replace(
      new RegExp(`<h[1-3][^>]*>\\s*Property\\s+in\\s+${name}[^<]*<\\/h[1-3]>`, 'gi'),
      '',
    );
  }
  out = out.replace(/<h[1-3][^>]*>\s*About\s+[^<]+\s*<\/h[1-3]>/gi, '');
  out = out.replace(/<h[1-3][^>]*>\s*Property\s+in\s+[^<]+<\/h[1-3]>/gi, '');
  return stripLeadingTitleParagraph(out.trim()).trim();
}
