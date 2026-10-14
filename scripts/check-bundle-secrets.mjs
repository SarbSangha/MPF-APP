#!/usr/bin/env node
/**
 * Fails if a server-only variable name (SMS_API_URL, SMS_API_KEY, SMS_SENDER_ID, …) is in the
 * BUILT app, whatever source or dependency put it there.
 *
 *   npm run check:bundle                          # exports the Android bundle to dist/, scans it
 *   node scripts/check-bundle-secrets.mjs <dir>   # scans an existing export
 *
 * Hermes bytecode keeps strings as plain bytes, so a byte search finds them. Runs in CI.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { SECRET_NAMES } from './secret-names.mjs';

const dir = process.argv[2] ?? 'dist';

function files(path) {
  return readdirSync(path).flatMap((entry) => {
    const full = join(path, entry);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

let all;
try {
  all = files(dir);
} catch {
  console.error(`✖ Bundle check: no export at ${dir}. Run "npm run check:bundle".`);
  process.exit(1);
}
const bundles = all.filter((file) => /\.(hbc|js|bundle)$/.test(file));
// A check that silently scans nothing would always pass
if (!bundles.length) {
  console.error(`✖ Bundle check: no JavaScript bundle in ${dir}.`);
  process.exit(1);
}

const problems = [];
for (const file of all) {
  const bytes = readFileSync(file).toString('latin1');
  for (const name of SECRET_NAMES) {
    if (bytes.includes(name)) problems.push(`${relative(dir, file)}: contains ${name}`);
  }
}

if (problems.length) {
  console.error(`✖ Bundle check failed (${problems.length}):\n  ${problems.join('\n  ')}`);
  console.error('Server-only secrets stay on the backend. See docs/architecture.md.');
  process.exit(1);
}
// eslint-disable-next-line no-console -- CLI output
console.log(
  `✔ No server-only names in the bundle (${bundles.length} bundle, ${all.length} files, ${SECRET_NAMES.length} names).`,
);
