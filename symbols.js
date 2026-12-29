"use strict";
const symbols = {
  find: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6",
  focus: "M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  widgets: "M3 3h7v10H3zM14 3h7v6h-7zM14 13h7v8h-7zM3 17h7v4H3z",
  move: "M12 2v20M2 12h20M9 5l3-3 3 3M5 9l-3 3 3 3m14-6 3 3-3 3M9 19l3 3 3-3",
  external: "M14 3h7v7M21 3 10 14M10 5H4v15h15v-6",
  copy: "M8 8h13v13H8zM15 5V3H3v12h2",
  pin: "M8 4h8m-7 0-1 8-3 3h14l-3-3-1-8M12 15v6",
  more: "M5 12h.2M12 12h.2M19 12h.2",
  close: "M6 6l12 12M6 18 18 6",
  timer: "M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 10v4l3 1M9 2h6",
  tasks: "M3 6l2 2 4-5M3 16l2 2 4-5M13 6h8m-8 10h8",
  calendar: "M3 5h18v16H3zM3 10h18M8 3v4m8-4v4",
  zones: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
  event: "M5 3h14M5 21h14M7 3v5l10 8v5M17 3v5L7 16v5",
  weather: "M5 18a4 4 0 0 1 0-8 7 7 0 0 1 13 0 4 4 0 0 1 0 8z",
  add: "M12 5v14M5 12h14",
  menu: "M4 6h16M4 12h16M4 18h16",
  down: "m6 9 6 6 6-6",
  right: "m9 6 6 6-6 6",
  edit: "m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4",
  notes: "M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M9 15l4-1 9-9-3-3-9 9z",
  page: "M5 3h10l4 4v14H5zM14 3v5h5M9 13h6m-6 4h4",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  bookmark: "M6 3h12v18l-6-4-6 4z",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  upload: "M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5",
  archive: "M3 4h18v4H3zM5 8v12h14V8m-9 4h4",
  hide: "M3 3l18 18M9 5.5a11 11 0 0 1 13 6.5 17 17 0 0 1-3 4M6 7a15 15 0 0 0-4 5q5 9 14 6M10 10a3 3 0 0 0 4 4",
  eye: "M2 12Q12 -2 22 12 12 26 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  palette: "M12 3a9 9 0 0 0 0 18c4 0-1-6 4-6h2c5 0 4-12-6-12ZM7 11h.5M10 7.5h.5M15 8h.5M17 11h.5",
  gear: "M10 2h4l.7 2.5 2 .9 2.4-1.1 2.3 3.6-2 2.1.2 2.6 2 1.8-2.2 4-2.8-.6-2 1.2-.6 3h-4l-.7-3-2-1.2-2.7.6-2.2-4 2-1.8.2-2.6-2-2.1 2.3-3.6 2.4 1.1 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7",
  undo: "M4 10V4m0 6h6M4 10c3-8 16-7 16 2a8 8 0 0 1-14 5",
  keys: "M2 5h20v14H2zM6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15h8",
  landscape: "M2 4h20v16H2ZM2 17l6-6 4 4 3-3 7 7M15 8h.1",
  pause: "M8 5v14M16 5v14",
  play: "M7 4v16l12-8z",
  check: "m5 12 4 4L20 5",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  shuffle: "M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3",
};
function icon(key) {
  return `<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="${symbols[key]}"/></svg>`;
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
