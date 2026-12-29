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
  siteIcons: true,
  parallax: false,
  frosted: false,
  dayGreeting: false,
  cards: "rows",
  typeface: "system",
  idle: 0,
  layout: {},
  presets: [],
  widgets: [],
  tasks: [],
  memos: [],
  zones: ["Europe/London", "Asia/Tokyo"],
  timer: { duration: 25, left: 1500, end: 0 },
  event: { name: "", date: "" },
  city: null,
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
const SCENES = {
  lake: "Лунное озеро",
  silk: "Сияние",
  space: "Космос",
  plain: "Минимализм",
  rain: "Дождь",
  snowfall: "Снег",
  fog: "Туман",
  waves: "Чёрные волны",
};
const CLOCKS = { light: "Тонкие", bold: "Жирные", serif: "С засечками", mono: "Цифровые" };
const RETENTION = 30 * 24 * 60 * 60 * 1000;
function validIconPath(path) {
  return (
    typeof path === "string" &&
    path.length <= 250 &&
    /^\/(?!\/)[a-z\d_./@-]+\.(?:png|svg|ico|webp|jpe?g|gif|avif)$/i.test(path)
  );
}
const validId = (v) => typeof v === "string" && /^[a-f0-9-]{36}$/i.test(v);

const widgetNames = {
  tasks: "Задачи",
  timer: "Помодоро",
  calendar: "Календарь",
  notes: "Заметки",
  event: "До события",
  zones: "Мировые часы",
  weather: "Погода",
};
const styles = [
  "theme",
  "blur",
  "dim",
  "scene",
  "speed",
  "density",
  "clockFace",
  "showClock",
  "showSearch",
  "compact",
  "clockScale",
  "radius",
  "accent",
  "animateBg",
  "grid",
  "gridOpacity",
  "columns",
  "showDate",
  "showGreeting",
  "showHost",
  "cardOpacity",
  "cardBlur",
  "parallax",
  "frosted",
  "cards",
  "typeface",
  "layout",
  "dayGreeting",
  "seconds",
  "format24",
];
const styleOnly = (s) => Object.fromEntries(styles.map((key) => [key, s[key]]));
function decodeStyle(style) {
  const clean = styleOnly(isRecord(style) ? style : {});
  return styleOnly(decodeSettings({ ...clean, links: [] }));
}
function validZone(zone) {
  if (typeof zone !== "string" || zone.length > 60) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
function normalizeExtras(next, s, strict) {
  const text = (x, max) => (typeof x === "string" ? x.slice(0, max) : "");
  const list = (x) => (Array.isArray(x) ? x : []);
  if (["rows", "squares", "circles", "icons"].includes(s.cards)) next.cards = s.cards;
  if (["system", "rounded", "serif", "mono"].includes(s.typeface)) next.typeface = s.typeface;
  if ([0, 1, 3, 5, 10, 15].includes(s.idle)) next.idle = s.idle;
  for (const id of ["timeBlock", "searchBlock", "shortcuts", ...Object.keys(widgetNames)]) {
    const pos = s.layout?.[id];
    if (Array.isArray(pos) && pos.length === 2 && pos.every((v) => Number.isFinite(v) && v >= 0 && v <= 1))
      next.layout[id] = pos;
  }
  next.presets = list(s.presets)
    .filter((p) => isRecord(p) && typeof p.name === "string" && isRecord(p.style))
    .map((p) => ({ name: text(p.name, 40), style: decodeStyle(p.style) }));
  next.widgets = [
    ...new Set(list(s.widgets).filter((w) => typeof w === "string" && Object.hasOwn(widgetNames, w))),
  ];
  next.tasks = list(s.tasks)
    .filter((t) => typeof t?.name === "string")
    .map((t) => ({ name: text(t.name, 180), done: t.done === true }));
  next.memos = list(s.memos).filter((n) => typeof n === "string");
  if (Array.isArray(s.zones)) next.zones = [...new Set(s.zones.slice(0, 8).filter(validZone))];
  const timer = s.timer;
  if (Number.isInteger(timer?.duration) && timer.duration > 0 && timer.duration <= 120) {
    const total = timer.duration * 60;
    next.timer = {
      duration: timer.duration,
      left: Number.isFinite(timer.left) ? Math.min(total, Math.max(0, timer.left)) : total,
      end:
        !strict && Number.isFinite(timer.end) && timer.end > 0
          ? Math.min(timer.end, Date.now() + total * 1000)
          : 0,
    };
  }
  if (
    typeof s.event?.date === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s.event.date) &&
    Number.isFinite(Date.parse(s.event.date))
  )
    next.event = { name: text(s.event.name, 60), date: s.event.date };
  if (
    !strict &&
    typeof s.city?.name === "string" &&
    Number.isFinite(s.city.lat) &&
    Number.isFinite(s.city.lon) &&
    Math.abs(s.city.lat) <= 90 &&
    Math.abs(s.city.lon) <= 180
  )
    next.city = { name: text(s.city.name, 80), lat: s.city.lat, lon: s.city.lon };
}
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
    const x = { name: label(item.name, new URL(url).hostname).slice(0, 32), url };
    if (item?.pinned === true) x.pinned = true;
    if (
      typeof item?.icon === "string" &&
      item.icon.length < 85000 &&
      /^data:image\/(png|webp);base64,[a-z0-9+/]+=*$/i.test(item.icon)
    )
      x.icon = item.icon;
    if (!strict && validIconPath(item?.iconPath)) x.iconPath = item.iconPath;
    return x;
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
      ...(typeof p.scene === "string" && Object.hasOwn(SCENES, p.scene) ? { scene: p.scene } : {}),
      ...(!strict && validId(p.media)
        ? { media: p.media, mediaName: label(p.mediaName, "Файл"), useMedia: p.useMedia !== false }
        : {}),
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
  normalizeExtras(next, source, strict);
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
