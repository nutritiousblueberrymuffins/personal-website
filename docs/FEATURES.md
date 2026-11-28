# Feature reference

Every feature built into the site, from what a visitor sees down to the code and services behind it. For
each feature it lists what it does, where it lives (HTML, CSS, JavaScript, backend, deploy), how the parts
fit together, and what to edit to change it.

- [README.md](../README.md) covers running the site locally.
- [analytics/README.md](../analytics/README.md) covers switching analytics on.
- [docs/PLAN.md](PLAN.md) is the original plan.
- [docs/CONVERSATION-LOG.md](CONVERSATION-LOG.md) is the step-by-step story of how all of this was built.

## Contents

1. [How the whole thing fits together](#1-how-the-whole-thing-fits-together)
2. [Threadline design system](#2-threadline-design-system)
3. [Fluid scaling for phones, laptops and big screens](#3-fluid-scaling-for-phones-laptops-and-big-screens)
4. [Drifting dot-grid background](#4-drifting-dot-grid-background)
5. [Page structure and content](#5-page-structure-and-content)
6. [Hero "On this thread" strip](#6-hero-on-this-thread-strip)
7. [Interactive timeline](#7-interactive-timeline)
8. [Motion and micro-interactions](#8-motion-and-micro-interactions)
9. [Moving between sections](#9-moving-between-sections)
10. [Reduced motion and accessibility](#10-reduced-motion-and-accessibility)
11. [Visitor analytics: the tracker (front end)](#11-visitor-analytics-the-tracker-front-end)
12. [Visitor analytics: the collector, database and dashboard (back end)](#12-visitor-analytics-the-collector-database-and-dashboard-back-end)
13. [Build, hosting and deploys](#13-build-hosting-and-deploys)
14. [Figma file](#14-figma-file)
15. [File map](#15-file-map)
16. [Change history](#16-change-history)

---

## 1. How the whole thing fits together

```mermaid
flowchart LR
    subgraph GitHub
        repo[(Repository: main branch)]
        pagesWf[Deploy to GitHub Pages workflow]
        analyticsWf[Deploy analytics workflow]
    end
    subgraph "GitHub Pages (static hosting)"
        site[Website: HTML, CSS, JS]
    end
    subgraph Cloudflare
        worker[Worker: personal-website-analytics]
        d1[(D1 database: events table)]
        logs[Workers Logs]
    end
    visitor((Visitor's browser))
    owner((Tony))

    repo -- push to main --> pagesWf -- vite build --> site
    repo -- push touching analytics/ --> analyticsWf -- wrangler deploy --> worker
    visitor -- loads --> site
    site -- "tracker: POST /collect (beacon)" --> worker
    worker -- INSERT --> d1
    worker -- one line per request --> logs
    owner -- "GET / (password)" --> worker
    worker -- "SELECT (GET /api/stats)" --> d1
```

The website is a static site: a [Vite](https://vite.dev) project of plain HTML, CSS and JavaScript in
`client/`, served by GitHub Pages. It has no server of its own, and all interactivity runs in the browser.

The only back end is the analytics service in `analytics/`. It is a Cloudflare Worker that receives
events from the site, stores them in a Cloudflare D1 (SQLite) database, and serves a password-protected
dashboard.

Both halves deploy automatically from GitHub Actions on every push to `main`.

**Scripts the page loads:**

| File | Loaded by | What it starts |
|------|-----------|----------------|
| Inline `<script>` in `<head>` | Every page | Adds `motion-ok` to `<html>` before the first paint, unless the visitor prefers reduced motion |
| `client/src/scripts/main.js` | Every page | Inter font, the analytics tracker (`analytics.js`), the motion layer (`motion.js`), the Office easter egg (`office-clip.js`), the header's tabs (`todo-list.js`, `my-story.js`, `header-stats.js`), home links |
| `client/src/scripts/home.js` | Home page | The timeline (`timeline.js`), the hero strip (`hero-thread.js`), the photo slideshow (`photo-slides.js`), the project arrows (`project-carousel.js`), the section flow (`section-flow.js`) |

**Stylesheets, in load order:**

| File | Contents |
|------|----------|
| `designtoken.css` | Colours, spacing, radii, text styles, the root font size that drives scaling |
| `site.css` | Layout and every component, the dot grid, breakpoints, the section guide |
| `motion.css` | All animation and hover effects (only under `html.motion-ok`) |
| `animations.css` | The reduced-motion override |

---

## 2. Threadline design system

**What it is:** the look of the whole site, taken from the Figma file "Tony — Personal website
(Threadline style)":

- navy on white, with the Inter typeface;
- hairline borders and 10 px rounded cards;
- one "thread" line that everything hangs on.

**Where it lives:**

- **Tokens** (`client/src/styles/designtoken.css`): CSS custom properties on `:root`, named after the
  Figma variables.

  | Token | Value | Used for |
  |-------|-------|----------|
  | `--color-brand` | `#273b70` (navy) | Links, buttons, card types, the selected state |
  | `--color-ink` | `#222b36` | Headings |
  | `--color-muted` | `#687482` | Body copy, labels, captions |
  | `--color-axis` | `#9daec4` | The thread line, the dots |
  | `--color-border` | `#e2e7ed` | Hairline borders |
  | `--color-surface` / `--color-canvas` | `#ffffff` / `#fafbfd` | Page and panel backgrounds |
  | `--radius-card`, `--radius-button`, `--radius-pill` | 10 px, 8 px, pill | Corners |

  One intentional difference from Figma: `--color-muted` is `#687482` instead of `#74808e`. Figma's
  value is only 4.0:1 against white, below the WCAG AA minimum for small text. Our value is 4.8:1. The
  contrast ratios are noted at the top of the file.

- **Text styles** (in the same file): `.display-hero`, `.heading-section`, `.body-large`,
  `.label-section` and the caption styles. Each uses fluid `clamp()` sizes.

- **Font:** Inter Variable (weights 100–900) from `@fontsource-variable/inter`. It is imported in
  `main.js` and bundled by Vite, so no request goes to Google Fonts. The timeline map's handwriting
  is Patrick Hand (`@fontsource/patrick-hand`), loaded the same way.

- **Components** (`client/src/styles/site.css`):

  | Component | Description |
  |-----------|-------------|
  | `.event-card` | The basic unit of the site: date, title, type |
  | `.project-card` | Optional edge-to-edge screenshot (`.project-card__image`, 16:9, from `client/public/assets/projects/`), eyebrow, title, description, tech, link |
  | `.contact-card` | Icon, label, value |
  | `.button--primary` / `.button--secondary` | Buttons |
  | `.icon-link` | Icon plus label |
  | `.chip` | Pill-shaped button ("Back to the start", "Jump to now") |
  | `.arrow-button` | Timeline and project carousel back / forward |
  | `.glance` | "At a glance" panel: a short list of facts, label on the left, value on the right (stacked on phones) |
  | `.thread`, `.thread__item`, `.thread__tick`, `.thread__dot`, `.thread__date` | The thread itself, built on a CSS grid |

**To change it:**

- Edit a token in `designtoken.css` and it changes everywhere.
- Component rules are grouped under `/* ---------- Name ---------- */` headings in `site.css`.

---

## 3. Fluid scaling for phones, laptops and big screens

**What it does:** the page resizes smoothly with the window instead of jumping at breakpoints. It fits
every screen from 320 px phones to 2560 px monitors without sideways scrolling.

**How it works:**

1. **Fluid spacing and type up to 1440 px.**
   - `--gutter: clamp(1.25rem, 5vw, 7.5rem)` and `--band-space: clamp(3rem, 5.6vw, 5rem)` set the side
     margins and section spacing.
   - Headings use `clamp()` sizes too.
   - Each value reaches its Figma size at the 1440 px design width.

2. **The whole page scales up past 1440 px.** Every size is in `rem`, and the root font size is:

   ```css
   html { font-size: clamp(100%, 1.1111vw, 177.78%); }   /* designtoken.css */
   ```

   - Up to 1440 px this is the browser's normal 16 px.
   - Above that it grows with the window (1.1111vw = 16 px at 1440 px), up to 28.44 px at 2560 px.

   So on a large monitor, or with the browser zoomed out, the layout keeps the Figma frame's proportions
   instead of sitting in a narrow column. Hairline borders and the 2 px thread stay in pixels.

3. **Breakpoints** (end of `site.css`):

   | Width | Change |
   |-------|--------|
   | Below 900 px | The hero photo and the About panel stack under their text |
   | Below 640 px | The header stacks, nav links get 44 px tap targets, contact cards go one per row |
   | 900 px and up, 400 px tall and up | The section guide appears on the right edge, on a small frosted pill centred below the header; below 1280 px it tucks into the narrower margin, and under 600 px tall its dots close up (see [section 9](#9-moving-between-sections)) |

   - The project grid fits as many 300 px columns as there is room for, with no breakpoint.
   - Touch-only screens (`@media (hover: none)`) see "Swipe the thread" instead of "Drag the thread" in
     the timeline hint.

**Checked:** 320–1920 px in 10 px steps, plus iPhone, Pixel and iPad emulation. No horizontal overflow
and nothing cut off.

---

## 4. Drifting dot-grid background

**What it does:** a grid of small grey-blue dots behind every page slides slowly to the right at a steady
speed, fading between 90% and 50% opacity and back. The Figma prototype has the same animation.

**Where it lives:** `body::before` and `@keyframes dot-drift` at the top of `client/src/styles/site.css`.

**How it works:**

- **The layer:** a single `position: fixed`, window-sized pseudo-element, so it fits any screen and
  follows every resize. It sits at `z-index: -1` behind the content, and the page's white background is
  on `<html>` so the dots show between the two.
- **The dots:** drawn with one `radial-gradient` repeated on a 28 px grid (`background-size: 1.75rem`).
  Each dot is 2.5 px in `--color-axis`. Figma's 2 px dots at 60–30% were too faint on real screens.
- **The animation:**
  - It moves `translateX(0 → 14rem)` (224 px, exactly 8 grid cells) every 30 s, `linear`, forever.
  - Because 224 px is a whole number of cells, the restart is invisible.
  - Opacity goes 0.9 → 0.5 → 0.9 over the same 30 s.
- **Performance:** only `transform` and `opacity` animate (with `will-change`), so the GPU moves the
  layer without repainting. That keeps it smooth on phones.
- **Still dots:** the dots inside the photo frame are a separate, still
  `.dot-grid` class.
- **Reduced motion:** the grid stands still (`animations.css`).

**To change it:**

| Change | Edit |
|--------|------|
| Speed | The `30s` in `animation` |
| Fade | The opacities in `@keyframes dot-drift` |
| Dot size | The `0.0781rem` / `0.1094rem` gradient stops |
| Spacing | `background-size`. Also change `left: -14rem` and the `translateX` distance so they stay a whole number of cells |

---

## 5. Page structure and content

The site is one page (`client/index.html`) made of five sections. Each has an `id` that the nav,
the hero strip and the section guide link to.

| Section | `id` | Contents |
|---------|------|----------|
| Hero | `top` | Photo frame: a slideshow of six photos (arrows and a "2 / 6" counter in the top-right corner, click or swipe the photo, arrow keys; loops) under a name-tag card, intro heading and text, "View projects" button, links to GitHub · LinkedIn · Email, and the "On this thread" strip |
| About | `about` | "At a glance" card listing background, focus, stack and next, a link to the Python mind map page, and two paragraphs |
| Projects | `projects` | A sideways carousel of project cards (two at a time, one on phones) with back / forward arrows, each card topped with a screenshot: NoTestudo and Nexus (linking to their sites) and this website (linking to its GitHub repo) |
| Timeline | `timeline` | Arrows, the endless strip, the details panel, and "Open as a map" (see [section 7](#7-interactive-timeline)) |
| Contact | `contact` | Email, LinkedIn and GitHub cards |

The page also has:

- a header with the wordmark and nav (About, Projects, Timeline, Contact, "Python notemap 😂",
  which is the mind map page, and "Map", a button that opens the site map), pinned to the top while
  scrolling (`position: sticky`, with a
  frosted white backing and `scroll-padding-top` on `html` so nav jumps land below it);
- a footer;
- a "Skip to content" link as the first Tab stop;
- a `<div class="page">` around the header, `main` and footer, so "My story" can tilt the whole page
  back in one piece (nothing else depends on it).

**"My story" (the tab in the middle of the header):** clicking it, or pulling it down, opens a note
from Tony in 3D (`my-story.js`, "My story" in `site.css`).

1. **The camera pulls back and tilts** (0.95 s): the page lies back like a sheet on the site's own
   dotted background, cut to the part that was on screen and turned a few degrees, with a thin edge
   around it and a soft shadow under it so the white sheet stands out from the white background.
   The things pinned to the window (the mug, the section guide, the progress bar) step aside, and
   the page stops scrolling.
2. **A panel pops out of the page** (0.95 s, starting 0.55 s in): it starts small, lying in the page
   where the tab is, then rises to face the visitor, overshooting toward them a little before it
   settles. It leans slightly toward the mouse.
3. **The story**, in Tony's own words and lower case: "hey, i'm tony 👋" as the title, then six
   paragraphs on how an accounting kid who flunked intro to C++ came back to coding through a
   student innovation program, and how the note maps (big 2D canvases) became the way he learns and
   the theme of this site. The paragraphs scroll inside the card once they run past about half the
   screen, so the card never outgrows the window. "note maps" in the text, and the navy button at
   the bottom ("see my python note map →"), go to the Python mind map page.
4. **Closing:** × / Escape / a press anywhere around the panel (with a mouse it closes as the
   button goes down). Closing is one quick move of about 0.6 s: the panel sinks straight back into
   the page and fades (0.26 s), while the camera glides back from 0.08 s on. Focus then goes back
   to the tab.

**Keeping it smooth:**

- Everything that moves is a transform or opacity animation (Web Animations), which the browser
  runs off the main thread.
- The page's settings as a sheet (its cut, origin and dot grid) are set as plain properties, not
  CSS custom properties: custom properties are inherited, so changing one on `.page` restyled all
  of its ~3,800 elements (about 20 ms each time, also on every scroll while open).
- Putting the rest of the page to sleep (`inert`) and waking it restyles the whole page too, so
  it happens just after a frame has gone out, never between the click and the first frame of a
  move.
- The sheet's shadow is a plain `box-shadow` on its edge, painted once and then only moved, not a
  blurred full-screen layer the graphics card would blur again every frame.
- The panel's lean toward the mouse updates at most once a frame, and measures the panel once.

Measured in Chrome: opening does about 16 ms of main-thread work before its first frame (was
80 to 90 ms), and closing starts within 2 ms of the press, finishes in 0.6 s (was about 1.3 s,
in two steps), and keeps every frame on time until it's done.

The words are plain HTML in `<template id="my-story">` in `index.html`: the first `<p>` is the
greeting (the panel's title), the rest are the paragraphs, and the `<a class="journey__cta">` is the
button at the bottom. Section snapping is off while it's open (browsers measure snap points after
transforms, so the tilted page would otherwise scroll itself).

**"To-do list" (the tab on the left of the header, under the name):** clicking it, or pulling it
down, opens a drawer with a read-only checklist of what Tony is working through to learn software
engineering (`todo-list.js`, "To-do list" in `site.css`): nineteen items, from basic computer
shortcuts (done) through *Code*, CS50, C, the foundations, Git, data structures, networking, databases,
computer architecture and operating systems to Teach Yourself CS; how many are done ("10 of 19 done")
with a navy bar for that share, then each item with a ring that's filled and ticked once it's done,
a short note on the right (a date, or "almost") and, underneath, links to the material. Open items
are in bold; done ones are grey. Screen readers hear "Done:" or "To do:" before each item. The list
is plain HTML in `<template id="todo-list">` in `index.html`: each `<li>` is an item, shown in that
order; `data-done` ticks it off, `data-when` is the note on its right (optional), and a
`<span class="todo-item__links">` holds the links. Pages without the template get no tab.

**The Python mind map** (`python-mindmap/`, linked from About and from the site map): my Python
study notes as one big Excalidraw drawing, 1,540 elements (633 text blocks, 582 arrows, 278
screenshots of the Python docs, 57 links to them) on a canvas far taller than any screen, shown in
Excalidraw's own viewer in view-only mode (`mindmap.jsx`, `mindmap.css`), so it looks and moves
exactly as in Excalidraw: drag to pan, wheel or pinch to zoom, links open. It opens at the view the
drawing was last at in Obsidian.

- **Preparing it:** `npm run build:mindmap "<path to the .excalidraw export>"` (`scripts/build-mindmap.mjs`)
  reads an export from Obsidian's Excalidraw plugin (File → Export → .excalidraw, with the images
  embedded; the export itself is 27 MB and stays out of the repository) and writes
  `public/mindmap/`: `scene.json` (the elements, 1.4 MB, 0.2 MB over the wire), `images/<id>.webp`
  (each screenshot shrunk to at most twice its drawn size and saved as WebP: 18.9 MB of PNG became
  3.3 MB) and `fonts/` (Excalidraw's own, bar the 13 MB Chinese fallback). It drops deleted
  elements, images whose file isn't in the export (two, as of November 2026) and the stray text
  blocks Obsidian leaves when Excalidraw elements are pasted as text, and unties arrows from
  anything dropped. Re-run it after re-exporting; nothing updates itself.
- **Loading it:** the page fetches `scene.json` and shows the drawing at once; each image is
  fetched only when it comes within a screen of the view (`onScrollChange`, settled 150 ms after
  moving, six fetches at a time) and handed to the viewer with `addFiles()`. So opening the page
  costs the viewer's script (1.2 MB, 390 KB gzipped: React and Excalidraw, loaded on this page
  only) and the scene, not the pictures.
- **Fonts:** Excalidraw loads its fonts from `window.EXCALIDRAW_ASSET_PATH`, which the page points at
  `public/mindmap/`; the drawing uses Excalifont.
- **Licensing:** the screenshots are of docs.python.org (the title bar is Tony's own words; there's
  no credit line on the page at the moment).

**Contact details:**

| Detail | Value | Appears in |
|--------|-------|------------|
| Email | `tonynscholar@gmail.com` | Hero link and contact card (`mailto:`) |
| LinkedIn | https://www.linkedin.com/in/tonyngyn/ | Hero link and contact card |
| GitHub | https://github.com/nutritiousblueberrymuffins | Hero link and contact card |

**Ready but hidden:** these are in the HTML with the `hidden` attribute, waiting for content.

| Item | To switch it on |
|------|-----------------|
| Resume | Put `resume.pdf` in `client/public/`, then remove `hidden` from the header link and the hero button |
| Phone | Fill in the `tel:` number and the shown value, then remove `hidden` from the hero link and the contact card |
| Photos | Put the image in `client/public/assets/photos/` and copy a `.photo__slide` in `index.html` (set `object-position` to steer the crop, or `data-fit="contain"` plus a `.photo__fill` copy for a wide shot). Size it to cover about 800 × 960 px |

Every `<a>` and `<section>` that analytics should name carries a `data-track-*` attribute, such as
`data-track-project`, `data-track-contact` or `data-track-section` (see
[section 11](#11-visitor-analytics-the-tracker-front-end)).

**Other pages:**

| Page | What it does |
|------|--------------|
| `client/timeline/index.html` | The old timeline page. It forwards `/timeline/` to `/#timeline` (keeping any query string) and is marked `noindex` |
| `client/python-mindmap/index.html` | The Python mind map: the site's header, a title bar, and Excalidraw's viewer (view-only) filling the window with the drawing exported from Obsidian (see [section 5](#5-page-structure-and-content)) |
| `client/404.html` | A not-found page in the Threadline style. Its "home" link is set by `main.js` from `data-home-link`, so it works at any depth under `/personal-website/` |

---

## 6. Hero "On this thread" strip

**What it does:** the four section cards under the hero sit on a thread line that drifts slowly to the
left forever. Visitors can interact with it:

| Input | Result |
|-------|--------|
| Hover (mouse) | The drift eases to a stop, so a card is easy to read and click |
| Drag (mouse) / swipe (touch) | Pulls the strip either way. A flick carries on for about two cards, then the drift resumes |
| Click / tap a card | Jumps to that section. A drag is never treated as a click |
| Tab to a card | The drift stops and the strip slides so the focused card is fully in view |

**Where it lives:**

- **HTML:** `nav.thread-nav > div.thread-marquee#thread-marquee > ol.thread.thread--nav#thread-nav-track`.
  The four cards are `<li class="thread__item">` items with `style="--col: n"`.
- **CSS:** `.thread-marquee`, `.thread--nav` and `.is-dragging` in `site.css`, under "The thread" and
  "Hero".
- **JS:** `client/src/scripts/hero-thread.js`.

**How it works:**

- **Endless loop.**
  - `fill()` clones the four cards enough times to cover the window, plus one extra set.
  - It measures the card `pitch` (spacing) and `period` (width of one set) with `offsetLeft`. These are
    layout positions, so the hero's scroll-away scaling doesn't distort them.
  - The track's `translateX` is kept within `(-period, 0]` by `wrap()`, so jumping back by one set is
    invisible.
  - The clones are `aria-hidden` with `tabindex="-1"`, so screen readers and the keyboard see only the
    four originals. They stay clickable with a mouse or finger.
- **Animation loop.**
  - One `requestAnimationFrame` loop eases `velocity` toward the target: −18 px/s while drifting, 0 while
    hovered or focused.
  - The easing rate is gentle for hover and faster for a flick (`FLICK_DECAY = 2.2`).
  - The loop stops itself when nothing is moving.
- **Flicks.**
  - The release speed comes from only the last 100 ms of pointer samples, so a drag that stopped before
    release doesn't fling.
  - It is capped at `MAX_FLICK = 1200` px/s.
  - A press must move 6 px sideways (and more sideways than down) before it counts as a drag, so
    vertical page scrolling on phones still works.
- **Drag versus click.** After a drag, the click the release fires is swallowed. `dragstart` is
  cancelled so the browser doesn't start dragging the link.
- **Keyboard.**
  - On `focusin`, the strip shifts so the focused card sits 32 px inside the edge, and the drift stops
    until focus leaves.
  - The browser's own scroll-into-view is undone (`scrollLeft = 0`) because the transform does that job.
- **Saving work.**
  - An `IntersectionObserver` pauses the strip while it is off-screen.
  - `visibilitychange` restarts it when the tab comes back.
  - Resizes re-measure and keep the same relative position.
- **Reduced motion:** no drift, but dragging still works.

**To change it:** the constants at the top of `hero-thread.js`.

| Constant | Default | Controls |
|----------|---------|----------|
| `DRIFT_SPEED` | 18 | Drift speed in px per second |
| `MAX_FLICK` | 1200 | Fastest flick in px per second |
| `FLICK_DECAY` | 2.2 | How quickly a flick slows |
| `DRAG_THRESHOLD` | 6 | Distance in px before a press becomes a drag |

---

## 7. Interactive timeline

**What it does:** under the heading "The road so far: my software journey.", shows what has been
studied (books, courses, docs, articles), work, education, certifications, projects and milestones on
the thread, in the order they happened.

- **An endless strip:** dragging, swiping or flicking keeps going forward or backward, looping from the
  newest entry round to the oldest.
- **Focus:** cards fade by how far they are from the current one in time order (`FOCUS` in
  `timeline.js`, `--focus` in `site.css`): only the current card at full strength, its neighbours
  at 45%, everything further at 20%. Counting in time order means that where the loop wraps, the newest entries beside
  the START card stay faded. Cards come back as the strip moves to them; a faded card brightens a
  little on hover.
- **One entry selected:** the strip always settles with one entry centred. That entry is selected, and
  its full details show in a panel underneath.
- **Where it began:** the oldest entry (`START_ID` in `timeline.js`) is marked: a navy "Start" tab on
  its card's top edge, a ringed dot, a "✦ Where it began" label on its card and in the details
  panel. The line leading into it from the previous entry (newest looping back to the oldest) is
  dashed. The card shows the tab by not clipping its overflow, so click ripples are off on it. "Back to the start", next to the arrows, rewinds backward through the entries to it; it's
  greyed out when already there.
- **Where it is now:** worked out from the visitor's date. A solid navy **Today** card with the real
  date ("Tue, Nov 17, 2026") sits on the thread in date order (`TODAY_ENTRY` in `timeline.js`; not
  counted in the "n / 23" numbering, where it shows as "Today"). It's "● You are here": a pulsing
  dot (`now-pulse` in `motion.css`), and its details name the most recent entry and the next one.
  "Jump to now" returns to it; the thread opens on the START card instead. Entries dated after today are "Upcoming": dashed card, hollow
  dashed dot, dashed tick, and dashed line leading to them. "Jump to now" goes back to the present the
  shorter way round. Upcoming entries turn into past ones on their own as the dates pass.

### Data

- **`client/src/data/timeline.json`:** the entries.

  | Field | Contents |
  |-------|----------|
  | `id` | Unique id |
  | `type` | `study`, `work`, `education`, `certification`, `project` or `milestone` |
  | `title` | Entry title |
  | `org` | Organisation |
  | `start`, `end` | `YYYY`, `YYYY-MM` or `YYYY-MM-DD` |
  | `summary` | Text for the details panel |
  | `tags` | List of tags |
  | `topics` | Optional. Up to four `{title, text}` topics (study) or highlights (everything else): each is a stop on the card's mini timeline, with a one-sentence `text` |
  | `image` | Optional. A screenshot of the resource (`assets/timeline/<id>.jpg`, relative to `client/public/`), shown faded behind the details panel |
  | `links` | List of `{label, url}` |
  | `draft` | Optional. `true` keeps the entry out of the live site |

- **`timeline.schema.json`:** a JSON Schema the editor uses to validate the file.
- **Bundling:** the JSON is imported by `timeline.js` and bundled at build time, since GitHub Pages has
  no server. Editing the file and pushing updates the live site.
- **Drafts:** draft entries (`"draft": true`) show only in local development (`import.meta.env.DEV`).
  Right now there are no drafts, so the live site shows all 23 entries. Drafts are still bundled into the page's script, so keep anything private out of them.
- **Study links:** books link to the publisher's or author's page, never to a copy of the book.
- **Card pages and the mini timeline:** each card is a little book (`cardBook` / `showPage` in
  `timeline.js`, "Card pages" and "Opened cards" in `site.css`). Closed, it shows its cover (date,
  title, type) with back / forward arrows and "1 / 6" at the bottom. The forward arrow opens it: the
  card widens to about twice its width (never wider than the window, `OPEN_SCALE` / `OPEN_MARGIN`),
  growing equally to both sides, while the cards before it slide left and the cards after it slide
  right by the same amount, in step, so nothing overlaps. Inside is a mini timeline: a dot for
  "About" (the summary, three lines) and one for each of the entry's `topics` ("Covered · 2 of 4" for
  study, "Highlights" otherwise; the Today card has "Most recent" and "Next up"), with the stretch
  already travelled in navy. The arrows or a click on a dot move between stops; each stop is a page
  that turns like a book page. Back on the cover, the card returns to its normal size.
  - Only the centred card opens. The forward arrow on another card brings it to the middle as it
    opens; on the centred card the strip doesn't move. Moving along the timeline (arrows, keys, drag,
    wheel, clicking another card, the jump buttons) closes the open card, and so does Escape.
  - The card's height never changes: the inside is laid over the cover's space, every card leaves
    room for it (`.card-pages` min-height), and an open card is held at its closed height. So the
    line and the rows of cards stay put.
  - The dashed stretch into the start card or an upcoming card lengthens by the same amount when the
    card before it, or the card itself, opens (`--prev-extra`).
- **Card links:** on a card whose entry has a link, the type line ("Study ↗") opens the first link in a
  new tab instead of selecting the card (`.event-card__type--link`; a real `<a>` can't sit inside the
  card's `<button>`, so the thread's click listener opens it). Only the words and arrow are the target;
  a drag that ends on it still just moves the strip. Keyboard and screen-reader users have the same
  link in the details panel.
- **Resource backdrops:** 20 entries have a screenshot of the page they link to (960 px wide JPEGs in
  `client/public/assets/timeline/`, mostly taken with headless Edge in light mode; the three projects
  reuse their project-card screenshots, and the CPA entry uses a screenshot of Prometric's CPA page
  taken by hand, since Prometric blocks automated capture). The selected entry's screenshot fills the right side of the details
  panel and seeps faintly in behind the right part of the text (which keeps to the left 58%, with a
  soft white glow round the letters), clearer beyond it; on phones it sits behind a
  near-solid veil. The neighbouring entries' images are preloaded. Pre-algebra, Boolean algebra (its
  publisher page blocks automated capture), the GitHub Pages milestone and the Today card have none.
- **Date formats:**

  | Where | Format |
  |-------|--------|
  | Card | `2018 – 2022` for a span, `2022 – present` for ongoing work or education, `Oct 2026` for a dated moment |
  | Axis | The start, e.g. `Oct 9, 2026` or `2024` |
  | Details panel | The full span |

### Controls

| Control | Behaviour | Analytics `via` |
|---------|-----------|-----------------|
| Back / forward arrows (`#timeline-prev`, `#timeline-next`) | Step one entry; loop past the ends | `arrow` |
| Drag (mouse) / swipe (touch) | Strip follows the pointer; a flick carries on up to 5 entries (`MAX_CARRY`) over about 320 ms (`MOMENTUM_MS`) | `drag` / `swipe` |
| Click a card | Brings it to the centre | `card` |
| Trackpad sideways swipe / Shift + wheel | Scrolls; settles 140 ms after scrolling stops | `wheel` |
| ← / → keys (strip focused) | Step one entry | `key` |
| Home / End keys | Oldest / newest entry | `key` |
| "Open as a map" (`#timeline-map-open`) | Opens the site map (below) zoomed on the Timeline island | – |

The `n / total` position shows next to the arrows. A hint reads "Drag the thread or use the arrows",
or "Swipe…" on touch screens.

### The site map

"Map" in the header nav, or "Open as a map" next to the timeline's arrows, turns the whole site into
a full-screen, hand-drawn map in the spirit of Excalidraw (`site-map.js`, "Site map" in `site.css`).
Down the site's dotted paper, in page order, sits one island per section, each a sketchy outline
with its name hanging over the top edge and a card for everything in it:

| Island | Cards | A click goes to |
|--------|-------|-----------------|
| Intro | The hero headline; My story, To-do list and Site stats | The top of the page; the header tab is pulled |
| About | The About heading; the four "At a glance" facts; the Python mind map | The About section; the glance card, lit up; the mind map page |
| Projects | One per project card | That project, scrolled into view in its carousel and lit up |
| Timeline | Every entry as a snake of rows (six per row, three on a phone) along a wobbly navy thread, oldest first; the Today card solid navy, upcoming ones dashed, the first with "Where it began" | The timeline, brought to that entry (`jumpTo()` in `timeline.js`) |
| Contact | One per contact card | That contact card, lit up |

A thread joins the islands in page order; island names are buttons that go to their section. The
island the visitor was on when the map opened says "● You are here".

**It comes first.** On every load of the home page the map opens before the page: the inline
script in `<head>` adds `map-first` to `<html>` before the first paint, which keeps the page (and the
things pinned to the window) out of sight; `site-map.js` opens the map as soon as it runs and takes
the class off when the map closes, so visitors click through to a spot or close it to the top of the
page. A link straight to a section (`#timeline`, say) skips the map. If scripts never run, the page
shows itself after 4 s (`map-first-failsafe`). "Open as a map" opens zoomed
in on the Timeline island. The cards are read from the page itself (headings, project and contact
cards, the glance facts) plus `timeline.js`'s entries, so they stay in step with the content.

- **Looking around:** drag the paper to pan (mouse, touch or pen); the wheel pans, Ctrl + wheel or a
  trackpad pinch zooms toward the pointer, two fingers pinch on a phone; the arrow keys pan, + / -
  zoom, 0 fits everything on screen. Fitting never goes below 45%: on a small screen it shows the
  top-left of the map (or of the Timeline island) instead.
- **Playing with it:** with the Move tool (V), drag any card somewhere else (a press that moves under
  6 px is a click, the same rule as the timeline's strip). The Pen (P) draws freehand in navy, red or
  green. "Reset map" puts the cards back and clears the drawing.
- **Nothing is saved**, by design: a refresh starts over. Until a card has been moved, everything is
  laid out again each time the map opens, so it suits the window's width.
- **How it's drawn:** Rough.js draws the islands, the threads and each card with fixed seeds, so the
  wobble never jitters; the handwriting is Patrick Hand (`@fontsource/patrick-hand`), self-hosted
  like Inter. One transformed box (`.site-map__world`, `translate` then `scale`) holds the thread
  layer, the island names, the cards and the ink; only its transform changes while panning and
  zooming, at most once a frame. The paper's dot grid is scaled and shifted with the view so it feels
  endless. Screen to paper is `(screen - offset) / scale`.
- **Going somewhere:** the map closes, the page wakes (its `inert` comes off after a frame) and then
  the card's action runs: a smooth scroll (instant under reduced motion), a `.is-spotlit` glow for
  2.4 s, the timeline jump, or a pull on a header tab.
- **It's a modal dialog:** the rest of the page is inert while it's open, × or Escape closes it, and
  focus goes back to where it was opened from. The page itself stays the accessible version; the map
  is a visual extra.

### Where it lives

- **HTML** (`client/index.html`):
  - `.timeline-controls`: the arrows, `#timeline-position` and the hint.
  - `div.thread-scroll#timeline-viewport`: the focusable `role="region"`, `aria-roledescription="carousel"`
    window.
  - `ol#timeline-thread`: the track.
  - `#timeline-detail`: an `aria-live` details panel.
- **CSS** (`site.css`, "Timeline"):
  - `.thread-scroll` has `overflow: hidden`, a mask that fades entries at the edges, and
    `touch-action: pan-y` so vertical page scrolling still works on phones.
  - Cards alternate above and below the line.
  - The selected card (`aria-current="true"`) is highlighted, and its dot gets a navy ring.
  - The panel's ease-in is `.timeline-detail.is-swapping` in `motion.css`.
- **JS:** `client/src/scripts/timeline.js`.

### How the endless strip works

- **The track.**
  - `render()` builds a track of the entries (with the Today card) repeated for 3 "periods".
  - A period is the entry count, or twice it when the count is odd. That way each entry keeps its
    above/below side across repeats.
  - It starts centred on the START card in the middle period.
- **Position.** `pos` is the track position in items, fractional while moving. `place(pos)` sets
  `translateX` so item `pos` is centred.
- **Measuring.** `measure()` uses `offsetLeft` (layout positions), so the section's scale-in animation
  can't throw off the centring.
- **Moving.** `goTo(target)` animates to a whole item over 250–900 ms, depending on distance, with
  `cubic-bezier(0.2, 0.7, 0.2, 1)`. Then:
  - `normalise()` jumps invisibly back into the middle period;
  - `select()` updates the details panel and sends the `timeline_navigated` analytics event.
- **Catching it mid-move.** A drag that starts during an animation reads the current transform matrix.
- **Momentum.** The release speed comes from the last 100 ms of pointer samples only.
- **One entry:** with a single entry, looping is off. Dragging past the end
  then resists like a rubber band (`/ 3`).
- **Resizes:** a resize or font load re-measures and re-centres.

### Accessibility

- The visual track is `aria-hidden` and its cards are not Tab stops.
- Keyboard and screen-reader users focus the region, which has its own label explaining the arrow keys.
  The `aria-live` details panel announces each selected entry.
- The arrow buttons have `aria-label`s.

### To change it

- **Content:** edit `timeline.json`.
- **Feel:** the constants at the top of `timeline.js`: `DRAG_THRESHOLD`, `MOMENTUM_MS`, `MAX_CARRY` and
  `EASE`.
- **New type:** add it to `TYPES` in `timeline.js` (its label on the cards) and to the schema.
- **The site map:** `CARD` (size, spacing, swing, row gaps), `ISLAND`, `perRow()`, `ZOOM` and
  `COLOURS` at the top of `site-map.js`; the sketchiness is the `roughness` and `bowing` options
  there; what's on each island is `readIslands()`.

---

## 8. Motion and micro-interactions

**What it does:** gives the page movement on scroll, hover and click.

| Effect | Trigger | Where |
|--------|---------|-------|
| Scroll reveals: headings, cards and panels rise and fade in; siblings one after another | Element 12% into view | `motion.js` `setUpReveals()` + `motion.css` "Scroll reveals" |
| Threads draw themselves: the line grows, then dots pop in, outward from the start | Any part of the thread comes into view (threads can be far wider than the window, so they reveal at the first pixel) | `motion.css` "Threads that draw themselves" |
| Hovering an entry swells its dot | Hover | `motion.css` |
| Whiteboard: its small thread draws and its two cards drift apart | View / hover | `motion.css` |
| The photo's name tag floats gently | Always | `motion.css` |
| Cards tilt toward the cursor (max 5°): project and contact cards, the photo | Mouse move | `motion.js` (`--rx`, `--ry`) |
| Soft glow follows the pointer: cards, the glance panel, the timeline panel and cards | Mouse move | `motion.js` (`--mx`, `--my`) |
| Magnetic buttons lean toward the pointer (max 5 px) | Mouse move | `motion.js` (`--tx`, `--ty`) |
| Click ripple from the press point: buttons, chips, cards | Press (mouse or touch) | `motion.js` `ripple()` + `.ripple` |
| Nav underline slides in and out; arrows step forward; icons hop; the wordmark star turns | Hover | `motion.css` "Hover nudges" |
| Scroll progress bar: a thin navy bar across the top of the window | Scroll | `motion.js` `setUpProgress()` |
| Timeline details panel eases in new content | Selection changes | `.is-swapping` |

**How it works:**

- **Switching it on.** Everything is gated on `html.motion-ok`, which the inline `<head>` script adds
  before the first paint only when the visitor hasn't asked for reduced motion. Without it, the page is
  fully visible and still from the start.
- **Reveals.**
  - Elements are listed in `REVEAL` in `motion.js`; keep that list in step with `motion.css`.
  - Each element gets a `--reveal-delay` for staggering, and an `IntersectionObserver` adds
    `.is-revealed`.
  - Failsafe: if the script never runs, the CSS reveals everything after 4 seconds anyway.
- **Cursor effects.**
  - They only run with a mouse or trackpad (`(hover: hover) and (pointer: fine)`).
  - They are throttled to one update per animation frame.
  - Leaving an element resets it (`pointerout`).
- **Performance:** only `transform`, `opacity` and custom properties change.

**To change it:**

| Change | Edit |
|--------|------|
| Tilt strength | `MAX_TILT_DEG` in `motion.js` |
| Button pull | `MAX_PULL_PX` in `motion.js` |
| What reveals | `REVEAL` in `motion.js` (and keep `motion.css` in step) |
| What ripples | `RIPPLE_TARGETS` in `motion.js` |
| Timings | `motion.css` |

---

## 9. Moving between sections

**What it does:** scrolling reads as moving through chapters rather than one long, static page.

1. **Settling.** When you stop scrolling near a section's start, the page settles onto it.
2. **Rise and recede.**
   - Each section rises and comes into focus over its first 360 px on screen: opacity 0.15 → 1, 3rem
     lower → in place, scale 0.965 → 1.
   - It dims and recedes over its last 360 px as it leaves the top.
   - This plays every time, scrolling down or back up.
3. **Chapter line.** Reaching a section draws a navy line under its label, which then fades to 35%.
4. **Section guide** (windows 900 px and wider, and 400 px and taller).
   - A thin vertical thread on the right edge with a dot per section: Intro, About, Projects, Timeline,
     Contact.
   - The current dot grows, and the line fills navy up to it.
   - Arriving at a section shows its name for 1.6 s, and hovering the guide shows every name.
   - Each dot jumps to its section.

**Where it lives:**

- **CSS** (`motion.css`, "Moving between sections"):
  - Settling uses `scroll-snap-type: y proximity` on `html.motion-ok`. The sections (except the hero)
    and the footer are snap points; the header is pinned, so it is not one. Proximity, not mandatory,
    so long sections still scroll freely.
  - Rise and recede use scroll-driven animations with `section-in` and `section-out`. Each section is
    a named view timeline (`view-timeline-name: --section`), but the animation runs on its
    `.container`, so the section box itself never moves. That keeps nav-link jumps exact: browsers
    measure a jump target with its transform applied. Browsers without scroll-driven animations show
    the sections still.
  - The chapter line is `.chapter-label::after`, animated when the section has `.is-current`.
- **CSS** (`site.css`, "Section guide"): `.section-guide`, which displays at 900 px wide and 400 px tall and up, on a frosted pill centred in the space below the header. Its names float out to the left without taking width, so the pill stays as narrow as the dots; below 1280 px it slims down and hugs the edge to stay inside the page margin, and under 600 px tall the dots close up.
- **JS:** `client/src/scripts/section-flow.js`.
  - It builds the guide `<nav>` and marks each section's first `.label-section` as a `.chapter-label`.
  - An `IntersectionObserver` with `rootMargin: '-50% 0px -50% 0px'` (a one-pixel line across the middle
    of the window) decides the current section.
  - The current section gets `.is-current` (which restarts the line animation) and its guide link gets
    `aria-current`.
  - It sets `--progress` for the navy fill and briefly adds `.is-announcing`.
  - Within 40 px of the top, the hero is always current.

**Known side effect:** with proximity snapping, if content changes height near a section's start,
the browser may re-settle by about 20 px.

**To change it:**

| Change | Edit |
|--------|------|
| Sections and names | `SECTIONS` in `section-flow.js` |
| How long a name shows | `NAME_SHOWN_MS` in `section-flow.js` |
| The 360 px ranges | `animation-range` in `motion.css` |
| Snapping | Remove the `scroll-snap-type` line in `motion.css` to turn it off |

---

## 10. Reduced motion and accessibility

**Reduced motion** (the visitor's system "reduce motion" setting):

- `motion-ok` is never added, so reveals, tilt, glow, ripples, the progress bar, section transitions and
  snapping are all off. The page is fully visible.
- `animations.css` stops every remaining animation and transition, including the dot grid, and turns off
  smooth scrolling.
- The hero strip doesn't drift, but can still be dragged. The timeline moves without animating.
- The section guide still works.
- "My story" has no camera move or pop: the panel appears over the frosted, blurred page.

**Accessibility features:**

- **Keyboard:**
  - "Skip to content" link.
  - Visible focus rings.
  - The timeline region works with the arrow keys and Home / End.
  - Tabbing into the hero strip stops it and brings the focused card into view.
  - "My story" is a modal dialog: focus moves into it, the rest of the page is `inert` while it's
    open, the story scrolls with the keyboard, and Escape closes it.
- **Screen readers:**
  - Decorative and duplicate elements (clones, axis dates, ticks, dots) are
    `aria-hidden`.
  - The timeline's selection is announced through an `aria-live` panel.
  - The current section's guide link uses `aria-current`.
- **Contrast:** all text passes WCAG AA (see [section 2](#2-threadline-design-system)).
- **Touch:**
  - Nav tap targets are 44 px on phones.
  - Horizontal drags on the hero strip and the timeline only take over after 6 px of mostly sideways
    movement (`touch-action: pan-y` on the timeline), so vertical page scrolling still works.

---

## 11. Visitor analytics: the tracker (front end)

**What it does:** records how visitors use the site, similar to PostHog but self-built with no third
party, and sends the events to our collector ([section 12](#12-visitor-analytics-the-collector-database-and-dashboard-back-end)).

**Where it lives:** `client/src/scripts/analytics.js`, imported by `main.js` on every page.

### Events recorded

| Event | When | Properties stored |
|-------|------|-------------------|
| `pageview` | Page load, or a back/forward cache restore | `referrer` (other sites' host only), `utm_source`, `utm_medium`, `utm_campaign`, `restored` |
| `click` | Every click that isn't the end of a drag | `target` (e.g. `a.project-card`), `label` (visible text, ≤ 80 chars), `href`, `x` / `y` (position as a fraction of page size), `doc_h`, `track` (the `data-track-*` labels) |
| `rage_click` | 3 clicks within 1 s, within 30 px of each other | Same as click, plus `clicks` |
| `dead_click` | A click on something clickable-looking where, within 1 s, nothing changed, scrolled, navigated or opened | Same as click |
| `scroll_depth` | 25, 50, 75 and 100% of the page reached | `depth` |
| `section_viewed` | A `main section[id]` is 40% in view (once each) | `section` |
| `page_leave` | Page hidden for good (`pagehide`) | `engaged_ms` (time the tab was actually visible), `max_depth` |
| `js_error` | An uncaught JavaScript error | `message` (≤ 200 chars), `source` file, `line` |
| `timeline_filtered` | No longer sent: the timeline's filter chips were removed. The collector still accepts it, so older ones stay on the dashboard | `filter`, `shown` |
| `timeline_navigated` | The timeline settles on a different entry | `via` (`arrow`, `card`, `key`, `drag`, `swipe`, `wheel`), `entry`, `position`, `steps` |

**Click labels:**

- Add `data-track-<name>="<value>"` to any element, and clicks inside it carry `{name: value}`. The
  nearest one wins.
- The site uses `data-track-project`, `data-track-contact`, `data-track-section` (hero strip),
  `data-track-guide` (section guide) and `data-track-timeline-link`.

**Custom events:**

- Call `track('event_name', { ... })`, which is exported by `analytics.js`.
- Also add the event name to `EVENT_TYPES` in `analytics/src/collect.js`, or the collector drops it.

**Drags aren't clicks:** a press that moved more than 6 px before release (dragging the timeline or the
hero strip) is not recorded as a click or a rage click.

### Sending

- **Batching:** events queue in memory and are sent every 5 s, after 20 events, when the tab is hidden,
  or when the page closes.
- **Format:** a JSON body `{v, sid, ctx: {vw, lang, touch}, events: [...]}`.
- **Transport:**
  - `navigator.sendBeacon` with a `text/plain` blob. That makes it a "simple" request with no CORS
    preflight, and it is still delivered while the page is closing.
  - Falls back to `fetch(..., {keepalive: true})`.
- **`touch`:** says whether the screen is touch-first, so the collector can tell iPads (which identify
  as a Mac) and phones from desktops.

### Privacy and when it is off

- **No personal data kept:** no cookies and nothing stored about the visitor. A visit (`sid`) is 12
  random characters that live only while the page is open, so no one is followed across visits. Text
  typed into fields is never read.
- **When it doesn't run:**
  - when `VITE_ANALYTICS_ENDPOINT` wasn't set at build time;
  - in the Vite dev server;
  - inside a frame (so the dashboard's heatmap preview doesn't count);
  - for browsers sending Do Not Track or Global Privacy Control.
- **Opting out:** visiting any page with `?notrack` stops tracking in that browser (saved in
  `localStorage`), and `?track` turns it back on. Use this to exclude your own visits.

---

## 12. Visitor analytics: the collector, database and dashboard (back end)

**What it is:** one Cloudflare Worker, `personal-website-analytics`, in `analytics/`.

| Route | Access | Purpose |
|-------|--------|---------|
| `POST /collect` (+ `OPTIONS` preflight) | Public, origin-checked | Receives event batches from the tracker |
| `GET /` | Password | The dashboard page |
| `GET /api/stats?days=N` | Password | The dashboard's numbers as JSON (`days` 1–400, default 30) |
| `GET /api/public-stats` | Public (any origin, cached 5 min) | A 30-day summary for the site's "Site stats" strip, aggregates only: visits, page views, time on page, scroll depth, quick exits (under 10 s), visits and page views per day, sections reached, referring sites and countries with at least 3 visits (plus Direct), devices, browsers, operating systems, and project and contact clicks for the site's own labels. No click positions, link text, URLs, error messages or single events (`publicStats` in `stats.js`) |

Any other path returns 404, and any other method returns 405.

### Collecting

The code is in `analytics/src/index.js` and `collect.js`. The collector:

1. **Checks the origin.**
   - The `Origin` header must be in `ALLOWED_ORIGINS` (`https://nutritiousblueberrymuffins.github.io`).
   - Anything else gets **403**.
   - Allowed origins get CORS headers.
2. **Filters bots.** User agents matching bot, crawler, headless, Lighthouse, curl, python and similar
   (or no user agent) get **204** but are not stored. `ALLOW_HEADLESS=true` lifts this for local tests.
3. **Limits size.** Bodies over 64 KB get **413**. Invalid JSON gets **400**.
4. **Validates everything** (`toRows()` in `collect.js`). Everything from the browser is treated as
   untrusted.
   - The session id must match `^[a-z0-9]{8,32}$`.
   - At most 50 events are kept per batch.
   - Only types in `EVENT_TYPES` are kept; unknown types are dropped.
   - Strings are whitespace-collapsed and capped (path 200, target 120, label 80, href 300).
   - `x` / `y` must be fractions between 0 and 1.
   - `track` and `props` are kept as small flat objects (12 keys max, `[a-z0-9_]` names, short strings,
     numbers and booleans only).
   - A browser timestamp more than a day off server time is replaced with server time.
   - A batch with no valid events gets **400**.
5. **Adds context on the server.**
   - Device, browser and OS come from the user agent (`parseUserAgent()`).
   - A touch-first "desktop" becomes a tablet, or a phone if it is under 768 px wide.
   - The two-letter country comes from Cloudflare (`request.cf.country`).
   - **IP addresses are never stored.**
6. **Stores** all rows in one `DB.batch()` of parameterised `INSERT`s, then answers **204**.
7. **Logs** one JSON line per request to Workers Logs:
   - `{route:"collect", outcome:"stored" | "skipped" | "rejected", reason, ...}`;
   - never the payload.

   To read the logs: Cloudflare dashboard → Workers & Pages → personal-website-analytics → Logs.

### Database

`analytics/schema.sql` defines one table, `events`, in the D1 (SQLite) database
`personal-website-analytics`. Each row is one event.

| Column | Contents |
|--------|----------|
| `received_at` | Server time |
| `ts` | Browser time |
| `session_id` | The visit's random id |
| `type` | The event type |
| `path` | Page path |
| `target`, `label`, `href`, `x`, `y`, `track` | Clicks only |
| `props` | Everything else, as JSON |
| `viewport_w`, `lang`, `country`, `device`, `browser`, `os` | Visit context |

- **Indexes:** on `received_at`, `(type, received_at)` and `session_id`.
- **Retention:** a daily cron (`17 3 * * *`, i.e. 03:17 UTC) deletes events older than `RETENTION_DAYS`
  (395).

### Dashboard

**The page:** `analytics/src/dashboard.html`, bundled into the Worker as text.

**Signing in:**

- The browser shows a password prompt (HTTP Basic auth). Any user name works; the password is the
  `DASHBOARD_PASSWORD` secret.
- The password check is constant-time.
- Responses are `no-store` and can't be framed.

**What it shows**, for a chosen range of 24 h, 7, 30 or 90 days, or 1 year:

- totals: visits, page views, clicks (and clicks per visit), share of visits that clicked, average time
  on page while the tab was visible, rage clicks, dead clicks and JavaScript errors;
- visits and clicks per day (SVG charts);
- how far visitors get (share of visits that saw each section) and scroll depth;
- the most clicked things;
- projects opened, contact methods, and "On this thread" links followed;
- timeline entries viewed and how visitors move through the timeline (and the timeline filters
  used, from before they were removed);
- rage and dead clicks;
- referrers, countries, devices, browsers, pages and JavaScript errors;
- a **click heatmap** drawn over the live page in an iframe (desktop or phone view), with clicks, rage
  clicks and dead clicks in different colours;
- the 40 most recent events.

**Where the numbers come from:** `analytics/src/stats.js` runs all the queries in one parameterised
`DB.batch()`. Nothing from the request reaches the SQL text.

### Configuration

| Setting | Where | Value / purpose |
|---------|-------|-----------------|
| `database_id` | `analytics/wrangler.toml` | The D1 database (not a secret) |
| `ALLOWED_ORIGINS` | `wrangler.toml` `[vars]` | Sites allowed to send events |
| `SITE_URL` | `wrangler.toml` `[vars]` | The page the heatmap draws over |
| `RETENTION_DAYS` | `wrangler.toml` `[vars]` | 395 |
| `[observability] enabled` | `wrangler.toml` | Turns on Workers Logs |
| `DASHBOARD_PASSWORD` | Worker secret, set by the deploy from the GitHub secret `ANALYTICS_DASHBOARD_PASSWORD` | Dashboard password |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub repository secrets | Let the workflow deploy |
| `ANALYTICS_ENDPOINT` | GitHub repository **variable** | The collector URL, passed to the site build as `VITE_ANALYTICS_ENDPOINT` |

**Live addresses:**

- Collector: `https://personal-website-analytics.tonynscholar.workers.dev/collect`
- Dashboard: the same host at `/`

### Tests

`analytics/test/collect.test.js` has 7 tests covering:

- turning a click into a row;
- dropping unknown types and bad values;
- trimming and the clock fallback;
- rejecting bad batches;
- the 50-event cap;
- touch-based device detection;
- user-agent parsing.

Run them with `cd analytics && npm test`. The deploy workflow runs them before every deploy.

### If no visits show up

1. Check the Worker's Logs.
   - `stored` lines mean it works.
   - `rejected … origin` means the site's address isn't in `ALLOWED_ORIGINS`.
   - No lines at all means no browser is sending.
2. Open the site with `?track` once. An earlier `?notrack` keeps your own browser opted out.
3. Make sure you aren't viewing the site inside the dashboard's heatmap; framed visits are never counted.
4. Check for Do Not Track, Global Privacy Control, or an ad or privacy blocker. Blockers often block
   `/collect` addresses. Try a phone or another browser.

---

## 13. Build, hosting and deploys

**Build:**

- `client/vite.config.js` makes a multi-page build of `index.html`, `timeline/index.html` and
  `404.html` into `client/dist`.
- `BASE_PATH` sets the URL prefix: `/personal-website` on GitHub Pages, `/` locally.

**Website deploy** (`.github/workflows/deploy-pages.yml`), on every push to `main`:

1. Installs with Node 22 and `npm ci`.
2. Builds with `BASE_PATH` from Pages and `VITE_ANALYTICS_ENDPOINT` from the `ANALYTICS_ENDPOINT`
   variable.
3. Uploads `client/dist` and deploys it to GitHub Pages.

Live site: https://nutritiousblueberrymuffins.github.io/personal-website/

**Analytics deploy** (`.github/workflows/deploy-analytics.yml`), on pushes that touch `analytics/` or the
workflow, or when run by hand:

1. Skips with a notice if the Cloudflare secrets are missing.
2. Installs and runs the tests.
3. Finds or creates the D1 database and applies `schema.sql`. This step is idempotent.
4. Deploys the Worker with `wrangler deploy` and writes the dashboard and collector addresses to the run
   summary.
5. Sets `DASHBOARD_PASSWORD` from the GitHub secret.

**Local development:** see the [README](../README.md#run-it-locally) and
[analytics/README.md](../analytics/README.md#working-on-it-locally).

---

## 14. Figma file

The design source is the Figma file "Tony — Personal website (Threadline style)". These changes were
made there before the site was rebuilt to match:

- **Dotted background on every design frame,** set up as a repeating image (tile) fill.
- **Drifting dots:**
  - animated with Smart Animate prototype reactions that run on a timer (*After delay*), so the dots
    drift horizontally at a steady speed and fade in and out;
  - tuned over several rounds to be smoother, horizontal, and at the final speed.
- **Hero frame fixed** so the dots fill it fully. A white gap on the left came from the frame hugging
  its content instead of filling the width.
- **One background colour:** all page backgrounds set to the same white, removing the grey on the middle
  page.

The website implements the same look: the dot grid in [section 4](#4-drifting-dot-grid-background) and
the tokens in [section 2](#2-threadline-design-system).

---

## 15. File map

| Path | What it is |
|------|------------|
| `client/index.html` | The one-page site |
| `client/timeline/index.html` | Forwards old `/timeline/` links to `/#timeline` |
| `client/404.html` | Not-found page |
| `client/vite.config.js` | Multi-page build, base path |
| `client/src/styles/designtoken.css` | Tokens, text styles, root scaling |
| `client/src/styles/site.css` | Layout, components, dot grid, breakpoints, section guide |
| `client/src/styles/motion.css` | Animations and hover effects, section transitions |
| `client/src/styles/animations.css` | Reduced-motion override |
| `client/src/scripts/main.js` | Every page: font, analytics, motion, the Office easter egg, the header's To-do list, My story and Site stats tabs, home links |
| `client/src/scripts/header-drawer.js` | The header's pull-down tabs: a thin tab under the header opens a drawer (pull it down 24 px or click; push up, click, ×, Escape or a click elsewhere closes it); the tab rides on the drawer's edge, opening one closes any other, and an open drawer sits over the other tabs. Used by To-do list (left) and Site stats (right). With `launch`, the same tab opens something else instead of a drawer: My story (centre) uses that. All three tabs stay in one row: at 520 px and narrower they drop their grip lines and some padding and sit flush with the edges, and below 350 px they drop their arrows too |
| `client/src/scripts/todo-list.js` | "To-do list": the tab on the left of the header, under the name. Its drawer (narrower than the others, 30 rem) is a read-only checklist from `<template id="todo-list">` (see [section 5](#5-page-structure-and-content)): the things Tony is working through to learn software engineering, "10 of 19 done" with a navy bar, then each item with a ring, filled and ticked once it's done, a note on the right, and links to the material underneath. Pages without the template get no tab |
| `client/src/scripts/my-story.js` | "My story": the tab in the middle of the header opens the 3D journey (see [section 5](#5-page-structure-and-content)): the camera pulls back and tilts the page (`.page`) back onto the dotted background, and a panel pops out of it from the tab with the story from `<template id="my-story">` (Tony's own words, scrolling inside the card) and a button through to the Python mind map. Pages without the template get no tab. Until it's opened once (remembered in `localStorage` as `my-story-opened`), the tab gives one small nudge every 10 s: it tugs down and bounces back (`tab-tug` in `motion.css`), then a light-blue glint sweeps through its letters (`tab-shine`) |
| `client/src/scripts/header-stats.js` | "Site stats": the tab on the right of the header, under the nav. Its drawer shows the public 30-day summary from `/api/public-stats` (address built from `VITE_ANALYTICS_ENDPOINT`, falling back to the live Worker): six tiles, a visits-per-day chart with a scale and dates, and lists; it scrolls when taller than the screen. Fetched on first open and again after 5 minutes |
| `client/src/scripts/office-clip.js` | Easter egg: a mug button fixed bottom-left that jingles every 6 s (`mug-jingle` in `motion.css`) until it has been clicked once, remembered in `localStorage` as `office-mug-found`. Clicking it slides "The Office x LinkedIn" banner, full width, up from the bottom edge (350 ms, ease-out, no fade) until the whole banner is in view, and plays a 9-second clip (`client/public/assets/office/`). A click anywhere or Escape slides it back down and stops the sound |
| `client/src/scripts/home.js` | Home page: timeline, hero strip, section flow |
| `client/src/scripts/analytics.js` | The analytics tracker |
| `client/src/scripts/motion.js` | Reveals, ripples, tilt, glow, magnet, progress bar |
| `client/src/scripts/hero-thread.js` | Hero "On this thread" drifting strip |
| `client/src/scripts/timeline.js` | The endless timeline and its details panel |
| `client/src/scripts/mindmap.jsx` | The Python mind map page: Excalidraw's viewer (React) in view-only mode, loading `public/mindmap/scene.json` and fetching each image as it comes into view (see [section 5](#5-page-structure-and-content)) |
| `client/src/styles/mindmap.css` | That page's layout: header, title bar, the viewer filling the rest |
| `client/scripts/build-mindmap.mjs` | `npm run build:mindmap <export>`: turns an Obsidian Excalidraw export into `public/mindmap/` (cleaned scene, WebP images, fonts) |
| `client/public/mindmap/` | The prepared mind map: `scene.json`, `images/`, `fonts/` (about 6 MB, committed) |
| `client/src/scripts/site-map.js` | The site map: "Map" in the nav or "Open as a map" on the timeline opens the whole site as a full-screen, hand-drawn map (Rough.js), an island per section, to pan, zoom, rearrange, draw on and click through to places on the page; nothing is saved (see [section 7](#7-interactive-timeline)) |
| `client/src/scripts/photo-slides.js` | Hero photo slideshow: arrows, counter, click / swipe, arrow keys, screen-reader announcements |
| `client/src/scripts/project-carousel.js` | Project carousel arrows: step one card, fade out at each end, hide if all cards fit |
| `client/src/scripts/section-flow.js` | Section guide, chapter lines, current section |
| `client/src/data/timeline.json` / `.schema.json` | Timeline entries and their schema |
| `client/public/` | Icons, favicon, sharing image, `sitemap.xml` |
| `analytics/src/index.js` | Worker routes: collect, dashboard, stats, password, cron |
| `analytics/src/collect.js` | Batch validation, user-agent parsing, bot filter |
| `analytics/src/stats.js` | Dashboard queries |
| `analytics/src/dashboard.html` | Dashboard page |
| `analytics/schema.sql` | The `events` table |
| `analytics/wrangler.toml` | Worker and database configuration |
| `analytics/test/collect.test.js` | Collector tests |
| `.github/workflows/deploy-pages.yml` | Website deploy |
| `.github/workflows/deploy-analytics.yml` | Analytics deploy |
| `docs/CONVERSATION-LOG.md` | The build history, request by request |

---

## 16. Change history

| PR | Change |
|----|--------|
| [#1](https://github.com/nutritiousblueberrymuffins/personal-website/pull/1) | Full redesign to the Figma Threadline style: one page, tokens, drifting dots, timeline on the thread; the music player, portrait slides and animation showcase were removed |
| [#2](https://github.com/nutritiousblueberrymuffins/personal-website/pull/2) | Scales with the window, visible drifting dots, fits phones and desktops |
| [#3](https://github.com/nutritiousblueberrymuffins/personal-website/pull/3) | Scales up correctly on wide windows and when zoomed out |
| [#4](https://github.com/nutritiousblueberrymuffins/personal-website/pull/4) | Self-built analytics: tracker, Cloudflare collector, D1 database, dashboard, deploy |
| [#5](https://github.com/nutritiousblueberrymuffins/personal-website/pull/5) | One log line per collect request (Workers Logs); the live database id in `wrangler.toml` |
| [#6](https://github.com/nutritiousblueberrymuffins/personal-website/pull/6) | Timeline drag and back / forward arrows; motion on scroll, hover and click |
| [#7](https://github.com/nutritiousblueberrymuffins/personal-website/pull/7) | Endless timeline that keeps going forward or backward |
| [#8](https://github.com/nutritiousblueberrymuffins/personal-website/pull/8) | Hero thread drifts left forever, with hover, drag and flick; drags no longer count as clicks |
| [#9](https://github.com/nutritiousblueberrymuffins/personal-website/pull/9) | Scrolling moves between sections: settling, rise and recede, chapter lines, section guide |
| [#10](https://github.com/nutritiousblueberrymuffins/personal-website/pull/10) | New contact email; LinkedIn link added |
