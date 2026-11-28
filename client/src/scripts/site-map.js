// Site map: the whole website as a full-screen, hand-drawn map, in the spirit of Excalidraw. It
// comes first on every load of the home page (unless the address names a section), and "Map" in
// the header, or "Open as a map" next to the timeline's arrows (which opens on the Timeline),
// brings it back. It takes over the screen with one island per section, in page order: Intro (with
// the header's My story, To-do list and Site stats), About (the At a glance facts), Projects, the
// Timeline (every entry as a snake of cards along a wobbly thread) and Contact. A sketchy thread
// joins the islands. The look lives in site.css ("Site map").
//
// Clicking a card goes there: the map closes and the page scrolls to that section, project,
// contact card or fact (lit up for a moment), opens the timeline on that entry, or opens My
// story, the To-do list or Site stats. The island you were on when you opened the map says
// "You are here".
//
// Moving about: drag the paper (mouse, touch or pen) to pan; the wheel pans too, and Ctrl + wheel
// (or a trackpad pinch) zooms toward the pointer; two fingers pinch on a phone. The arrow keys pan,
// + and - zoom, 0 fits everything on screen.
//
// Playing with it: with the Move tool, drag any card somewhere else (a press that barely moves is
// a click). The Pen draws freehand in three colours. "Reset map" puts the cards back and clears
// the drawing. Nothing is saved: a refresh starts over, by design.
//
// It's a modal dialog: the rest of the page is inert while it's open, and Escape or × closes it,
// returning focus to where it was opened from. The page itself stays the accessible version.
import rough from 'roughjs';
import '@fontsource/patrick-hand';
import { entries, withToday, cardDate, LABELS, START_ID, NOW_ID, isUpcoming, jumpTo } from './timeline.js';

const CARD = { w: 200, h: 96, gap: 70, swing: 56, rowGap: 190, rowGapSmall: 56 };
const ISLAND = { pad: 44, titleRoom: 64, gap: 150 };
// Cards per row: fewer on a phone, so the map is tall rather than wide.
const perRow = () => (window.innerWidth < 700 ? 3 : 6);
const ZOOM = { min: 0.2, max: 4, fit: 0.45 };
const PAN_STEP = 80;
// How far a press may travel and still count as a click on a card.
const CLICK_SLOP = 6;
const COLOURS = [
  ['navy', '#273b70'],
  ['red', '#c62828'],
  ['green', '#2e7d32'],
];
const PEN_WIDTH = 3;
const INK = { stroke: '#222b36', paper: '#ffffff', faint: '#fafbfd', navy: '#273b70', axis: '#9daec4' };
const SPOTLIGHT_MS = 2400;

const SECTIONS = [
  ['top', 'Intro'],
  ['about', 'About'],
  ['projects', 'Projects'],
  ['timeline', 'Timeline'],
  ['contact', 'Contact'],
];

