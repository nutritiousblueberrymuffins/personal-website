// The Python mind map page: the drawing, exported from Obsidian's Excalidraw and prepared by
// scripts/build-mindmap.mjs, shown in Excalidraw's own viewer in view-only mode, so it looks and
// moves exactly as it does in Excalidraw: drag to pan, wheel or pinch to zoom, links open.
//
// The scene (public/mindmap/scene.json) lists its 278 images but doesn't carry them: each is a
// WebP next to it, fetched only when it comes within a screen of the view, then handed to the
// viewer with addFiles(). So opening the page costs the script and the scene, not 13 MB of
// pictures. This is the only page that loads React and Excalidraw.
import { createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Excalidraw } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';

const mount = document.getElementById('mindmap-canvas');
const status = document.getElementById('mindmap-status');
const assets = new URL('../mindmap/', document.baseURI);
// How far beyond the screen an image may be and still be fetched, in screens.
const MARGIN = 1;
// Fetches in flight at once.
const PARALLEL = 6;

function say(text) {
  if (status) status.textContent = text;
}

async function main() {
  const scene = await fetch(new URL('scene.json', assets)).then((response) => {
    if (!response.ok) throw new Error(`scene.json: HTTP ${response.status}`);
    return response.json();
  });
  const images = scene.elements.filter((element) => element.type === 'image');
  const pending = new Map(Object.entries(scene.files));
  const total = pending.size;
  const loaded = new Set();
  const queue = [];
  let busy = 0;
  let api = null;

  // Loads one image and hands it to the viewer.
  async function load(id) {
    const file = pending.get(id);
    pending.delete(id);
    try {
      const blob = await fetch(new URL(`images/${id}.webp`, assets)).then((response) => response.blob());
      const dataURL = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      api?.addFiles([{ id, dataURL, mimeType: file.mimeType, created: file.created }]);
      loaded.add(id);
    } catch {
      // Left out; the viewer shows the image's frame empty.
    }
    busy--;
    pump();
  }
  function pump() {
    while (busy < PARALLEL && queue.length) {
      busy++;
      load(queue.shift());
    }
    if (!pending.size && !queue.length && !busy) {
      say(`${loaded.size} images loaded.`);
    } else if (loaded.size) {
      say(`${loaded.size} of ${total} images loaded…`);
    }
  }

  // Everything in view, plus a screen around it, is wanted. Scene coordinates to screen:
  // (x + scrollX) * zoom.
  function want(appState) {
    const { scrollX, scrollY, zoom, width, height } = appState;
    const left = -scrollX - (width / zoom.value) * MARGIN;
    const top = -scrollY - (height / zoom.value) * MARGIN;
    const right = -scrollX + (width / zoom.value) * (1 + MARGIN);
    const bottom = -scrollY + (height / zoom.value) * (1 + MARGIN);
    for (const image of images) {
      if (!pending.has(image.fileId) || queue.includes(image.fileId)) continue;
      if (image.x + image.width >= left && image.x <= right && image.y + image.height >= top && image.y <= bottom) {
        queue.push(image.fileId);
      }
    }
    pump();
  }

  let scrollTimer = 0;
  const root = createRoot(mount);
  root.render(
    createElement(
      StrictMode,
      null,
      createElement(Excalidraw, {
        // Opens at the view the drawing was last at in Obsidian (scrollX, scrollY and zoom).
        initialData: { elements: scene.elements, appState: scene.appState },
        viewModeEnabled: true,
        zenModeEnabled: true,
        gridModeEnabled: false,
        langCode: 'en',
        UIOptions: { canvasActions: { changeViewBackgroundColor: false, clearCanvas: false, export: false, loadScene: false, saveToActiveFile: false, toggleTheme: false, saveAsImage: false } },
        excalidrawAPI: (instance) => {
          api = instance;
          say('Drawing ready.');
          want(instance.getAppState());
        },
        onScrollChange: () => {
          // A few times a second while moving is plenty.
          clearTimeout(scrollTimer);
          scrollTimer = setTimeout(() => api && want(api.getAppState()), 150);
        },
      }),
    ),
  );
}

main().catch((error) => {
  console.error(error);
  say("The drawing couldn't be loaded. Try reloading the page.");
});
