/**
 * Generates favicon.ico and the PWA PNG icons from src/app/icon.svg, locally
 * (sharp ships with Next.js). Run after changing the icon:
 *   node scripts/generate-icons.mjs
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const svg = await readFile(join(root, "src/app/icon.svg"));

const png = (size, svgInput = svg) =>
  sharp(svgInput, { density: Math.max(72, (size / 64) * 72 * 2) })
    .resize(size, size)
    .png()
    .toBuffer();

/** ICO container holding PNG images (supported by every current browser). */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + images.length * 16;
  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(entry);
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

const icoSizes = [16, 32, 48];
const images = await Promise.all(icoSizes.map(async (size) => ({ size, data: await png(size) })));
await writeFile(join(root, "src/app/favicon.ico"), ico(images));

// Maskable icons need the artwork inside the central safe zone on a full-bleed background.
const maskable = Buffer.from(
  svg
    .toString()
    .replace('viewBox="0 0 64 64"', 'viewBox="-8 -8 80 80"')
    .replace("<rect", '<rect x="-8" y="-8" width="80" height="80" fill="#047857"/><rect'),
);

await mkdir(join(root, "public/icons"), { recursive: true });
for (const size of [192, 512]) {
  await writeFile(join(root, `public/icons/icon-${size}.png`), await png(size));
  await writeFile(join(root, `public/icons/maskable-${size}.png`), await png(size, maskable));
}
process.stdout.write("Generated src/app/favicon.ico and public/icons/*.png\n");
