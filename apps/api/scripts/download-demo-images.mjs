import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '../../..');
const outputDir = resolve(repoRoot, 'apps/web/public/demo-images');

/**
 * Curated stable Picsum photo IDs for calm, editorial academy imagery.
 */
const IMAGE_SPECS = [
  // Hero banner (calm modern workspace / learning scene)
  { filename: 'hero-banner.jpg', url: 'https://picsum.photos/id/1/1400/900' },

  // 4 Category covers
  { filename: 'cat-1.jpg', url: 'https://picsum.photos/id/180/900/600' },
  { filename: 'cat-2.jpg', url: 'https://picsum.photos/id/24/900/600' },
  { filename: 'cat-3.jpg', url: 'https://picsum.photos/id/20/900/600' },
  { filename: 'cat-4.jpg', url: 'https://picsum.photos/id/367/900/600' },

  // 6 Course covers
  { filename: 'course-1.jpg', url: 'https://picsum.photos/id/0/900/600' },
  { filename: 'course-2.jpg', url: 'https://picsum.photos/id/119/900/600' },
  { filename: 'course-3.jpg', url: 'https://picsum.photos/id/160/900/600' },
  { filename: 'course-4.jpg', url: 'https://picsum.photos/id/201/900/600' },
  { filename: 'course-5.jpg', url: 'https://picsum.photos/id/366/900/600' },
  { filename: 'course-6.jpg', url: 'https://picsum.photos/id/445/900/600' },

  // 6 Group covers
  { filename: 'group-1.jpg', url: 'https://picsum.photos/id/3/900/600' },
  { filename: 'group-2.jpg', url: 'https://picsum.photos/id/42/900/600' },
  { filename: 'group-3.jpg', url: 'https://picsum.photos/id/48/900/600' },
  { filename: 'group-4.jpg', url: 'https://picsum.photos/id/60/900/600' },
  { filename: 'group-5.jpg', url: 'https://picsum.photos/id/96/900/600' },
  { filename: 'group-6.jpg', url: 'https://picsum.photos/id/175/900/600' },

  // 8 Lecture thumbnails
  { filename: 'lec-1.jpg', url: 'https://picsum.photos/id/2/960/540' },
  { filename: 'lec-2.jpg', url: 'https://picsum.photos/id/7/960/540' },
  { filename: 'lec-3.jpg', url: 'https://picsum.photos/id/26/960/540' },
  { filename: 'lec-4.jpg', url: 'https://picsum.photos/id/36/960/540' },
  { filename: 'lec-5.jpg', url: 'https://picsum.photos/id/111/960/540' },
  { filename: 'lec-6.jpg', url: 'https://picsum.photos/id/164/960/540' },
  { filename: 'lec-7.jpg', url: 'https://picsum.photos/id/250/960/540' },
  { filename: 'lec-8.jpg', url: 'https://picsum.photos/id/370/960/540' },

  // 3 Event banners
  { filename: 'event-1.jpg', url: 'https://picsum.photos/id/101/1200/630' },
  { filename: 'event-2.jpg', url: 'https://picsum.photos/id/192/1200/630' },
  { filename: 'event-3.jpg', url: 'https://picsum.photos/id/299/1200/630' },

  // 2 Sample payment receipts (document/paper/mobile-transfer aesthetic)
  { filename: 'receipt-1.jpg', url: 'https://picsum.photos/id/318/720/960' },
  { filename: 'receipt-2.jpg', url: 'https://picsum.photos/id/326/720/960' },
];

function isValidImageBuffer(buf) {
  if (!buf || buf.length < 1024) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
}

async function downloadWithRetry(spec, attempts = 3) {
  const destPath = resolve(outputDir, spec.filename);
  let lastError = null;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(spec.url, {
        redirect: 'follow',
        headers: {
          'User-Agent': 'AcademySource-DemoImageFetcher/1.0',
        },
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (!isValidImageBuffer(buffer)) {
        throw new Error(`Downloaded data is not a valid image (${buffer.length} bytes)`);
      }

      writeFileSync(destPath, buffer);
      const sizeKb = Math.round(statSync(destPath).size / 1024);
      return { filename: spec.filename, sizeKb };
    } catch (err) {
      lastError = err;
      if (attempt < attempts) {
        await new Promise((r) => setTimeout(r, 500 * attempt));
      }
    }
  }

  throw new Error(`Failed to download ${spec.filename}: ${lastError?.message ?? lastError}`);
}

async function main() {
  mkdirSync(outputDir, { recursive: true });
  console.log(`Downloading ${IMAGE_SPECS.length} demo images to ${outputDir}...`);

  const results = [];
  const concurrency = 5;
  for (let i = 0; i < IMAGE_SPECS.length; i += concurrency) {
    const batch = IMAGE_SPECS.slice(i, i + concurrency);
    const batchResults = await Promise.all(batch.map((spec) => downloadWithRetry(spec)));
    for (const r of batchResults) {
      results.push(r);
      console.log(`  ✓ ${r.filename} (${r.sizeKb} KB)`);
    }
  }

  console.log(`\nSuccessfully downloaded and verified ${results.length}/${IMAGE_SPECS.length} images.`);
}

main().catch((err) => {
  console.error('Demo image download failed:', err);
  process.exit(1);
});
