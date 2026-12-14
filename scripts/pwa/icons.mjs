// Erzeugt die App-Icons (PWA, Apple, Favicon) aus dem LOGO-PLATZHALTER.
// Sobald das Originallogo vorliegt: `mark()` unten durch das offizielle SVG ersetzen
// (nicht nachzeichnen) und `npm run icons` erneut ausführen.
//
// Aufruf: node scripts/pwa/icons.mjs
import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const out = path.join(root, "public/icons");
const GOLD = "#fcbc28";

// Platzhalter-Marke wie <LogoMark> (src/components/brand/logo.tsx).
const mark = (size, { padding = 0, square = false } = {}) => {
  const r = 32 - padding;
  const fontSize = 36 * (r / 32);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
    ${square ? `<rect width="64" height="64" fill="${GOLD}"/>` : ""}
    <circle cx="32" cy="32" r="${r}" fill="${GOLD}"/>
    <text x="32" y="${32 + fontSize * 0.33}" text-anchor="middle" font-family="Roboto" font-weight="800"
      font-size="${fontSize}" fill="#fff">R</text>
  </svg>`;
};

const variants = [
  { file: "icon-192.png", size: 192, svg: mark(192) },
  { file: "icon-512.png", size: 512, svg: mark(512) },
  // maskable: Inhalt in der sicheren Zone (80 %), Fläche randlos
  { file: "icon-maskable-512.png", size: 512, svg: mark(512, { padding: 6, square: true }) },
  // iOS rundet selbst ab und verträgt keine Transparenz
  { file: "apple-touch-icon.png", size: 180, svg: mark(180, { square: true }) },
  { file: "favicon-48.png", size: 48, svg: mark(48) },
];

const fontFile = path.join(root, "node_modules/@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2");
const font = `data:font/woff2;base64,${(await readFile(fontFile)).toString("base64")}`;

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
await mkdir(out, { recursive: true });
const pngs = {};
for (const v of variants) {
  await page.setViewportSize({ width: v.size, height: v.size });
  await page.setContent(
    `<style>@font-face{font-family:Roboto;src:url("${font}") format("woff2");font-weight:100 900}
     html,body{margin:0;background:transparent}</style>${v.svg}`,
  );
  await page.evaluate(async () => {
    await document.fonts.load("800 36px Roboto");
    await document.fonts.ready;
  });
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
