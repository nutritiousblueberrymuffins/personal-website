// Timeline map: the timeline as a full-screen, hand-drawn map, in the spirit of Excalidraw. "Open
// as a map" (the button next to the timeline's arrows) takes over the screen with every entry as a
// sketchy card along a wobbly thread, oldest on the left, on the site's own dotted paper. The look
// lives in site.css ("Timeline map").
//
// Moving about: drag the paper (mouse, touch or pen) to pan; the wheel pans too, and Ctrl + wheel
// (or a trackpad pinch) zooms toward the pointer; two fingers pinch on a phone. The arrow keys pan,
// + and - zoom, 0 fits everything back on screen.
//
// Playing with it: with the Move tool, drag any card somewhere else and the thread follows. The
// Pen draws freehand in three colours; the Eraser rubs strokes out. "Reset map" puts the cards
// back and clears the drawing. Nothing is saved: a refresh starts over, by design.
//
// It's a modal dialog: the rest of the page is inert while it's open, and Escape or × closes it,
// returning focus to the button. The timeline section itself stays the accessible version.
import rough from 'roughjs';
import '@fontsource/patrick-hand';
import { entries, withToday, cardDate, LABELS, START_ID, NOW_ID, isUpcoming } from './timeline.js';

const CARD = { w: 200, h: 96, gap: 70, swing: 56, rowGap: 190 };
// Cards per row of the snake: fewer on a phone, so the map is tall rather than wide.
const perRow = () => (window.innerWidth < 700 ? 3 : 6);
const ZOOM = { min: 0.2, max: 4, fit: 0.45 };
const PAN_STEP = 80;
const COLOURS = [
  ['navy', '#273b70'],
  ['red', '#c62828'],
  ['green', '#2e7d32'],
];
const PEN_WIDTH = 3;
const INK = { stroke: '#222b36', paper: '#ffffff', faint: '#fafbfd', navy: '#273b70', muted: '#687482' };

const openButton = document.getElementById('timeline-map-open');

