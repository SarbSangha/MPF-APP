// Writes a poster (a frame 1 s in) for each MPF social video in src/config/social.ts to
// assets/images/social/<id>.webp. Needs ffmpeg. ffmpeg reads only the start of each remote file
// (range requests), not the whole video.
//   node scripts/generate-social-posters.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = readFileSync(join(root, 'src/config/social.ts'), 'utf8');
const base = config.match(/SOCIAL_VIDEO_BASE_URL = '([^']+)'/)?.[1];
const videos = [...config.matchAll(/id: '([^']+)',\s*file: '([^']+)'/g)].map(([, id, file]) => ({
  id,
  file,
}));
if (!base || videos.length === 0) throw new Error('No videos found in src/config/social.ts');

const out = join(root, 'assets/images/social');
mkdirSync(out, { recursive: true });

for (const { id, file } of videos) {
  const url = base + encodeURIComponent(file);
  const target = join(out, `${id}.webp`);
  // The frame at 1 s (some videos fade in from black), 360 px wide (the strip shows ~160 dp)
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-ss',
    '1',
    '-i',
    url,
    '-frames:v',
    '1',
    '-update',
    '1',
    '-vf',
    'scale=360:-2:flags=lanczos',
    '-c:v',
    'libwebp',
    '-quality',
    '80',
    target,
  ]);
  console.log(`${id}.webp  <- ${file}`);
}
