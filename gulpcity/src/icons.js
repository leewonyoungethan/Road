// Hand-drawn 32x32 glyphs. White shapes, tinted by CSS background.
const P = {
  claw: '<path d="M7 27C6 17 8 9 12 4c1 8 0 16-5 23zM14 28c0-10 2-18 6-24 1 9-1 17-6 24zM21 28c0-8 2-14 6-19 1 8-1 14-6 19z"/>',
  spikes: '<path d="M4 27 8 9l5 12 3-17 4 17 5-11 3 17z"/>', bolt: '<path d="M18 2 6 18h8l-3 12 15-18h-9z"/>',
  magma: '<path d="M8 25c-3-6 1-9 3-13 1 3 2 4 4 5 0-5 1-9 5-13-1 6 6 9 6 16 0 6-4 9-9 9-4 0-7-1-9-4z"/><path d="M13 26c0-4 3-4 4-8 3 3 4 5 3 8-1 3-6 3-7 0z" fill="#0006"/>',
  egg: '<path d="M16 3c6 0 10 9 10 16 0 6-4 10-10 10S6 25 6 19C6 12 10 3 16 3z"/><path d="m7 17 4-3 3 4 4-4 3 4 4-3" fill="none" stroke="#0007" stroke-width="2.4"/>',
  rock: '<path d="M8 10 17 5l9 6 2 9-7 7H9l-5-8z"/><path d="m17 5-2 9 11-3M15 14 9 27M15 14l6 13" fill="none" stroke="#0005" stroke-width="2"/>',
  eye: '<path d="M2 16C8 6 24 6 30 16 24 26 8 26 2 16z"/><circle cx="16" cy="16" r="6" fill="#0009"/><circle cx="18" cy="14" r="2"/>',
  roar: '<path d="M4 12h5l7-7v22l-7-7H4z"/><path d="M20 10c3 3 3 9 0 12M24 6c6 5 6 15 0 20" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
  acid: '<path d="M16 3c5 7 9 11 9 17a9 9 0 0 1-18 0c0-6 4-10 9-17z"/><circle cx="13" cy="20" r="2.4" fill="#0005"/><circle cx="19" cy="23" r="1.8" fill="#0005"/><circle cx="18" cy="16" r="1.5" fill="#0005"/>',
  tail: '<path d="M3 28h26L24 17l-3 5-4-15-5 14-3-6z"/>', frost: '<path d="M16 3v26M5 9l22 14M27 9 5 23M12 5l4 4 4-4M12 27l4-4 4 4M5 14l5-1-1-5M27 18l-5 1 1 5M27 14l-5-1 1-5M5 18l5 1-1 5" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>',
  star: '<path d="m19 4 2.800 6.500 7 .7-5.300 4.700 1.600 7L19 19.300 12.900 23l1.600-7.100L9.200 11.200l7-.7z"/><path d="m11 20-8 8M8 15l-5 5M16 24l-5 5" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/>',
  grab: '<path d="M7 15 4 11c-1-2 2-4 3-2l3 4V6c0-3 4-3 4 0V4c0-3 4-3 4 0v2c0-3 4-3 4 0v3c0-3 4-3 4 0v10c0 7-4 11-10 11-5 0-7-3-9-8z"/><path d="M14 7v7M18 7v7M22 9v5" stroke="#0005" stroke-width="2"/>',
  pig: '<path d="M6 9 5 4l6 3h8c5 0 8 4 8 8 0 3-1 5-3 7v6h-5v-4h-6v4H8v-6l-5-3v-6z"/><circle cx="10" cy="13" r="1.800" fill="#0009"/><path d="M15 10h6" stroke="#0009" stroke-width="2"/>',
  fist: '<path d="M7 13c0-2 3-3 4-1V8c0-3 4-3 4 0 0-3 5-3 5 0 1-2 5-2 5 1v10c0 6-4 9-9 9s-9-4-9-9z"/><path d="M11 12v5M15 9v7M20 9v7" stroke="#0005" stroke-width="2"/>',
  clock: '<circle cx="16" cy="17" r="12"/><path d="M16 10v7l5 3" fill="none" stroke="#0009" stroke-width="3" stroke-linecap="round"/><path d="M12 2h8v3h-8z"/>',
  flame: '<path d="M16 2c1 7 9 9 9 18 0 6-4 10-9 10s-9-4-9-10c0-4 2-6 4-9 1 2 1 3 3 4 1-5-1-8 2-13z"/>', leg: '<path d="M10 3h10l-1 12c0 3 8 5 9 9 0 3-1 4-4 4H10c-2 0-3-2-2-5 2-7 3-12 2-20z"/>',
  heart: '<path d="M16 28C-4 15 6 1 16 9c10-8 20 6 0 19z"/>', shield: '<path d="M16 3 27 7c0 11-3 18-11 22C8 25 5 18 5 7z"/><path d="M16 3v26C8 25 5 18 5 7z" fill="#0003"/>',
  target: '<path d="M16 1v8M16 23v8M1 16h8M23 16h8" stroke="#fff" stroke-width="3"/><circle cx="16" cy="16" r="9" fill="none" stroke="#fff" stroke-width="3"/><circle cx="16" cy="16" r="3"/>',
  dna: '<path d="M9 2c0 10 14 10 14 18 0 4-2 7-2 10M23 2c0 10-14 10-14 18 0 4 2 7 2 10M11 6h10M11 26h10M13 11h6M12 21h8" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round"/>',
  fork: '<path d="M7 3v8c0 3 2 4 3 4v14h3V15c1 0 3-1 3-4V3h-2v8h-2V3h-1v8H9V3zM20 29V3c6 1 6 12 3 15v11z"/>', slam: '<path d="M12 2h8v11h6L16 24 6 13h6z"/><path d="M3 27h26" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  plus: '<path d="M12 4h8v8h8v8h-8v8h-8v-8H4v-8h8z"/>', minus: '<path d="M4 12h24v8H4z"/>', clover: '<circle cx="11" cy="10" r="6"/><circle cx="21" cy="10" r="6"/><circle cx="11" cy="19" r="6"/><circle cx="21" cy="19" r="6"/><path d="M16 15c0 7 1 11 4 15" stroke="#fff" stroke-width="3" fill="none"/>',
  dash: '<path d="M13 6l10 10-10 10v-6H3v-8h10z"/><path d="M22 6l8 10-8 10" fill="none" stroke="#fff" stroke-width="3"/>', dice: '<path d="M6 4h20l2 2v20l-2 2H6l-2-2V6z"/><g fill="#0008"><circle cx="10" cy="10" r="2.400"/><circle cx="22" cy="10" r="2.400"/><circle cx="16" cy="16" r="2.400"/><circle cx="10" cy="22" r="2.400"/><circle cx="22" cy="22" r="2.400"/></g>',
  lock: '<path d="M9 14v-4a7 7 0 0 1 14 0v4h3v15H6V14zm4 0h6v-4a3 3 0 0 0-6 0z"/>', trophy: '<path d="M9 3h14v3h5c0 6-2 9-6 10-1 2-3 3-4 3v5h5v4H9v-4h5v-5c-1 0-3-1-4-3C6 15 4 12 4 6h5z"/>', meal: '<path d="M10 4c6-4 14 2 13 10-1 4-5 7-10 6l-4 4c1 4-5 6-6 2-3-1-1-6 2-6l4-4C6 11 7 6 10 4z"/>',
  skull: '<path d="M16 3c8 0 12 5 12 11 0 4-2 6-4 8v6H8v-6c-2-2-4-4-4-8C4 8 8 3 16 3z"/><circle cx="11" cy="15" r="3.500" fill="#000a"/><circle cx="21" cy="15" r="3.500" fill="#000a"/>', gear: '<path d="m13 2-1 4-3 1-4-1-3 5 3 3v4l-3 3 3 5 4-1 3 1 1 4h6l1-4 3-1 4 1 3-5-3-3v-4l3-3-3-5-4 1-3-1-1-4z"/><circle cx="16" cy="16" r="5" fill="#0008"/>',
};
export const icon = (k) => `<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">${P[k] || P.star}</svg>`;
export const chip = (k, c, cls = '') => `<span class="chip ${cls}" style="--c:${c}">${icon(k)}</span>`;
