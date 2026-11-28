// Generates the PWA icons in public/icons/ from the WrapUp mark.
// Run after changing the mark:  node scripts/make-icons.mjs
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const INK = "#171717";
const PAPER = "#fffbef";
const YELLOW = "#ffd84d";

/** The folded-newspaper mark on a 32×32 grid (same shapes as src/app/icon.svg). */
const mark = `
  <path d="M8.5 7.5h10.5l5 5v12h-15.5z" fill="${PAPER}"/>
  <path d="M19 7.5v5h5z" fill="${YELLOW}"/>
  <rect x="11.5" y="14.5" width="9.5" height="2" rx="1" fill="${INK}"/>
  <rect x="11.5" y="18.5" width="9.5" height="1.4" rx=".7" fill="${INK}" opacity=".55"/>
  <rect x="11.5" y="21.3" width="6" height="1.4" rx=".7" fill="${INK}" opacity=".55"/>`;

/** Rounded tile, like the favicon. */
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect x="0" y="0" width="32" height="32" rx="7" fill="${INK}"/>${mark}</svg>`;

/** Full-bleed square: the OS applies its own mask (Android) or corner radius (iOS). */
const square = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" fill="${INK}"/>
  <g transform="translate(16 16) scale(${scale}) translate(-16 -16)">${mark}</g></svg>`;

const outputs = [
  { file: "icon-192.png", size: 192, svg: rounded },
  { file: "icon-512.png", size: 512, svg: rounded },
  // Maskable icons keep the mark inside the central 80% safe zone.
  { file: "maskable-512.png", size: 512, svg: square(0.82) },
  { file: "apple-touch-icon.png", size: 180, svg: square(1) },
];

await mkdir("public/icons", { recursive: true });
for (const { file, size, svg } of outputs) {
  await sharp(Buffer.from(svg), { density: 72 * (size / 32) })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(`public/icons/${file}`);
  console.log(`public/icons/${file} (${size}×${size})`);
}
