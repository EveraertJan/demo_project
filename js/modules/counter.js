/**
 * Simple click counter.
 * Hooks into elements via data-attributes to keep JS decoupled from CSS classes.
 */
export function initCounter() {
  const button = document.querySelector('[data-counter-button]');
  const output = document.querySelector('[data-counter-value]');

  if (!button || !output) return;

  let count = 0;

  button.addEventListener('click', () => {
    count += 1;
    output.textContent = count;
  });
}
