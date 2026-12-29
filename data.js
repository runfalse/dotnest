"use strict";

const DEFAULTS = {
  theme: "minimal",
  blur: 0,
  dim: 10,
  seconds: false,
  format24: true,
  showBookmarks: false,
  shortcuts: true,
  bg: "",
  page: 0,
  pages: [],
  trash: [],
  privacy: false,
  scene: "plain",
  speed: 100,
  density: 65,
  clockFace: "light",
  showClock: true,
  showSearch: true,
  compact: false,
  media: "",
  mediaName: "",
  useMedia: true,
  clockScale: 100,
  radius: 14,
  accent: "",
  animateBg: true,
  grid: true,
  gridOpacity: 9,
  columns: 5,
  showDate: true,
  showGreeting: true,
  openInNewTab: false,
  showHost: true,
  userName: "",
  cardOpacity: 100,
  cardBlur: 16,
  history: false,
  favicons: false,
};
const THEMES = ["minimal", "glass", "aurora", "mono", "snow", "midnight", "neon", "ocean", "rose", "forest"];
const SETTINGS = "minimalNewTab",
  NOTES = "minimalNotes",
  RECENT = "minimalRecentSearches";
const isRecord = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function siteURL(raw, allowBare = true) {
  if (typeof raw !== "string") return null;
  let url = raw.trim();
  if (!url || /[\x00-\x1f\\]/.test(url)) return null;
  if (!/^https?:\/\//i.test(url)) {
    if (
      !allowBare ||
      /^[/?#]/.test(url) ||
      (/^[a-z][\w+.-]*:/i.test(url) && !/^[-.\w]+:\d+(?:[/?#]|$)/.test(url))
    )
      return null;
    url = "https://" + url;
  }
  try {
    const parsed = new URL(url);
    if (
      !parsed.hostname ||
      parsed.username ||
      parsed.password ||
      !["https:", "http:"].includes(parsed.protocol)
    )
      return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function board(name = "Быстрый доступ", links = []) {
  return { id: crypto.randomUUID(), name, links };
}
function pageGroup(name = "Главная", boards = [board()]) {
  return { id: crypto.randomUUID(), name, boards, board: 0 };
}
function currentPage(data) {
  return data.pages[data.page];
}
function currentBoard(data) {
  const pg = currentPage(data);
  return pg.boards[pg.board];
}
function bindLinks(data) {
  return Object.defineProperty(data, "links", {
    get() {
      return currentBoard(this).links;
    },
    set(value) {
      currentBoard(this).links = value;
    },
    configurable: true,
  });
}
function fresh() {
  return bindLinks({ ...structuredClone(DEFAULTS), pages: [pageGroup()] });
}
const SCENES = { lake: "Лунное озеро", silk: "Сияние", space: "Космос", plain: "Минимализм" };
const CLOCKS = { light: "Тонкие", bold: "Жирные", serif: "С засечками", mono: "Цифровые" };
const RETENTION = 30 * 24 * 60 * 60 * 1000;
const validId = (v) => typeof v === "string" && /^[a-f0-9-]{36}$/i.test(v);
function decodeSettings(source, strict = false) {
  if (!isRecord(source) || (!Array.isArray(source.pages) && !Array.isArray(source.links)))
    throw Error("Некорректный формат настроек");
  const next = structuredClone(DEFAULTS);
  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (typeof value === "boolean" && typeof source[key] === "boolean") next[key] = source[key];
  }
  for (const [key, min, max] of [
    ["blur", 0, 30],
    ["speed", 25, 200],
    ["density", 0, 100],
    ["dim", 0, 75],
    ["gridOpacity", 0, 30],
    ["columns", 4, 6],
    ["clockScale", 75, 125],
    ["radius", 6, 24],
    ["cardOpacity", 20, 100],
    ["cardBlur", 0, 24],
  ]) {
    if (Number.isFinite(source[key])) next[key] = Math.max(min, Math.min(max, Math.round(source[key])));
  }
  if (THEMES.includes(source.theme)) next.theme = source.theme;
  if (typeof source.userName === "string") next.userName = source.userName.slice(0, 20);
  if (typeof source.accent === "string" && /^#(?:[0-9a-f]{3}){1,2}$/i.test(source.accent))
    next.accent = source.accent;
  if (
    typeof source.bg === "string" &&
    /^data:image\/(?:jpeg|png|webp|avif);base64,[a-z0-9+/]+=*$/i.test(source.bg)
  )
    next.bg = source.bg;
  else if (strict && source.bg) throw Error("Неподдерживаемый фон");

  if (Object.hasOwn(SCENES, source.scene)) next.scene = source.scene;
  if (Object.hasOwn(CLOCKS, source.clockFace)) next.clockFace = source.clockFace;
  if (!strict && validId(source.media)) {
    next.media = source.media;
    next.mediaName = typeof source.mediaName === "string" ? source.mediaName.slice(0, 120) : "Файл";
  }
  const ids = new Set();
  function identifier(id) {
    if (!validId(id) || ids.has(id)) id = crypto.randomUUID();
    ids.add(id);
    return id;
  }
  const label = (value, fallback) =>
    typeof value === "string" && value.trim() ? value.trim().slice(0, 40) : fallback;
  function link(item) {
    const url = siteURL(item?.url);
    if (!url) {
      if (strict) throw Error("Проверьте адреса сайтов в файле");
      return null;
    }
    return { name: label(item.name, new URL(url).hostname).slice(0, 32), url };
  }
  const index = (i, list) => (Number.isInteger(i) && i >= 0 && i < list.length ? i : 0);
  function parseBoard(b) {
    if (!Array.isArray(b?.links)) throw Error("Некорректная доска");
    return { id: identifier(b.id), name: label(b.name, "Ссылки"), links: b.links.map(link).filter(Boolean) };
  }
  function parsePage(p) {
    if (!Array.isArray(p?.boards) || !p.boards.length) throw Error("Некорректная страница");
    return {
      id: identifier(p.id),
      name: label(p.name, "Страница"),
      boards: p.boards.map(parseBoard),
      board: index(p.board, p.boards),
    };
  }
  if (Array.isArray(source.pages)) {
    if (!source.pages.length) throw Error("Нет страниц");
    next.pages = source.pages.map(parsePage);
    next.page = index(source.page, next.pages);
  } else
    next.pages = [pageGroup("Главная", [board("Быстрый доступ", source.links.map(link).filter(Boolean))])];
  if (Array.isArray(source.trash))
    for (const t of source.trash) {
      if (
        !t ||
        !Number.isFinite(t.time) ||
        t.time < Date.now() - RETENTION ||
        !["page", "board", "link"].includes(t.type)
      )
        continue;
      const value =
        t.type === "page" ? parsePage(t.value) : t.type === "board" ? parseBoard(t.value) : link(t.value);
      if (value)
        next.trash.push({
          type: t.type,
          value,
          id: identifier(t.id),
          parent: validId(t.parent) ? t.parent : "",
          position: Number.isInteger(t.position) && t.position >= 0 ? t.position : 0,
          time: Math.min(t.time, Date.now()),
        });
    }
  return bindLinks(next);
}
function recentList(list) {
  return Array.isArray(list) ? list.filter((x) => typeof x === "string" && x.trim()).slice(0, 6) : [];
}
function load() {
  try {
    const raw = localStorage.getItem(SETTINGS);
    return raw ? decodeSettings(JSON.parse(raw)) : fresh();
  } catch {
    return fresh();
  }
}
function getRecent() {
  try {
    return recentList(JSON.parse(localStorage.getItem(RECENT)));
  } catch {
    return [];
  }
}
function writeLocal(entries) {
  const before = [];
  try {
    for (const [key, value] of Object.entries(entries)) {
      const old = localStorage.getItem(key);
      localStorage.setItem(key, value);
      before.push([key, old]);
    }
    return true;
  } catch {
    for (const [key, value] of before.reverse()) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
    toast("Не удалось сохранить данные. Проверьте свободное место в браузере.", { duration: 5000 });
    return false;
  }
}
