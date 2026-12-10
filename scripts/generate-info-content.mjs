// Generates src/config/info-content.generated.ts from the website's source (read-only):
// the text of About us, Careers, Contact us and the Privacy policy, which the website keeps in
// its code, not in the API.
//   node scripts/generate-info-content.mjs
// Re-run when the website's pages change. Never edits the website folder.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const web = join(root, '..', 'my-property-fact', 'my-property-fact', 'src', 'app');
const home = join(web, '(home)');
const read = (...parts) => readFileSync(join(...parts), 'utf8');

/** The array literal assigned to `const NAME = [ ... ];`, evaluated. */
function arrayLiteral(source, name) {
  const start = source.indexOf(`const ${name} = [`);
  if (start < 0) throw new Error(`const ${name} not found`);
  const open = source.indexOf('[', start);
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '[') depth += 1;
    if (source[i] === ']') depth -= 1;
    if (depth === 0) return new Function(`return ${source.slice(open, i + 1)}`)();
  }
  throw new Error(`const ${name} is not closed`);
}

const clean = (text) =>
  text
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{"\s*"\}|\{'\s*'\}/g, ' ')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.])/g, '$1')
    .trim();

/** Text of every <tag>…</tag> in a JSX file, in order (markup removed). */
function elements(source, tag) {
  const pattern = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'g');
  return [...source.matchAll(pattern)].map((match) => clean(match[1])).filter(Boolean);
}

// ---------- Privacy policy ----------
const privacySource = read(home, 'privacy-policy', 'page.js');
const privacy = {
  sourceUrl: 'https://www.mypropertyfact.in/privacy-policy',
  title: elements(privacySource, 'h2')[0],
  updated: elements(privacySource, 'p').find((text) => text.startsWith('Last updated')) ?? '',
  sections: arrayLiteral(privacySource, 'privacySections').map((section) => ({
    id: String(section.id),
    title: section.title,
    content: section.content,
  })),
};

// ---------- Careers ----------
const careerSource = read(home, 'join-our-team', 'career.js');
const jobs = JSON.parse(read(web, '_global_components', 'job-description.json')).map((job) => ({
  id: String(job.id),
  title: String(job.postName ?? '').trim(),
  summary: String(job.shortDescription ?? '').trim(),
  location: String(job.location ?? '').trim(),
  vacancies: Number(job.noOfVacencies) || 0,
  /** HTML */
  description: String(job.longDescription ?? ''),
}));
const careers = {
  sourceUrl: 'https://www.mypropertyfact.in/join-our-team',
  perks: arrayLiteral(careerSource, 'PERKS').map(({ title, text }) => ({ title, text })),
  hiringSteps: arrayLiteral(careerSource, 'HIRING_STEPS').map(({ title, description }) => ({
    title,
    description,
  })),
  jobs,
};

// ---------- About us ----------
const hero = read(home, 'about-us', 'components', 'HeroIntroSection.jsx');
const mission = read(home, 'about-us', 'components', 'MissionSection.jsx');
const why = read(home, 'about-us', 'components', 'WhyChooseSection.jsx');
const timeline = read(home, 'about-us', 'components', 'timelineData.js').replace(
  'export const timelineData',
  'const timelineData',
);
const about = {
  sourceUrl: 'https://www.mypropertyfact.in/about-us',
  heading: [...elements(hero, 'h1'), ...elements(hero, 'h2')][0] ?? '',
  intro: elements(hero, 'p').filter((text) => text.length > 60),
  mission: {
    headings: [...elements(mission, 'h2'), ...elements(mission, 'h3')],
    paragraphs: elements(mission, 'p').filter((text) => text.length > 40),
  },
  why: arrayLiteral(why, 'features').map((item) => ({
    title: item.title,
    text: (item.description ?? item.text ?? '').trim(),
  })),
  timeline: arrayLiteral(timeline, 'timelineData').map((item) => ({
    year: String(item.year),
    text: (item.description ?? item.text ?? item.content ?? '').trim(),
  })),
};

// ---------- Contact us ----------
// The office moved: the live site (Contact us and the footer, checked 3 Dec 2026) shows this
// address, but the local website copy (last commit 9 Oct 2026) still has "Unit no: 603, 6th Floor,
// Corporate Park Tower A1". Set back to null once the local copy is updated to the new address.
const LIVE_ADDRESS = '7th Floor, Tower A2, Corporate Park, Sector 142, Noida, Uttar Pradesh, India';
const contactSource = read(home, 'contact-us', 'NewContactUs.jsx');
const contactParagraphs = elements(contactSource, 'p');
const contact = {
  sourceUrl: 'https://www.mypropertyfact.in/contact-us',
  address: LIVE_ADDRESS ?? contactParagraphs.find((text) => /Sector \d+/.test(text)) ?? '',
  phone: contactParagraphs.find((text) => /^\d{10}$/.test(text)) ?? '',
  email: contactParagraphs.find((text) => /^[^\s@]+@[^\s@]+$/.test(text)) ?? '',
};

for (const [name, value] of Object.entries({
  'privacy sections': privacy.sections.length,
  jobs: jobs.length,
  'about intro': about.intro.length,
  'about timeline': about.timeline.length,
  'contact address': contact.address,
  'contact phone': contact.phone,
  'contact email': contact.email,
})) {
  if (!value) throw new Error(`Nothing extracted for ${name}: the website's markup changed`);
}

writeFileSync(
  join(root, 'src/config/info-content.generated.ts'),
  `/**
 * GENERATED by scripts/generate-info-content.mjs from the website's source. Do not edit by hand.
 * The website keeps this text in its code (no API), so the app carries a copy. Each block notes
 * the page it came from. TODO(backend): serve these from the CMS so they update without a release.
 */
// prettier-ignore
export const INFO_CONTENT = ${JSON.stringify({ about, careers, contact, privacy }, null, 2)} as const;
`,
);
console.log(
  `privacy ${privacy.sections.length} sections · ${jobs.length} jobs · about ${about.intro.length} paragraphs, ${about.why.length} reasons, ${about.timeline.length} years · contact ${contact.phone}`,
);
