#!/usr/bin/env node
/**
 * Fails if website/server secrets leak into the app bundle or its config.
 *
 *   node scripts/check-secrets.mjs                         # names + credential patterns (CI)
 *   node scripts/check-secrets.mjs --env-file <path/.env>  # also the actual secret VALUES (local)
 *
 * The values check reads the website's .env locally and only ever prints variable NAMES,
 * never values. Values can't be checked in CI without storing them, so CI checks names and
 * credential-shaped strings instead. See docs/architecture.md → "Website ↔ app configuration".
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath decodes spaces (%20) and Windows drive letters correctly
const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** What ships in the app: source and every file that feeds the native/JS build config. */
const SCAN = ['src', 'app.config.ts', 'eas.json', '.env.example', 'package.json', 'jest.env.ts'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.json', '']);

/** Server-only variables from the website. They must never appear in the app. */
const SECRET_NAMES = [
  'BROKER_AUTH_INTERNAL_SECRET',
  'X-Broker-Auth-Secret',
  'SMS_API_URL',
  'SMS_API_KEY',
  'SMS_SENDER_ID',
  'NEXTAUTH_SECRET',
  'LOGIN_PROXY_URL',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_MAPS_API_KEY',
  'GOOGLE_MAPS_GEOCODING_API_KEY',
  'MPF_CRM_WEBHOOK_KEY',
  'CRM_RITZ_UID',
  'CRM_RITZ_PWD',
  'ONYX_GTAG_KEY',
  'ELDECO_API_KEY',
];

/** Credential-shaped strings, whatever they're called. */
const SECRET_PATTERNS = [
  ['Google OAuth client secret', /GOCSPX-[A-Za-z0-9_-]{20,}/],
  ['Google API key', /AIza[0-9A-Za-z_-]{35}/],
  ['Private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['JSON Web Token', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['Slack/GitHub token', /\b(xox[abp]-[A-Za-z0-9-]{10,}|gh[pousr]_[A-Za-z0-9]{30,})\b/],
];

/** Website variables that are public by design (fine to share with the app). */
const PUBLIC_WEBSITE_VARS =
  /^NEXT_PUBLIC_(API_URL|IMAGE_URL|UI_URL|ROOT_URL|GOOGLE_CLIENT_ID|LOCATE_SCORE_API_URL)$|^NODE_ENV$/;

function files(path) {
  const full = join(ROOT, path);
  let stats;
  try {
    stats = statSync(full);
  } catch {
    return [];
  }
  if (stats.isFile()) return [full];
  return readdirSync(full).flatMap((entry) => {
    if (entry === 'node_modules' || entry === '__fixtures__' || entry.startsWith('.')) return [];
    const child = join(path, entry);
    const childFull = join(ROOT, child);
    if (statSync(childFull).isDirectory()) return files(child);
    return EXTENSIONS.has(extname(entry)) ? [childFull] : [];
  });
}

function secretValues(envFile) {
  const values = new Map();
  for (const raw of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const name = line.slice(0, line.indexOf('=')).trim();
    const value = line
      .slice(line.indexOf('=') + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    // Public URLs/IDs and short values (true, 8005…) would only produce noise
    if (PUBLIC_WEBSITE_VARS.test(name) || value.length < 8) continue;
    values.set(name, value);
  }
  return values;
}

const envFlag = process.argv.indexOf('--env-file');
const values = envFlag > -1 ? secretValues(process.argv[envFlag + 1]) : new Map();

const scanned = SCAN.flatMap(files);
// A scanner that silently scans nothing would always pass
if (scanned.length < 10) {
  console.error(`✖ Secret check scanned only ${scanned.length} files from ${ROOT} — path problem?`);
  process.exit(1);
}

const problems = [];
for (const file of scanned) {
  const text = readFileSync(file, 'utf8');
  const where = relative(ROOT, file);
  for (const name of SECRET_NAMES) {
    if (text.includes(name)) problems.push(`${where}: mentions server-only variable ${name}`);
  }
  for (const [label, pattern] of SECRET_PATTERNS) {
    if (pattern.test(text)) problems.push(`${where}: contains something shaped like a ${label}`);
  }
  for (const [name, value] of values) {
    // Report the variable NAME only — never print the value
    if (text.includes(value)) problems.push(`${where}: contains the value of website ${name}`);
  }
}

if (problems.length) {
  console.error(`✖ Secret check failed (${problems.length}):\n  ${problems.join('\n  ')}`);
  console.error('Server-only secrets stay on the backend. See docs/architecture.md.');
  process.exit(1);
}
// eslint-disable-next-line no-console -- CLI output
console.log(
  `✔ No secrets in ${scanned.length} files (${SECRET_NAMES.length} names, ${SECRET_PATTERNS.length} patterns` +
    (values.size ? `, ${values.size} website secret values` : '') +
    ').',
);
