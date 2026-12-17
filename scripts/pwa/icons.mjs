// Erzeugt die App-Icons (PWA, Apple, Favicon) aus dem Originallogo (public/brand/logo-mark.png).
//
// Aufruf: node scripts/pwa/icons.mjs
import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const out = path.join(root, "public/icons");
// Gelb der Originaldatei, damit die randlosen Flächen nahtlos anschließen.
const GOLD = "#fcde55";

// Originalmarke (Pixeldatei) unverändert einbetten; nur der Rand wird aufgefüllt.
const logo = `data:image/png;base64,${(await readFile(path.join(root, "public/brand/logo-mark.png"))).toString("base64")}`;
const mark = (size, { padding = 0, square = false } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
    ${square ? `<rect width="64" height="64" fill="${GOLD}"/>` : ""}
    <image href="${logo}" x="${padding}" y="${padding}" width="${64 - 2 * padding}" height="${64 - 2 * padding}"/>
  </svg>`;

const variants = [
  { file: "icon-192.png", size: 192, svg: mark(192) },
  { file: "icon-512.png", size: 512, svg: mark(512) },
  // maskable: Inhalt in der sicheren Zone (80 %), Fläche randlos
  { file: "icon-maskable-512.png", size: 512, svg: mark(512, { padding: 6, square: true }) },
  // iOS rundet selbst ab und verträgt keine Transparenz
  { file: "apple-touch-icon.png", size: 180, svg: mark(180, { square: true }) },
  { file: "favicon-48.png", size: 48, svg: mark(48) },
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
await mkdir(out, { recursive: true });
const pngs = {};
for (const v of variants) {
  await page.setViewportSize({ width: v.size, height: v.size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${v.svg}`);
  await page.evaluate(() => document.querySelector("image")?.decode?.());
  const png = await page.locator("svg").screenshot({ omitBackground: true });
  pngs[v.file] = png;
  if (!v.file.startsWith("favicon")) await writeFile(path.join(out, v.file), png);
}
await browser.close();

// favicon.ico mit eingebettetem PNG (48 × 48)
const png = pngs["favicon-48.png"];
const ico = Buffer.alloc(22);
ico.writeUInt16LE(0, 0);
ico.writeUInt16LE(1, 2);
ico.writeUInt16LE(1, 4);
ico.writeUInt8(48, 6);
ico.writeUInt8(48, 7);
ico.writeUInt16LE(1, 10);
ico.writeUInt16LE(32, 12);
ico.writeUInt32LE(png.length, 14);
ico.writeUInt32LE(22, 18);
await writeFile(path.join(root, "src/app/favicon.ico"), Buffer.concat([ico, png]));
console.log(`Icons geschrieben: ${Object.keys(pngs).join(", ")}, favicon.ico`);
