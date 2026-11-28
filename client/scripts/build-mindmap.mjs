// Turns an Excalidraw export of the Python mind map into what the mind-map page serves:
//
//   node scripts/build-mindmap.mjs "path/to/python mindmap.excalidraw"
//
// writes public/mindmap/scene.json (the elements, cleaned up) and public/mindmap/images/<id>.webp
// (each embedded PNG as a smaller WebP). The page (src/scripts/mindmap.jsx) loads the scene and
// fetches images as they come into view. Re-run it after re-exporting from Obsidian; the export
// itself stays out of the repository (it's 27 MB with the images inside).
//
// Cleaning up: deleted elements go, so does any image whose file isn't in the export, and so do
// the stray text blocks Obsidian leaves when Excalidraw elements are pasted as text.
import { cp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const [source] = process.argv.slice(2);
if (!source) {
  console.error('Usage: node scripts/build-mindmap.mjs <export.excalidraw>');
  process.exit(1);
}
const out = fileURLToPath(new URL('../public/mindmap/', import.meta.url));
const WEBP_QUALITY = 82;
const CRUFT = /PASTING EXCALIDRAW ELEMENTS AS A TEXT ELEMENT IS NOT ALLOWED|^\{"type":"excalidraw\/cli/;

const data = JSON.parse(await readFile(source, 'utf8'));
const files = data.files ?? {};
const elements = data.elements.filter((element) => {
  if (element.isDeleted) return false;
  if (element.type === 'text' && CRUFT.test(element.text)) return false;
  if (element.type === 'image' && !files[element.fileId]) return false;
  return true;
});
const dropped = new Set(data.elements.filter((e) => !elements.includes(e)).map((e) => e.id));
// Arrows bound to a dropped element, and bindings on survivors that point at one, are untied.
for (const element of elements) {
  if (element.boundElements) {
    element.boundElements = element.boundElements.filter((bound) => !dropped.has(bound.id));
  }
  for (const key of ['startBinding', 'endBinding']) {
    if (element[key] && dropped.has(element[key].elementId)) element[key] = null;
  }
  if (element.containerId && dropped.has(element.containerId)) element.containerId = null;
}

await rm(out, { recursive: true, force: true });
await mkdir(`${out}images`, { recursive: true });

// Each image is shrunk to at most twice the size it's drawn at (sharp on high-density screens,
// no bigger than it needs to be), then saved as WebP.
const drawnWidth = new Map();
for (const element of elements) {
  if (element.type === 'image') {
    drawnWidth.set(element.fileId, Math.max(drawnWidth.get(element.fileId) ?? 0, element.width));
  }
}
const manifest = {};
let pngBytes = 0;
let webpBytes = 0;
for (const [id, width] of drawnWidth) {
  const file = files[id];
  const png = Buffer.from(file.dataURL.slice(file.dataURL.indexOf(',') + 1), 'base64');
  pngBytes += png.length;
  const image = sharp(png);
  const { width: natural } = await image.metadata();
  const target = Math.min(natural, Math.ceil(width * 2));
  const webp = await image.resize({ width: target, withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toBuffer();
  webpBytes += webp.length;
  await writeFile(`${out}images/${id}.webp`, webp);
  manifest[id] = { mimeType: 'image/webp', created: file.created ?? Date.now() };
}

// Excalidraw's own fonts, served next to the scene (the page points EXCALIDRAW_ASSET_PATH here).
// All of them bar Xiaolai, the 13 MB Chinese fallback the drawing has no use for.
await cp(
  fileURLToPath(new URL('../node_modules/@excalidraw/excalidraw/dist/prod/fonts/', import.meta.url)),
  `${out}fonts/`,
  { recursive: true, filter: (path) => !/[\\/]Xiaolai([\\/]|$)/.test(path) },
);

const scene = {
  // The look of the drawing, and where it opens: the view it was last at in Obsidian, which the
  // export remembers (the drawing is far too tall to fit on a screen whole).
  appState: {
    viewBackgroundColor: data.appState?.viewBackgroundColor ?? '#ffffff',
    scrollX: data.appState?.scrollX ?? 0,
    scrollY: data.appState?.scrollY ?? 0,
    zoom: data.appState?.zoom ?? { value: 1 },
  },
  elements,
  files: manifest,
};
await writeFile(`${out}scene.json`, JSON.stringify(scene));

const mb = (n) => `${(n / 1e6).toFixed(1)} MB`;
console.log(`${elements.length} elements kept, ${data.elements.length - elements.length} dropped`);
console.log(`${drawnWidth.size} images: ${mb(pngBytes)} PNG -> ${mb(webpBytes)} WebP`);
console.log(`scene.json: ${mb(JSON.stringify(scene).length)}`);
