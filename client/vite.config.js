import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const page = (file) => fileURLToPath(new URL(file, import.meta.url));

// GitHub Pages serves a project site under /<repo>/. The deploy workflow passes that prefix in
// BASE_PATH (empty for a user site or a custom domain); local dev and plain builds use '/'.
const base = `${process.env.BASE_PATH ?? ''}/`.replace(/\/+$/, '/');

export default defineConfig({
  base,
  // Multi-page site: every HTML file listed here becomes its own entry.
  appType: 'mpa',
  build: {
    // The mind-map page's chunk carries React and Excalidraw (about 1.2 MB, 390 KB gzipped); only
    // that page loads it, so the usual 500 KB warning doesn't apply.
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        home: page('./index.html'),
        timeline: page('./timeline/index.html'),
        mindmap: page('./python-mindmap/index.html'),
        notFound: page('./404.html'),
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
