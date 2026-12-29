"use strict";

const DEFAULTS = {
  theme: "minimal",
  blur: 8,
  dim: 30,
  seconds: false,
  format24: true,
  showBookmarks: false,
  shortcuts: true,
  bg: "",
  links: [],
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

function decodeSettings(source, strict = false) {
  if (!isRecord(source) || !Array.isArray(source.links)) throw Error("Некорректный формат настроек");
  const next = structuredClone(DEFAULTS);
  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (typeof value === "boolean" && typeof source[key] === "boolean") next[key] = source[key];
  }
  for (const [key, min, max] of [
    ["blur", 0, 30],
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
  for (const item of source.links) {
    const url = siteURL(item?.url);
    if (!url) {
      if (strict) throw Error("Проверьте адреса сайтов в файле");
      continue;
    }
    const name = typeof item.name === "string" ? item.name.trim().slice(0, 32) : "";
    next.links.push({ name: name || new URL(url).hostname.slice(0, 32), url });
  }
  return next;
}
function recentList(list) {
  return Array.isArray(list) ? list.filter((x) => typeof x === "string" && x.trim()).slice(0, 6) : [];
}
function load() {
  try {
    const raw = localStorage.getItem(SETTINGS);
    return raw ? decodeSettings(JSON.parse(raw)) : structuredClone(DEFAULTS);
  } catch {
    return structuredClone(DEFAULTS);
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