const ICONS = {
  move: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 2v16M2 10h16M10 2 7.5 4.5M10 2l2.5 2.5M10 18l-2.5-2.5M10 18l2.5-2.5M2 10l2.5-2.5M2 10l2.5 2.5M18 10l-2.5-2.5M18 10l-2.5 2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pen: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m3 17 .9-3.6L13.5 3.8a1.6 1.6 0 0 1 2.3 0l.4.4a1.6 1.6 0 0 1 0 2.3L6.6 16.1 3 17ZM12 5.3l2.7 2.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  erase: '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m8.5 16 8-8a1.5 1.5 0 0 0 0-2.1l-2.4-2.4a1.5 1.5 0 0 0-2.1 0l-8.5 8.5a1.5 1.5 0 0 0 0 2.1L5.4 16H17M6 9l5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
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

function createMap() {
  const root = element('div', 'timeline-map timeline-map--move');
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Timeline map');
  root.innerHTML = `
    <div class="timeline-map__viewport">
      <div class="timeline-map__world">
        <svg class="map-thread" aria-hidden="true"></svg>
        <div class="map-cards"></div>
        <svg class="map-ink" aria-hidden="true"></svg>
      </div>
    </div>
    <div class="timeline-map__head">
      <p class="timeline-map__title">Timeline map</p>
      <p class="timeline-map__hint">Drag the paper to look around, drag a card to move it, or draw on it. Refresh to start over.</p>
    </div>
    <button class="timeline-map__close" type="button" aria-label="Close the map">${ICONS.close}</button>
    <div class="timeline-map__tools">
      <div class="timeline-map__group" role="group" aria-label="Tool">
        <button class="map-tool" type="button" data-tool="move" aria-pressed="true" aria-label="Move (V)" title="Move (V)">${ICONS.move}</button>
        <button class="map-tool" type="button" data-tool="pen" aria-pressed="false" aria-label="Pen (P)" title="Pen (P)">${ICONS.pen}</button>
        <button class="map-tool" type="button" data-tool="erase" aria-pressed="false" aria-label="Eraser (E)" title="Eraser (E)">${ICONS.erase}</button>
      </div>
      <div class="timeline-map__group timeline-map__colours" role="group" aria-label="Pen colour">
        ${COLOURS.map(([name, hex], i) => `<button class="map-colour" type="button" data-colour="${hex}" style="--ink: ${hex}" aria-pressed="${i === 0}" aria-label="${name[0].toUpperCase() + name.slice(1)} pen"></button>`).join('')}
      </div>
      <div class="timeline-map__group" role="group" aria-label="Zoom">
        <button class="map-tool" type="button" data-zoom="out" aria-label="Zoom out (-)" title="Zoom out (-)">${ICONS.minus}</button>
        <output class="timeline-map__zoom" aria-live="off">100%</output>
        <button class="map-tool" type="button" data-zoom="in" aria-label="Zoom in (+)" title="Zoom in (+)">${ICONS.plus}</button>
        <button class="map-tool" type="button" data-zoom="fit" aria-label="Fit everything on screen (0)" title="Fit everything on screen (0)">${ICONS.fit}</button>
      </div>
      <button class="map-tool map-tool--reset" type="button" data-reset>${ICONS.reset}<span>Reset map</span></button>
    </div>`;
  document.body.append(root);

  const viewport = root.querySelector('.timeline-map__viewport');
  const world = root.querySelector('.timeline-map__world');
  const threadLayer = root.querySelector('.map-thread');
  const cardLayer = root.querySelector('.map-cards');
  const inkLayer = root.querySelector('.map-ink');
  const zoomLabel = root.querySelector('.timeline-map__zoom');
  const closeButton = root.querySelector('.timeline-map__close');
  const head = root.querySelector('.timeline-map__head');
  const tools = root.querySelector('.timeline-map__tools');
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

  // Everything on screen at once, a little smaller than the window. On a small screen that would
  // be too small to read, so it stops at ZOOM.fit and shows the start of the thread instead.
  function fit() {
    const box = bounds();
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
      const first = cards[0];
      view.x = pad.x + Math.max(0, (room.w - CARD.w * view.s) / 2) - first.x * view.s;
      view.y = pad.top + 40 * view.s - (first.y - 24) * view.s;
    }
    scheduleRender();
  }

  // ---------- The cards ----------

  const stops = withToday(entries);
  const cards = stops.map((entry, i) => ({ entry, i, x: 0, y: 0, node: null }));
  const byNode = new WeakMap();

  // Where each card starts: a snake of rows, left to right then back again, each card swinging a
  // little above or below its row so the thread zigzags between them.
  function homePosition(i) {
    const cols = perRow();
    const row = Math.floor(i / cols);
    const col = i % cols;
    const across = row % 2 ? cols - 1 - col : col;
    return {
      x: across * (CARD.w + CARD.gap),
      y: row * (CARD.h + CARD.rowGap) + (i % 2 ? CARD.swing : -CARD.swing) + Math.round(Math.sin(i * 1.3) * 14),
    };
  }

  function buildCard(card) {
    const { entry, i } = card;
    const node = element('div', 'map-card');
    node.dataset.index = String(i);
    const today = entry.id === NOW_ID;
    const upcoming = isUpcoming(entry);
    if (today) node.classList.add('map-card--today');
    if (upcoming) node.classList.add('map-card--upcoming');
    if (entry.id === START_ID) node.classList.add('map-card--start');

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
      strokeWidth: entry.id === START_ID ? 2.2 : 1.5,
      strokeLineDash: upcoming ? [7, 5] : undefined,
      fill: today ? INK.navy : upcoming ? INK.faint : INK.paper,
      fillStyle: 'solid',
    }));
    node.append(paper);

    if (entry.id === START_ID) node.append(element('span', 'map-card__badge', '✦ Where it began'));
    if (today) node.append(element('span', 'map-card__badge map-card__badge--now', '● You are here'));
    if (upcoming) node.append(element('span', 'map-card__badge', 'Upcoming'));
    node.append(
      element('span', 'map-card__date', cardDate(entry)),
      element('span', 'map-card__title', entry.title),
      element('span', 'map-card__type', LABELS[entry.type] ?? entry.type),
    );
    card.node = node;
    byNode.set(node, card);
    cardLayer.append(node);
  }

  function place(card) {
    card.node.style.transform = `translate(${card.x}px, ${card.y}px)`;
  }

  function bounds() {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const card of cards) {
      x1 = Math.min(x1, card.x);
      y1 = Math.min(y1, card.y - 24);
      x2 = Math.max(x2, card.x + CARD.w);
      y2 = Math.max(y2, card.y + CARD.h);
    }
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }

  // The thread: a sketchy line from each card's middle to the next, dashed into an upcoming one.
  // Redrawn whenever a card moves, with fixed seeds so the wobble stays put.
  let threadFrame = 0;
  function drawThread() {
    threadFrame = 0;
    threadLayer.replaceChildren();
    for (let i = 0; i < cards.length - 1; i++) {
      const a = cards[i];
      const b = cards[i + 1];
      threadLayer.append(threadPen.line(
        a.x + CARD.w / 2, a.y + CARD.h / 2, b.x + CARD.w / 2, b.y + CARD.h / 2,
        {
          seed: 7 + i,
          roughness: 1.6,
          bowing: 1.4,
          stroke: INK.navy,
          strokeWidth: 2,
          strokeLineDash: isUpcoming(b.entry) ? [9, 7] : undefined,
        },
      ));
    }
  }
  function scheduleThread() {
    threadFrame ||= requestAnimationFrame(drawThread);
  }

  // Until a card has been moved, the snake is laid out again each time the map opens, so it suits
  // the window's width now (a phone turned sideways, say).
  let untouched = true;
  function resetCards() {
    for (const card of cards) {
      Object.assign(card, homePosition(card.i));
      place(card);
    }
    drawThread();
    untouched = true;
  }

  for (const card of cards) buildCard(card);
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
    root.classList.remove('timeline-map--move', 'timeline-map--pen', 'timeline-map--erase');
    root.classList.add(`timeline-map--${next}`);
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
  // A stroke is a path in world units plus an invisible, fatter twin for the eraser to hit.

  function startStroke(point) {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('class', 'map-stroke');
    const hit = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    hit.setAttribute('class', 'map-stroke__hit');
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute('class', 'map-stroke__line');
    line.setAttribute('stroke', colour);
    line.setAttribute('stroke-width', String(PEN_WIDTH));
    group.append(hit, line);
    inkLayer.append(group);
    const stroke = { group, hit, line, d: `M${point.x.toFixed(1)} ${point.y.toFixed(1)}` };
    // A dot for a tap.
    stroke.d += ` l0.01 0`;
    paint(stroke);
    return stroke;
  }
  function extendStroke(stroke, point) {
    stroke.d += ` L${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    paint(stroke);
  }
  function paint(stroke) {
    stroke.line.setAttribute('d', stroke.d);
    stroke.hit.setAttribute('d', stroke.d);
  }
  function eraseAt(sx, sy) {
    for (const node of document.elementsFromPoint(sx, sy)) {
      if (node.classList?.contains('map-stroke__hit')) {
        node.parentNode.remove();
      }
    }
  }

  // ---------- Pointers: pan, pinch, drag a card, draw, erase ----------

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
    if (tool === 'move' && cardNode) {
      const card = byNode.get(cardNode);
      gesture = { kind: 'card', card, sx, sy, x: card.x, y: card.y };
      cardNode.classList.add('is-dragging');
      // On top of the others while it moves, and after.
      cardLayer.append(cardNode);
      untouched = false;
    } else if (tool === 'pen') {
      gesture = { kind: 'draw', stroke: startStroke(toWorld(sx, sy)) };
    } else if (tool === 'erase') {
      gesture = { kind: 'erase' };
      eraseAt(sx, sy);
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
        gesture.card.x = gesture.x + (event.clientX - gesture.sx) / view.s;
        gesture.card.y = gesture.y + (event.clientY - gesture.sy) / view.s;
        place(gesture.card);
        scheduleThread();
        break;
      case 'draw': {
        // Every position the pointer passed through since the last frame, for a smooth line.
        const samples = event.getCoalescedEvents?.();
        for (const sample of samples?.length ? samples : [event]) {
          extendStroke(gesture.stroke, toWorld(sample.clientX, sample.clientY));
        }
        break;
      }
      case 'erase':
        eraseAt(event.clientX, event.clientY);
        break;
    }
  });

  function finishGesture() {
    if (gesture?.kind === 'card') gesture.card.node.classList.remove('is-dragging');
    if (gesture?.kind === 'pan') viewport.classList.remove('is-panning');
    gesture = null;
  }
  const lift = (event) => {
    pointers.delete(event.pointerId);
    if (gesture?.kind === 'pinch') {
      if (pointers.size < 2) finishGesture();
      return;
    }
    finishGesture();
  };
  viewport.addEventListener('pointerup', lift);
  viewport.addEventListener('pointercancel', lift);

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

  // ---------- Opening and closing ----------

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
  function wake() {
    afterNextFrame(() => {
      if (state !== 'closed') return;
      for (const [node, wasInert] of sleepers) node.inert = wasInert;
      sleepers = [];
      opener?.focus({ preventScroll: true });
    });
  }

  // `by` is where focus goes back to on closing.
  function open(by) {
    if (state === 'open') return;
    state = 'open';
    opener = by ?? document.activeElement;
    root.hidden = false;
    document.documentElement.classList.add('map-open');
    if (untouched) resetCards();
    fit();
    render();
    sleep();
    closeButton.focus({ preventScroll: true });
  }
  function close() {
    if (state !== 'open') return;
    state = 'closed';
    finishGesture();
    pointers.clear();
    root.hidden = true;
    document.documentElement.classList.remove('map-open');
    wake();
  }

  closeButton.addEventListener('click', close);
  document.addEventListener('keydown', (event) => {
    if (state !== 'open') return;
    const keys = {
      Escape: close,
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
      e: () => setTool('erase'),
    };
    const action = keys[event.key] ?? keys[event.key.toLowerCase()];
    if (action && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      action();
    }
  });
  // The window changing size while it's open: keep what's on screen centred.
  window.addEventListener('resize', () => {
    if (state === 'open') scheduleRender();
  });

  return { open, close };
}

if (openButton && entries.length) {
  const map = createMap();
  openButton.hidden = false;
  openButton.addEventListener('click', () => map.open(openButton));
}
