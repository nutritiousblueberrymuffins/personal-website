// "To-do list": a thin tab hanging from the header, on the left under the name. Pull it down (or
// click it) and a drawer opens with my goals as a checklist: how many are done so far, then each
// goal with a ring that's filled and ticked once it's done, and its date on the right.
//
// It's read-only. The goals are plain HTML in <template id="todo-list"> in index.html, so they're
// edited there; pages without it get no tab. The tab and drawer behaviour come from
// header-drawer.js; the look lives in site.css ("To-do list").
import { createHeaderDrawer } from './header-drawer.js';

const CHECK = '<svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.5 6.25 5 8.5l4.5-5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const template = document.getElementById('todo-list');
const goals = [...(template?.content.querySelectorAll('li') ?? [])]
  .filter((item) => item.textContent.trim())
  .map((item) => ({ item, done: item.hasAttribute('data-done'), when: item.dataset.when?.trim() ?? '' }));

const drawer = goals.length
  ? createHeaderDrawer({ id: 'todo', tab: 'To-do list', heading: 'To-do list  ·  my goals', place: 'left' })
  : null;

if (drawer) {
  drawer.body.replaceChildren(progress(goals), list(goals));
}

// "5 of 7 done", and a navy bar for that share.
function progress(all) {
  const done = all.filter((goal) => goal.done).length;
  const wrap = document.createElement('div');
  wrap.className = 'todo-progress';
  wrap.innerHTML = `<p><strong>${done} of ${all.length}</strong> done</p>`
    + `<span class="todo-progress__bar" aria-hidden="true"><span style="width: ${Math.round((done / all.length) * 100)}%"></span></span>`;
  return wrap;
}

function list(all) {
  const ul = document.createElement('ul');
  ul.className = 'todo-list';
  for (const { item, done, when } of all) {
    const row = document.createElement('li');
    row.className = done ? 'todo-item is-done' : 'todo-item';

    const ring = document.createElement('span');
    ring.className = 'todo-item__check';
    ring.setAttribute('aria-hidden', 'true');
    ring.innerHTML = done ? CHECK : '';

    // The ring is only drawn, so screen readers hear the state in words first.
    const state = document.createElement('span');
    state.className = 'visually-hidden';
    state.textContent = done ? 'Done: ' : 'To do: ';
    const text = document.createElement('span');
    text.className = 'todo-item__text';
    // The goal's own words, markup and all (a <cite>, say).
    text.append(state, ...document.importNode(item, true).childNodes);

    row.append(ring, text);
    if (when) {
      const date = document.createElement('span');
      date.className = 'todo-item__when';
      date.textContent = when;
      row.append(date);
    }
    ul.append(row);
  }
  return ul;
}
