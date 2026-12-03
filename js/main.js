/**
 * Entry point. Loaded as an ES module (deferred by default),
 * so the DOM is ready when this runs.
 */
import { initCounter } from './modules/counter.js';

function setCurrentYear() {
  const yearEl = document.querySelector('[data-year]');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }
}

setCurrentYear();
initCounter();