const navButton = document.getElementById('site-map-open');
const timelineButton = document.getElementById('timeline-map-open');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const ICONS = {
  move: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 2v16M2 10h16M10 2 7.5 4.5M10 2l2.5 2.5M10 18l-2.5-2.5M10 18l2.5-2.5M2 10l2.5-2.5M2 10l2.5 2.5M18 10l-2.5-2.5M18 10l-2.5 2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pen: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m3 17 .9-3.6L13.5 3.8a1.6 1.6 0 0 1 2.3 0l.4.4a1.6 1.6 0 0 1 0 2.3L6.6 16.1 3 17ZM12 5.3l2.7 2.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  fit: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  reset: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10a6 6 0 1 0 1.8-4.3M4 3v3.5h3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  minus: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8h9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  plus: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function afterNextFrame(callback) {
  requestAnimationFrame(() => setTimeout(callback, 0));
}

const text = (node, selector) => node?.querySelector(selector)?.textContent.trim() ?? '';

// ---------- Going places ----------

function scrollToSection(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
}

// Scrolls something into view (a project card sideways in its carousel too) and lights it up for
// a moment.
function spotlight(node) {
  node.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center', inline: 'center' });
  node.classList.remove('is-spotlit');
  void node.offsetWidth;
  node.classList.add('is-spotlit');
  setTimeout(() => node.classList.remove('is-spotlit'), SPOTLIGHT_MS);
}

// The header's tabs open their own things; the map just pulls the tab.
function pullTab(place) {
  return () => {
    scrollToSection('top');
    document.querySelector(`.header-drawer--${place} .header-tab`)?.click();
  };
}

// ---------- What's on the map ----------
// Each island is a section; each card is something on the page and where a click goes.

function readIslands() {
  const islands = [];
  const section = (id) => document.getElementById(id);

  if (section('top')) {
    const cards = [
      { title: text(section('top'), '#intro-title') || 'Start here', sub: 'Start here', go: () => scrollToSection('top') },
    ];
    const tabs = [
      ['center', 'My story', 'The journey, in 3D'],
      ['left', 'To-do list', 'My goals'],
      ['right', 'Site stats', 'The last 30 days'],
    ];
    for (const [place, title, sub] of tabs) {
      if (document.querySelector(`.header-drawer--${place} .header-tab`)) {
        cards.push({ title, sub, go: pullTab(place), style: 'tab' });
      }
    }
    islands.push({ id: 'top', name: 'Intro', cards });
  }

  if (section('about')) {
    const glance = document.getElementById('glance');
    const cards = [
      { title: text(section('about'), '#about-title') || 'About me', sub: 'About me', go: () => scrollToSection('about') },
      ...[...(glance?.querySelectorAll('dl > div') ?? [])].map((fact) => ({
        title: text(fact, 'dd'),
        sub: text(fact, 'dt'),
        go: () => spotlight(glance),
      })),
    ];
    // The Python mind map is a page of its own; its card opens that page.
    const mindmap = section('about').querySelector('.about__mindmap');
    if (mindmap) {
      cards.push({ title: 'Python mind map', sub: 'My study notes, as a drawing', note: 'Open the page →', style: 'project', go: () => { window.location.href = mindmap.href; } });
    }
    islands.push({ id: 'about', name: 'About', cards });
  }

  if (section('projects')) {
    const cards = [...section('projects').querySelectorAll('.project-card')].map((card) => ({
      title: text(card, '.project-card__title'),
      sub: text(card, '.project-card__eyebrow'),
      go: () => spotlight(card),
      style: 'project',
    }));
    islands.push({ id: 'projects', name: 'Projects', cards });
  }

  if (section('timeline')) {
    const cards = withToday(entries).map((entry) => ({
      title: entry.title,
      sub: cardDate(entry),
      note: LABELS[entry.type] ?? entry.type,
      entry,
      style: entry.id === NOW_ID ? 'today' : isUpcoming(entry) ? 'upcoming' : entry.id === START_ID ? 'start' : 'entry',
      go: () => {
        scrollToSection('timeline');
        jumpTo(entry.id);
      },
    }));
    islands.push({ id: 'timeline', name: 'Timeline', cards, snake: true });
  }

  if (section('contact')) {
    const cards = [...section('contact').querySelectorAll('li:not([hidden]) .contact-card')].map((card) => ({
      title: text(card, '.label-section'),
      sub: text(card, '.contact-card__value'),
      go: () => spotlight(card),
    }));
    islands.push({ id: 'contact', name: 'Contact', cards });
  }

  return islands.filter((island) => island.cards.length);
}

// The section crossing the middle of the window: where the visitor is when the map opens.
function currentSectionId() {
  const middle = window.innerHeight / 2;
  for (const [id] of SECTIONS) {
    const rect = document.getElementById(id)?.getBoundingClientRect();
    if (rect && rect.top <= middle && rect.bottom > middle) return id;
  }
  return window.scrollY < 40 ? 'top' : null;
}

// ---------- The map ----------

function createMap(islands) {
  const root = element('div', 'site-map site-map--move');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Site map');
  root.innerHTML = `
    <div class="site-map__viewport">
      <div class="site-map__world">
        <svg class="map-thread" aria-hidden="true"></svg>
        <div class="map-labels"></div>
        <div class="map-cards"></div>
        <svg class="map-ink" aria-hidden="true"></svg>
      </div>
    </div>
    <div class="site-map__head">
      <p class="site-map__title">Site map</p>
      <p class="site-map__hint">Click a card to go there. Drag the paper to look around, drag a card to move it, or draw on it. Refresh to start over.</p>
    </div>
    <button class="site-map__close" type="button" aria-label="Close the map">${ICONS.close}</button>
    <div class="site-map__tools">
      <div class="site-map__group" role="group" aria-label="Tool">
        <button class="map-tool" type="button" data-tool="move" aria-pressed="true" aria-label="Move (V)" title="Move (V)">${ICONS.move}</button>
        <button class="map-tool" type="button" data-tool="pen" aria-pressed="false" aria-label="Pen (P)" title="Pen (P)">${ICONS.pen}</button>
      </div>
      <div class="site-map__group site-map__colours" role="group" aria-label="Pen colour">
        ${COLOURS.map(([name, hex], i) => `<button class="map-colour" type="button" data-colour="${hex}" style="--ink: ${hex}" aria-pressed="${i === 0}" aria-label="${name[0].toUpperCase() + name.slice(1)} pen"></button>`).join('')}
      </div>
      <div class="site-map__group" role="group" aria-label="Zoom">
        <button class="map-tool" type="button" data-zoom="out" aria-label="Zoom out (-)" title="Zoom out (-)">${ICONS.minus}</button>
        <output class="site-map__zoom" aria-live="off">100%</output>
        <button class="map-tool" type="button" data-zoom="in" aria-label="Zoom in (+)" title="Zoom in (+)">${ICONS.plus}</button>
        <button class="map-tool" type="button" data-zoom="fit" aria-label="Fit everything on screen (0)" title="Fit everything on screen (0)">${ICONS.fit}</button>
      </div>
      <button class="map-tool map-tool--reset" type="button" data-reset>${ICONS.reset}<span>Reset map</span></button>
    </div>`;
  document.body.append(root);

  const viewport = root.querySelector('.site-map__viewport');
  const world = root.querySelector('.site-map__world');
  const threadLayer = root.querySelector('.map-thread');
  const labelLayer = root.querySelector('.map-labels');
  const cardLayer = root.querySelector('.map-cards');
  const inkLayer = root.querySelector('.map-ink');
  const zoomLabel = root.querySelector('.site-map__zoom');
  const closeButton = root.querySelector('.site-map__close');
  const head = root.querySelector('.site-map__head');
  const tools = root.querySelector('.site-map__tools');
  const threadPen = rough.svg(threadLayer);

  // ---------- The view ----------
  // screen = world * s + (x, y). Only this transform changes while panning and zooming.

  const view = { x: 0, y: 0, s: 1 };
  let frame = 0;
  function render() {
    frame = 0;
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.s})`;
    const cell = 28 * view.s;
    viewport.style.backgroundSize = `${cell}px ${cell}px`;
    viewport.style.backgroundPosition = `${view.x}px ${view.y}px`;
    zoomLabel.textContent = `${Math.round(view.s * 100)}%`;
  }
  function scheduleRender() {
    frame ||= requestAnimationFrame(render);
  }
  const toWorld = (sx, sy) => ({ x: (sx - view.x) / view.s, y: (sy - view.y) / view.s });

  // Zooms so that the screen point (sx, sy) stays over the same spot on the paper.
  function zoomAt(scale, sx, sy) {
    const next = Math.min(ZOOM.max, Math.max(ZOOM.min, scale));
    const before = toWorld(sx, sy);
    view.s = next;
    view.x = sx - before.x * next;
    view.y = sy - before.y * next;
    scheduleRender();
  }
  function zoomBy(factor) {
    zoomAt(view.s * factor, viewport.clientWidth / 2, viewport.clientHeight / 2);
  }

  // Fits a box on screen, a little smaller than the window. On a small screen that would be too
  // small to read, so it stops at ZOOM.fit and shows the box's top-left corner instead.
  function fitBox(box) {
    // Room for the title card at the top and the tools at the bottom.
    const pad = { x: 48, top: head.offsetHeight + 40, bottom: tools.offsetHeight + 44 };
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    const room = { w: vw - pad.x * 2, h: vh - pad.top - pad.bottom };
    const scale = Math.min(1.4, room.w / (box.w || 1), room.h / (box.h || 1));
    if (scale >= ZOOM.fit) {
      view.s = scale;
      view.x = pad.x + (room.w - box.w * scale) / 2 - box.x * scale;
      view.y = pad.top + (room.h - box.h * scale) / 2 - box.y * scale;
    } else {
      view.s = ZOOM.fit;
      view.x = pad.x + Math.max(0, (room.w - box.w * view.s) / 2) - box.x * view.s;
      view.y = pad.top - box.y * view.s;
    }
    scheduleRender();
  }
  const fit = () => fitBox(bounds(cards));
  const fitIsland = (id) => {
    const island = islands.find((one) => one.id === id);
    if (island) fitBox(island.box);
    else fit();
  };

  // ---------- The cards and islands ----------

  const cards = [];
  for (const island of islands) {
    for (const spec of island.cards) {
      cards.push({ ...spec, island, x: 0, y: 0, node: null });
    }
  }
  const byNode = new WeakMap();

  // Where everything starts. Islands sit one under another in page order, each a grid of cards
  // (`cols` across); the timeline's is a snake, left to right then back again, each card swinging
  // a little above or below its row so the thread zigzags between them.
  function layout() {
    const cols = perRow();
    let y = 0;
    for (const island of islands) {
      const own = cards.filter((card) => card.island === island);
      // Only as wide as its own cards.
      const width = Math.min(cols, own.length) * (CARD.w + CARD.gap) - CARD.gap + ISLAND.pad * 2;
      const rowGap = island.snake ? CARD.rowGap : CARD.rowGapSmall;
      const top = y + ISLAND.titleRoom;
      let rows = 0;
      own.forEach((card, i) => {
        const row = Math.floor(i / cols);
        const col = i % cols;
        const across = island.snake && row % 2 ? cols - 1 - col : col;
        const swing = island.snake ? (i % 2 ? CARD.swing : -CARD.swing) + Math.round(Math.sin(i * 1.3) * 14) : Math.round(Math.sin(i * 2.1) * 8);
        card.x = ISLAND.pad + across * (CARD.w + CARD.gap);
        card.y = top + (island.snake ? CARD.swing : 0) + row * (CARD.h + rowGap) + swing;
        rows = row + 1;
      });
      const height = ISLAND.titleRoom + (island.snake ? CARD.swing * 2 : 0) + rows * (CARD.h + rowGap) - rowGap + ISLAND.pad;
      island.box = { x: 0, y, w: width, h: height };
      y += height + ISLAND.gap;
    }
  }

  function buildCard(card, i) {
    const node = element('div', `map-card map-card--${card.style ?? 'plain'}`);
    node.dataset.index = String(i);
    const today = card.style === 'today';
    const upcoming = card.style === 'upcoming';

    // The sketchy card itself, drawn once with a fixed seed so it never jitters.
    const paper = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    paper.setAttribute('class', 'map-card__paper');
    paper.setAttribute('width', String(CARD.w));
    paper.setAttribute('height', String(CARD.h));
    paper.setAttribute('aria-hidden', 'true');
    paper.append(rough.svg(paper).rectangle(3, 3, CARD.w - 6, CARD.h - 6, {
      seed: 20 + i,
      roughness: 1.5,
      bowing: 1.4,
      stroke: today ? INK.navy : INK.stroke,
      strokeWidth: card.style === 'start' || card.style === 'project' ? 2.2 : 1.5,
      strokeLineDash: upcoming ? [7, 5] : undefined,
      fill: today ? INK.navy : upcoming ? INK.faint : INK.paper,
      fillStyle: 'solid',
    }));
    node.append(paper);

    if (card.style === 'start') node.append(element('span', 'map-card__badge', '✦ Where it began'));
    if (today) node.append(element('span', 'map-card__badge map-card__badge--now', '● You are here'));
    if (upcoming) node.append(element('span', 'map-card__badge', 'Upcoming'));
    node.append(element('span', 'map-card__date', card.sub), element('span', 'map-card__title', card.title));
    node.append(element('span', 'map-card__type', card.note ?? 'Go there →'));
    card.node = node;
    byNode.set(node, card);
    cardLayer.append(node);
  }

  function buildIsland(island, i) {
    const title = element('button', 'map-island__title', island.name);
    title.type = 'button';
    title.dataset.island = island.id;
    const here = element('span', 'map-island__here', '● You are here');
    title.append(here);
    island.titleNode = title;
    island.hereNode = here;
    labelLayer.append(title);
    island.seed = 50 + i;
  }

  function place(card) {
    card.node.style.transform = `translate(${card.x}px, ${card.y}px)`;
  }

  function bounds(list) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const island of islands) {
      x1 = Math.min(x1, island.box.x);
      y1 = Math.min(y1, island.box.y);
      x2 = Math.max(x2, island.box.x + island.box.w);
      y2 = Math.max(y2, island.box.y + island.box.h);
    }
    for (const card of list) {
      x1 = Math.min(x1, card.x);
      y1 = Math.min(y1, card.y - 24);
      x2 = Math.max(x2, card.x + CARD.w);
      y2 = Math.max(y2, card.y + CARD.h);
    }
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }

  // The islands' outlines and the threads: one from island title to island title in page order,
  // and on the timeline one from each card's middle to the next, dashed into an upcoming one.
  // Redrawn whenever a card moves, with fixed seeds so the wobble stays put.
  let threadFrame = 0;
  function drawThread() {
    threadFrame = 0;
    threadLayer.replaceChildren();
    for (const island of islands) {
      const { x, y, w, h } = island.box;
      threadLayer.append(threadPen.rectangle(x, y, w, h, {
        seed: island.seed,
        roughness: 2.2,
        bowing: 1.6,
        stroke: INK.axis,
        strokeWidth: 1.5,
        fill: 'none',
      }));
      island.titleNode.style.transform = `translate(${x + 28}px, ${y - 18}px)`;
    }
    const line = (ax, ay, bx, by, seed, dashed) => threadLayer.append(threadPen.line(ax, ay, bx, by, {
      seed,
      roughness: 1.6,
      bowing: 1.4,
      stroke: INK.navy,
      strokeWidth: 2,
      strokeLineDash: dashed ? [9, 7] : undefined,
    }));
    for (let i = 0; i < islands.length - 1; i++) {
      const a = islands[i].box;
      const b = islands[i + 1].box;
      line(a.x + 40, a.y + a.h, b.x + 40, b.y - 4, 300 + i, false);
    }
    for (const island of islands.filter((one) => one.snake)) {
      const own = cards.filter((card) => card.island === island);
      for (let i = 0; i < own.length - 1; i++) {
        const a = own[i];
        const b = own[i + 1];
        line(a.x + CARD.w / 2, a.y + CARD.h / 2, b.x + CARD.w / 2, b.y + CARD.h / 2, 7 + i, b.style === 'upcoming');
      }
    }
  }
  function scheduleThread() {
    threadFrame ||= requestAnimationFrame(drawThread);
  }

  // Until a card has been moved, everything is laid out again each time the map opens, so it
  // suits the window's width now (a phone turned sideways, say).
  let untouched = true;
  function resetCards() {
    layout();
    for (const card of cards) place(card);
    drawThread();
    untouched = true;
  }

  islands.forEach(buildIsland);
  cards.forEach(buildCard);
  resetCards();

  // ---------- Tools ----------

  let tool = 'move';
  let colour = COLOURS[0][1];
  const toolButtons = [...root.querySelectorAll('.map-tool[data-tool]')];
  function setTool(next) {
    tool = next;
    for (const button of toolButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.tool === next));
    }
    root.classList.remove('site-map--move', 'site-map--pen');
    root.classList.add(`site-map--${next}`);
  }
  for (const button of toolButtons) {
    button.addEventListener('click', () => setTool(button.dataset.tool));
  }
  const colourButtons = [...root.querySelectorAll('.map-colour')];
  for (const button of colourButtons) {
    button.addEventListener('click', () => {
      colour = button.dataset.colour;
      for (const other of colourButtons) {
        other.setAttribute('aria-pressed', String(other === button));
      }
      setTool('pen');
    });
  }
  root.querySelector('[data-zoom="in"]').addEventListener('click', () => zoomBy(1.25));
  root.querySelector('[data-zoom="out"]').addEventListener('click', () => zoomBy(1 / 1.25));
  root.querySelector('[data-zoom="fit"]').addEventListener('click', fit);
  root.querySelector('[data-reset]').addEventListener('click', () => {
    resetCards();
    inkLayer.replaceChildren();
    fit();
  });

  // ---------- Drawing ----------
  // A stroke is a path in world units.

  function startStroke(point) {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute('class', 'map-stroke');
    line.setAttribute('stroke', colour);
    line.setAttribute('stroke-width', String(PEN_WIDTH));
    inkLayer.append(line);
    // A dot for a tap.
    const stroke = { line, d: `M${point.x.toFixed(1)} ${point.y.toFixed(1)} l0.01 0` };
    line.setAttribute('d', stroke.d);
    return stroke;
  }
  function extendStroke(stroke, point) {
    stroke.d += ` L${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    stroke.line.setAttribute('d', stroke.d);
  }

  // ---------- Pointers: pan, pinch, drag a card, click a card, draw ----------

  const pointers = new Map();
  let gesture = null;

  viewport.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    // Capture keeps the gesture going if the pointer leaves the window.
    try {
      viewport.setPointerCapture(event.pointerId);
    } catch {}
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 2) {
      // A second finger: whatever was happening becomes a pinch.
      finishGesture();
      const [p, q] = [...pointers.values()];
      gesture = { kind: 'pinch', distance: Math.hypot(q.x - p.x, q.y - p.y), scale: view.s };
      return;
    }
    if (pointers.size > 2) return;

    const sx = event.clientX;
    const sy = event.clientY;
    const cardNode = event.target.closest?.('.map-card');
    const titleNode = event.target.closest?.('.map-island__title');
    if (tool === 'move' && cardNode) {
      const card = byNode.get(cardNode);
      gesture = { kind: 'card', card, sx, sy, x: card.x, y: card.y, moved: 0 };
      cardNode.classList.add('is-dragging');
      // On top of the others while it moves, and after.
      cardLayer.append(cardNode);
    } else if (tool === 'move' && titleNode) {
      gesture = { kind: 'title', id: titleNode.dataset.island, sx, sy, moved: 0 };
    } else if (tool === 'pen') {
      gesture = { kind: 'draw', stroke: startStroke(toWorld(sx, sy)) };
    } else {
      gesture = { kind: 'pan', sx, sy, x: view.x, y: view.y };
      viewport.classList.add('is-panning');
    }
  });

  viewport.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!gesture) return;

    if (gesture.kind === 'pinch') {
      if (pointers.size < 2) return;
      const [p, q] = [...pointers.values()];
      const distance = Math.hypot(q.x - p.x, q.y - p.y);
      zoomAt(gesture.scale * (distance / gesture.distance), (p.x + q.x) / 2, (p.y + q.y) / 2);
      return;
    }
    switch (gesture.kind) {
      case 'pan':
        view.x = gesture.x + (event.clientX - gesture.sx);
        view.y = gesture.y + (event.clientY - gesture.sy);
        scheduleRender();
        break;
      case 'card':
        gesture.moved = Math.max(gesture.moved, Math.hypot(event.clientX - gesture.sx, event.clientY - gesture.sy));
        if (gesture.moved > CLICK_SLOP) {
          gesture.card.x = gesture.x + (event.clientX - gesture.sx) / view.s;
          gesture.card.y = gesture.y + (event.clientY - gesture.sy) / view.s;
          place(gesture.card);
          scheduleThread();
          untouched = false;
        }
        break;
      case 'title':
        gesture.moved = Math.max(gesture.moved, Math.hypot(event.clientX - gesture.sx, event.clientY - gesture.sy));
        break;
      case 'draw': {
        // Every position the pointer passed through since the last frame, for a smooth line.
        const samples = event.getCoalescedEvents?.();
        for (const sample of samples?.length ? samples : [event]) {
          extendStroke(gesture.stroke, toWorld(sample.clientX, sample.clientY));
        }
        break;
      }
    }
  });

  function finishGesture() {
    if (gesture?.kind === 'card') gesture.card.node.classList.remove('is-dragging');
    if (gesture?.kind === 'pan') viewport.classList.remove('is-panning');
    gesture = null;
  }
  viewport.addEventListener('pointerup', (event) => {
    pointers.delete(event.pointerId);
    if (gesture?.kind === 'pinch') {
      if (pointers.size < 2) finishGesture();
      return;
    }
    // A press that barely moved is a click: go where the card points.
    if ((gesture?.kind === 'card' || gesture?.kind === 'title') && gesture.moved <= CLICK_SLOP) {
      const { kind, card, id } = gesture;
      const go = kind === 'card' ? card.go : () => scrollToSection(id);
      finishGesture();
      visit(go);
      return;
    }
    finishGesture();
  });
  viewport.addEventListener('pointercancel', (event) => {
    pointers.delete(event.pointerId);
    if (gesture?.kind !== 'pinch' || pointers.size < 2) finishGesture();
  });

  // The wheel pans; with Ctrl (or a trackpad pinch, which browsers report the same way) it zooms.
  viewport.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      // About a fifth more or less per wheel notch; a trackpad pinch sends many small steps.
      zoomAt(view.s * Math.exp(-event.deltaY * 0.002), event.clientX, event.clientY);
      return;
    }
    const dx = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
    const dy = event.shiftKey && !event.deltaX ? 0 : event.deltaY;
    view.x -= dx;
    view.y -= dy;
    scheduleRender();
  }, { passive: false });

  // ---------- Opening, closing and going somewhere ----------

  let state = 'closed';
  let opener = null;
  let sleepers = [];
  function sleep() {
    sleepers = [...document.body.children].filter((node) => node !== root).map((node) => [node, node.inert]);
    afterNextFrame(() => {
      if (state === 'open') {
        for (const [node] of sleepers) node.inert = true;
      }
    });
  }
  function wake(then) {
    afterNextFrame(() => {
      if (state !== 'closed') return;
      for (const [node, wasInert] of sleepers) node.inert = wasInert;
      sleepers = [];
      then?.();
    });
  }

  // `by` is where focus goes back to on closing; `island` opens zoomed on that section.
  function open(by, { island } = {}) {
    if (state === 'open') return;
    state = 'open';
    opener = by ?? document.activeElement;
    root.hidden = false;
    document.documentElement.classList.add('map-open');
    if (untouched) resetCards();
    const here = currentSectionId();
    for (const one of islands) one.titleNode.classList.toggle('is-here', one.id === here);
    if (island) fitIsland(island);
    else fit();
    render();
    sleep();
    closeButton.focus({ preventScroll: true });
  }
  function close(then) {
    if (state !== 'open') return;
    state = 'closed';
    finishGesture();
    pointers.clear();
    root.hidden = true;
    document.documentElement.classList.remove('map-open');
    // The page can show itself now, if this was the map that came first.
    document.documentElement.classList.remove('map-first');
    wake(then ?? (() => opener?.focus({ preventScroll: true })));
  }
  // Closes, and once the page is awake again, goes there.
  function visit(go) {
    close(go);
  }

  closeButton.addEventListener('click', () => close());
  document.addEventListener('keydown', (event) => {
    if (state !== 'open') return;
    const keys = {
      Escape: () => close(),
      ArrowLeft: () => { view.x += PAN_STEP; scheduleRender(); },
      ArrowRight: () => { view.x -= PAN_STEP; scheduleRender(); },
      ArrowUp: () => { view.y += PAN_STEP; scheduleRender(); },
      ArrowDown: () => { view.y -= PAN_STEP; scheduleRender(); },
      '+': () => zoomBy(1.25),
      '=': () => zoomBy(1.25),
      '-': () => zoomBy(1 / 1.25),
      '0': fit,
      v: () => setTool('move'),
      p: () => setTool('pen'),
    };
    const action = keys[event.key] ?? keys[event.key.toLowerCase()];
    if (action && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      action();
    }
  });
  window.addEventListener('resize', () => {
    if (state === 'open') scheduleRender();
  });

  return { open, close };
}

const islands = readIslands();
if (islands.length && (navButton || timelineButton)) {
  const map = createMap(islands);
  if (navButton) {
    navButton.hidden = false;
    navButton.addEventListener('click', () => map.open(navButton));
  }
  if (timelineButton) {
    timelineButton.hidden = false;
    timelineButton.addEventListener('click', () => map.open(timelineButton, { island: 'timeline' }));
  }
  // The map comes first on every load (index.html's inline script sets map-first unless the
  // address names a section): visitors click through to a spot on the page, or close it.
  if (document.documentElement.classList.contains('map-first')) {
    map.open(navButton ?? timelineButton);
  } else {
    document.documentElement.classList.remove('map-first');
  }
}
