// The pinned header's height, as --header-h on <html>, for whatever has to sit below it: where
// section links land (scroll-padding-top), how tall the header's drawers may grow, the mind-map
// page's viewer. Measured, since the nav wraps onto two rows on narrow screens. Loaded by main.js
// (every page with it) and by the mind-map page, which has no main.js.
const header = document.querySelector('.site-header');
if (header) {
  const publish = () => document.documentElement.style.setProperty('--header-h', `${header.offsetHeight}px`);
  publish();
  if ('ResizeObserver' in window) {
    new ResizeObserver(publish).observe(header);
  } else {
    window.addEventListener('resize', publish);
  }
}
