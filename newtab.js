"use strict";
let state = load();
const $ = (id) => document.getElementById(id);
function save() {
  state.trash = state.trash.filter((t) => Date.now() - t.time < RETENTION);
  if (writeLocal({ [SETTINGS]: JSON.stringify(state) })) {
    pruneWallpapers();
    return true;
  }
  state = load();
  render();
  return false;
}
function esc(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c],
  );
}
function host(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
function pluralSites(n) {
  const m10 = n % 10,
    m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return n + " сайт";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return n + " сайта";
  return n + " сайтов";
}
function normalizeColor(value, fallback = "#ffffff") {
  const v = String(value || "").trim();
  if (/^#[0-9a-fA-F]{3}$/.test(v))
    return (
      "#" +
      v
        .slice(1)
        .split("")
        .map((c) => c + c)
        .join("")
    );
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
  return fallback;
}

function applyTheme() {
  applyWorkspace();
  document.body.classList.remove(...THEMES);
  if (state.theme !== "minimal") document.body.classList.add(state.theme);
  document.documentElement.style.setProperty("--dim", state.dim / 100);
  document.documentElement.style.setProperty("--clock-scale", state.clockScale / 100);
  document.documentElement.style.setProperty("--card-radius", state.radius + "px");
  document.documentElement.style.setProperty("--link-cols", state.columns);
  document.documentElement.style.setProperty("--surface-mix", state.cardOpacity + "%");
  document.documentElement.style.setProperty("--card-blur", state.cardBlur + "px");
  document.documentElement.style.setProperty("--grid-intensity", state.gridOpacity / 100);
  // Кастомный акцент: класс на body + автоконтрастный текст на акценте
  state.accent = normalizeColor(state.accent, "");
  document.body.classList.toggle("custom-accent", !!state.accent);
  if (state.accent) {
    document.documentElement.style.setProperty("--accent-custom", state.accent);
    const rgb = [1, 3, 5].map((i) => parseInt(state.accent.slice(i, i + 2), 16));
    const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
    document.documentElement.style.setProperty("--accent-custom-text", lum > 0.56 ? "#111111" : "#ffffff");
  }
  // Слайдеры и подписи
  $("clockScaleRange").value = state.clockScale;
  $("clockScaleValue").textContent = state.clockScale + "%";
  $("radiusRange").value = state.radius;
  $("radiusValue").textContent = state.radius + "px";
  $("cardOpacityRange").value = state.cardOpacity;
  $("cardOpacityValue").textContent = state.cardOpacity + "%";
  $("cardBlurRange").value = state.cardBlur;
  $("cardBlurValue").textContent = state.cardBlur + "px";
  const cssAccent = getComputedStyle(document.body).getPropertyValue("--accent").trim();
  $("accentPicker").value = /^#[0-9a-fA-F]{6}$/.test(state.accent) ? state.accent : normalizeColor(cssAccent);
  $("blurRange").value = state.blur;
  $("blurValue").textContent = state.blur + "px";
  $("dimRange").value = state.dim;
  $("dimValue").textContent = state.dim + "%";
  document
    .querySelectorAll("#columnsRow .pill")
    .forEach((b) => b.classList.toggle("active", +b.dataset.columns === state.columns));
  refreshScene();
  $("clock").hidden = !focusing && !state.showClock;
  document.querySelector(".search-wrap").hidden = !state.showSearch;
  document.body.dataset.clock = state.clockFace;
  document.body.classList.toggle("compact", state.compact);
  $("clockFace").value = state.clockFace;
  for (const key of ["showSearch", "showClock", "compact"]) $(key + "Toggle").checked = state[key];
  // Дата и приветствие
  const d = $("date");
  if (d) d.style.display = state.showDate ? "" : "none";
  const g = $("greeting");
  if (g) g.style.display = state.showGreeting ? "" : "none";
  // Анимация фона и матричная сетка
  document.body.classList.toggle("anim-off", !state.animateBg);
  document.body.classList.toggle("grid-off", !state.grid || state.gridOpacity <= 0);
  // Адрес под названием ссылки
  document.body.classList.toggle("hide-host", !state.showHost);
  $("gridIntensityRange").value = state.gridOpacity;
  $("gridIntensityValue").textContent = state.gridOpacity + "%";
  $("userNameInput").value = state.userName || "";
  document
    .querySelectorAll("[data-theme]")
    .forEach((x) => x.classList.toggle("active", x.dataset.theme === state.theme));
}

let renderVersion = 0;
function renderLinks(quiet = false) {
  stopSelecting();
  renderTargets();
  const grid = $("links");
  grid.classList.toggle("no-anim", quiet);
  document.querySelector(".shortcuts").hidden = !state.shortcuts || state.privacy;
  $("bookmarkCount").hidden = !state.shortcuts;
  if ((!state.shortcuts || !state.links.length) && reorderMode) return setReorderMode(false);
  const version = ++renderVersion;
  const items = state.links.map((x, index) => ({ ...x, index }));
  if (!reorderMode) items.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
  const draw = () => {
    if (version !== renderVersion) return;
    const empty = !items.length;
    $("firstLink").hidden = !empty;
    $("empty").hidden = !empty;
    $("addLinkBtn").hidden = empty;
    document.querySelector(".section-head").hidden =
      empty && currentPage(state).boards.length === 1 && currentBoard(state).name === "Быстрый доступ";
    $("boardActions").hidden = $("editLinksBtn").hidden = !state.links.length;
    $("bookmarkCount").textContent = empty ? "" : pluralSites(items.length);
    grid.replaceChildren();
    for (const [i, x] of items.entries()) {
      const custom = x.index !== undefined;
      const card = document.createElement("div");
      card.className = "link";
      card.dataset.index = custom ? x.index : "";
      card.style.animationDelay = Math.min(i, 8) * 0.025 + "s";
      const h = host(x.url);
      const initial = Array.from(x.name || h)[0].toUpperCase();
      card.innerHTML = `${custom ? '<div class="drag-grip" title="Перетащить"><span></span><span></span><span></span></div>' : ""}
        <a class="destination" draggable="false">
        <div class="favicon"><span>${esc(initial)}</span></div>
        <div class="link-info"><div class="link-name">${esc(x.name || h)}</div><div class="link-host">${esc(h)}</div></div></a>
        ${custom ? '<div class="link-actions"><button type="button" class="link-edit" title="Редактировать" aria-label="Редактировать"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16.5-.7 3.7 3.7-.7L18.6 7.2a2.1 2.1 0 0 0 0-3L18 3.6a2.1 2.1 0 0 0-3 0L4 16.5Z"/><path d="m13.8 5.8 4.4 4.4"/></svg></button></div>' : ""}`;

      const a = card.querySelector("a");
      a.href = x.url;
      a.setAttribute("aria-label", x.name || h);
      a.title = x.name + " · " + x.url;
      if (state.openInNewTab) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      const icon = card.querySelector(".favicon");
      icon.style.setProperty(
        "--hue",
        Array.from(h).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 0),
      );
      loadIcon(icon, x);
      if (custom) {
        card.oncontextmenu = (e) => siteMenu(e, x.index);
        if (x.pinned)
          card.insertAdjacentHTML("beforeend", '<span class="pinned" title="Закреплено">★</span>');
      }
      card.querySelector(".link-edit")?.addEventListener("click", () => openLinkModal(x.index));
      grid.append(card);
    }
  };
  if (!state.shortcuts || state.privacy) {
    grid.replaceChildren();
    return;
  }
  if (!state.showBookmarks || reorderMode || !globalThis.chrome?.bookmarks) {
    draw();
    return;
  }
  chrome.bookmarks
    .getTree()
    .then((tree) => {
      const seen = new Set(items.map((x) => x.url));
      const stack = [...tree];
      while (stack.length && items.length < state.links.length + 30) {
        const node = stack.pop();
        if (node.children) for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i]);
        const url = siteURL(node.url, false);
        if (!url || seen.has(url)) continue;
        seen.add(url);
        items.push({ name: node.title || host(url), url });
      }
      draw();
    })
    .catch(() => {
      draw();
      if (version === renderVersion) toast("Не удалось прочитать закладки");
    });
}

const notesPanel = $("notesPanel"),
  notesArea = $("notesArea");
notesArea.value = localStorage.getItem(NOTES) || "";
notesArea.addEventListener("input", () => {
  const ok = saveNote();
  document.querySelector(".notes-subtitle").textContent = ok
    ? "Сохранено на устройстве"
    : "Не сохранено — скопируйте текст";
});
function toggleNotes(on = !notesPanel.classList.contains("open")) {
  if (state.privacy && on) return;
  notesPanel.classList.toggle("open", on);
  notesPanel.inert = !on;
  if (on) {
    closeMenus();
    closeSuggestions();
    toggleSettings(false);
    notesArea.focus();
  } else if (notesPanel.contains(document.activeElement)) $("notesBtn").focus();
}
$("notesBtn").onclick = () => toggleNotes();
$("closeNotes").onclick = () => toggleNotes(false);

/* ===== Режим перемещения: включается кнопкой «Редактировать» ===== */
let reorderMode = false;
function setReorderMode(on) {
  if (on && (!state.shortcuts || !state.links.length)) return;
  reorderMode = on;
  document.body.classList.toggle("reorder-mode", on);
  $("editLinksBtn").textContent = on ? "Готово" : "Редактировать";
  $("bulkEditBtn").hidden = !on;
  renderLinks(true);
  if (on) toast("Перетащите сайты за точки слева");
}

/* ===== Перетаскивание карточек (только в режиме перемещения, за grip-ручку) =====
   Схема «призрак + плейсхолдер»: карточка-призрак следует за курсором,
   пунктирный плейсхолдер резервирует позицию, соседи плавно расступаются (FLIP). */
const linksGrid = $("links");
let suppressNextClick = false;
let gripArmed = false,
  cancelDrag = null;
linksGrid.addEventListener(
  "click",
  (e) => {
    if (suppressNextClick || gripArmed || reorderMode) {
      e.preventDefault();
      e.stopPropagation();
    }
  },
  true,
);

linksGrid.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || !reorderMode || gripArmed) return;
  const grip = e.target.closest(".drag-grip");
  if (!grip) return;
  const card = grip.closest(".link");
  if (!card || card.dataset.index === "") return;
  e.preventDefault();
  gripArmed = true;
  const start = { x: e.clientX, y: e.clientY };
  let started = false,
    ghost = null,
    placeholder = null,
    offX = 0,
    offY = 0;

  const startDrag = () => {
    started = true;
    const r = card.getBoundingClientRect();
    offX = start.x - r.left;
    offY = start.y - r.top;
    ghost = card.cloneNode(true);
    ghost.classList.add("drag-ghost");
    ghost.style.width = r.width + "px";
    ghost.style.height = r.height + "px";
    placeholder = document.createElement("div");
    placeholder.className = "link drag-placeholder";
    placeholder.style.width = r.width + "px";
    placeholder.style.height = r.height + "px";
    card.replaceWith(placeholder);
    document.body.append(ghost);
    moveGhost(e.clientX, e.clientY);
    document.body.classList.add("grid-dragging");
  };
  const moveGhost = (x, y) => {
    ghost.style.transform = `translate(${x - offX}px,${y - offY}px) scale(1.05)`;
  };
  const slotFor = (x, y) => {
    let best = null,
      bestD = Infinity;
    linksGrid.querySelectorAll(".link:not(.drag-placeholder)").forEach((el) => {
      const r = el.getBoundingClientRect();
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bestD) {
        bestD = d;
        best = el;
      }
    });
    return best;
  };
  // FLIP: соседние карточки плавно расступаются вместо мгновенного прыжка
  const flipMove = (fn) => {
    const els = [...linksGrid.querySelectorAll(".link:not(.drag-placeholder)")];
    const first = els.map((el) => el.getBoundingClientRect());
    fn();
    els.forEach((el, i) => {
      const l = el.getBoundingClientRect(),
        dx = first[i].left - l.left,
        dy = first[i].top - l.top;
      if (!dx && !dy) return;
      el.style.transition = "none";
      el.style.transform = `translate(${dx}px,${dy}px)`;
      el.getBoundingClientRect();
      el.style.transition = "transform .2s cubic-bezier(.2,.8,.2,1)";
      el.style.transform = "";
      el.addEventListener(
        "transitionend",
        () => {
          el.style.transition = "";
          el.style.transform = "";
        },
        { once: true },
      );
    });
  };
  const move = (ev) => {
    if (!started) {
      if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
      startDrag();
    }
    moveGhost(ev.clientX, ev.clientY);
    const best = slotFor(ev.clientX, ev.clientY);
    if (!best) {
      flipMove(() => linksGrid.append(placeholder));
      return;
    }
    const r = best.getBoundingClientRect();
    const sameRow = Math.abs(ev.clientY - (r.top + r.height / 2)) < r.height / 2;
    const before = sameRow ? ev.clientX < r.left + r.width / 2 : ev.clientY < r.top + r.height / 2;
    if (before && placeholder.nextSibling !== best) flipMove(() => best.before(placeholder));
    else if (!before && best.nextSibling !== placeholder) flipMove(() => best.after(placeholder));
  };
  const finish = (event) => {
    cancelDrag = null;
    window.removeEventListener("blur", finish);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", finish);
    window.removeEventListener("pointercancel", finish);
    gripArmed = false;
    if (started) {
      suppressNextClick = true;
      setTimeout(() => (suppressNextClick = false), 120);
      placeholder.replaceWith(card);
      ghost?.remove();
      ghost = null;
      placeholder = null;
      document.body.classList.remove("grid-dragging");
      if (event?.type === "pointerup") {
        const dest = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-drop]");
        if (dest) return moveSites([+card.dataset.index], dest.dataset.drop);
      }
      const order = [...linksGrid.querySelectorAll(".link")]
        .map((el) => el.dataset.index)
        .filter((i) => i !== "")
        .map(Number);
      const sorted = order.slice().sort((a, b) => a - b);
      if (
        event?.type === "pointerup" &&
        order.length === state.links.length &&
        sorted.every((v, i) => v === i) &&
        order.some((v, i) => v !== i)
      ) {
        state.links = order.map((i) => state.links[i]);
        save();
      }
      renderLinks(true);
    }
  };
  cancelDrag = finish;
  window.addEventListener("blur", finish);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", finish);
  window.addEventListener("pointercancel", finish);
});

/* ===== Простая модалка ссылки (добавить / редактировать / удалить) ===== */
let editingIndex = null;
function openLinkModal(index = null) {
  editingIndex = index;
  previewIcon(state.links[index]?.icon);
  const editing = index !== null;
  $("modalTitle").textContent = editing ? "Редактировать ссылку" : "Новая ссылка";
  $("modalSubtitle").textContent = editing ? "Измените название или адрес" : "Добавьте сайт в быстрый доступ";
  $("saveLink").textContent = editing ? "Сохранить" : "Добавить";
  $("deleteLink").hidden = !editing;
  $("linkName").value = editing ? state.links[index]?.name || "" : "";
  $("linkUrl").value = editing ? state.links[index]?.url || "" : "";
  openDialog("linkModal", $("linkName"));
}
function closeModal() {
  closeDialog("linkModal");
  editingIndex = null;
  $("linkName").value = "";
  $("linkUrl").value = "";
}
function submitLinkModal() {
  if ($("saveLink").disabled) return;
  const n = $("linkName").value.trim(),
    u = $("linkUrl").value.trim();
  if (!n || !u) {
    toast("Заполните название и адрес");
    return;
  }
  const url = siteURL(u);
  if (!url) {
    toast("Проверьте адрес сайта");
    return;
  }
  if (editingIndex !== null && state.links[editingIndex])
    state.links[editingIndex] = editSite(state.links[editingIndex], n, url, customIcon);
  else state.links.push(editSite(null, n, url, customIcon));
  if (!save()) return;
  renderLinks();
  closeModal();
  toast("Ссылка сохранена");
}

/* ===== Полный редактор быстрого доступа ===== */
let editorLinks = [];
let editorDragIndex = null;
function openLinksEditor() {
  editorLinks = state.links.map((x, original) => ({ original, name: x.name || "", url: x.url || "" }));
  renderEditorList();
  openDialog("linksEditorModal", $("closeLinksEditor"));
}
function closeLinksEditor() {
  closeDialog("linksEditorModal");
  editorLinks = [];
  editorDragIndex = null;
}
function renderEditorList() {
  const list = $("editorList");
  if (!list) return;
  list.innerHTML = "";
  editorLinks.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "editor-item";
    row.dataset.index = index;
    row.innerHTML = `<div class="editor-drag" title="Перетащить"><span></span><span></span><span></span></div>
      <div class="editor-number">${String(index + 1).padStart(2, "0")}</div>
      <div class="editor-fields"><input class="editor-name" maxlength="32" value="${esc(item.name)}" placeholder="Название"><input class="editor-url" value="${esc(item.url)}" placeholder="https://example.com"></div>
      <button type="button" class="editor-remove" title="Удалить" aria-label="Удалить">×</button>`;
    row.querySelector(".editor-remove").onclick = () => {
      editorLinks.splice(index, 1);
      renderEditorList();
    };
    row.querySelectorAll("input").forEach((input) =>
      input.addEventListener("input", () => {
        editorLinks[index].name = row.querySelector(".editor-name").value;
        editorLinks[index].url = row.querySelector(".editor-url").value;
      }),
    );
    // Строка становится draggable только пока зажата ручка — чтобы не мешать выделению текста в полях
    const grip = row.querySelector(".editor-drag");
    grip.addEventListener("pointerdown", () => {
      row.draggable = true;
    });
    row.addEventListener("dragstart", (e) => {
      editorDragIndex = index;
      row.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(index));
    });
    row.addEventListener("dragover", (e) => {
      if (editorDragIndex === null || editorDragIndex === index) return;
      e.preventDefault();
      row.classList.add("drag-over");
    });
    row.addEventListener("dragleave", () => row.classList.remove("drag-over"));
    row.addEventListener("drop", (e) => {
      e.preventDefault();
      row.classList.remove("drag-over");
      row.draggable = false;
      const from = editorDragIndex,
        to = index;
      if (from === null || from === to) {
        editorDragIndex = null;
        return;
      }
      const [moved] = editorLinks.splice(from, 1);
      editorLinks.splice(to, 0, moved);
      editorDragIndex = null;
      renderEditorList();
    });
    row.addEventListener("dragend", () => {
      row.draggable = false;
      editorDragIndex = null;
      row.classList.remove("dragging");
      document.querySelectorAll(".editor-item.drag-over").forEach((x) => x.classList.remove("drag-over"));
    });
    list.append(row);
  });
}
function saveAllLinks() {
  const next = [];
  for (const item of editorLinks) {
    const name = String(item.name || "").trim();
    let url = String(item.url || "").trim();
    if (!name || !url) {
      toast("Заполните название и адрес у всех сайтов");
      return;
    }
    url = siteURL(url);
    if (!url) {
      toast("Проверьте адрес сайта");
      return;
    }
    next.push(editSite(state.links[item.original], name, url));
  }
  const kept = new Set(editorLinks.map((x) => x.original));
  state.links.forEach((value, i) => {
    if (!kept.has(i)) discard("link", value, i);
  });
  state.links = next;
  if (!save()) return;
  closeLinksEditor();
  renderLinks();
  toast("Изменения сохранены");
}

function toast(message, opts = {}) {
  let el = $("appToast");
  if (!el) {
    el = document.createElement("div");
    el.id = "appToast";
    el.className = "app-toast";
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  el.innerHTML = "";
  const span = document.createElement("span");
  span.textContent = message;
  el.append(span);
  if (opts.action) {
    const btn = document.createElement("button");
    btn.className = "toast-action";
    btn.textContent = opts.action;
    btn.onclick = () => {
      clearTimeout(el._t);
      el.classList.remove("show");
      opts.onAction?.();
    };
    el.append(btn);
  }
  el.inert = false;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => {
    el.classList.remove("show");
    el.inert = true;
  }, opts.duration || 1600);
}

let clockTimer;
function updateClock() {
  document.body.classList.toggle("long-clock", state.seconds || !state.format24);
  clearTimeout(clockTimer);
  const n = new Date(),
    o = { hour: "2-digit", minute: "2-digit", hour12: !state.format24 };
  if (state.seconds) o.second = "2-digit";
  $("clock").textContent = n.toLocaleTimeString("ru-RU", o);
  $("date").textContent = n.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });
  const h = n.getHours();
  let base = h < 5 ? "Доброй ночи" : h < 12 ? "Доброе утро" : h < 18 ? "Добрый день" : "Добрый вечер";
  if (state.dayGreeting) {
    const day = n.getDay();
    if (day === 1 && h < 12) base = "Хорошей недели";
    if (day === 5 && h >= 16) base = "Приятной пятницы";
    if (!day || day === 6) base = h < 12 ? "Доброго утра выходного дня" : "Хороших выходных";
  }
  $("greeting").textContent = state.userName && !state.privacy ? base + ", " + state.userName : base;
  if (!document.hidden) {
    const period = state.seconds ? 1000 : 60000;
    clockTimer = setTimeout(updateClock, period - (n.getTime() % period));
  }
}
function render() {
  renderLibrary();
  renderWidgets();
  applyTheme();
  renderLinks();
  updateClock();
  $("historyToggle").checked = state.history;
  $("siteIconsToggle").checked = state.siteIcons;
  $("faviconsToggle").checked = state.favicons;
  $("secondsToggle").checked = state.seconds;
  $("formatToggle").checked = state.format24;
  $("bookmarksToggle").checked = state.showBookmarks;
  $("shortcutsToggle").checked = state.shortcuts;
  $("dateToggle").checked = state.showDate;
  $("greetingToggle").checked = state.showGreeting;

  $("gridToggle").checked = state.grid;
  $("newTabToggle").checked = state.openInNewTab;
  $("hostToggle").checked = state.showHost;
}
document.addEventListener("visibilitychange", updateClock);

/* ===== Поиск и подсказки ===== */
const searchSuggestions = $("searchSuggestions"),
  searchInput = $("searchInput");
let suggestionIndex = -1;
function renderSuggestions() {
  const q = searchInput.value.trim();
  const recent = state.history && !state.privacy ? getRecent() : [];
  const list = [];
  if (q) {
    list.push({ main: q, sub: "Искать", icon: "⌕" });
    recent
      .filter((x) => x.toLowerCase().includes(q.toLowerCase()) && x !== q)
      .slice(0, 4)
      .forEach((x) => list.push({ main: x, sub: "Недавний поиск", icon: "↗" }));
  } else {
    recent.forEach((x) => list.push({ main: x, sub: "Недавний поиск", icon: "↗" }));
  }
  searchSuggestions.innerHTML = list
    .map(
      (x, i) =>
        `<button class="suggestion${i === 0 ? " active" : ""}" data-value="${esc(x.main)}"><span class="suggestion-icon">${x.icon}</span><span class="suggestion-main"><b>${esc(x.main)}</b><span class="suggestion-sub">${esc(x.sub)}</span></span><span class="suggestion-arrow">↵</span></button>`,
    )
    .join("");
  suggestionIndex = q ? 0 : -1;
  if (!q) searchSuggestions.querySelector(".active")?.classList.remove("active");
  searchSuggestions
    .querySelectorAll(".suggestion")
    .forEach((el) => (el.onclick = () => submitSearch(el.dataset.value)));
}
function openSuggestions() {
  renderSuggestions();
  if (!searchSuggestions.childElementCount) {
    closeSuggestions();
    return;
  }
  searchSuggestions.classList.add("open");
  searchSuggestions.setAttribute("aria-hidden", "false");
}
function closeSuggestions() {
  searchSuggestions.classList.remove("open");
  searchSuggestions.setAttribute("aria-hidden", "true");
  suggestionIndex = -1;
}
function setSuggestion(i) {
  const items = [...searchSuggestions.querySelectorAll(".suggestion")];
  if (!items.length) return;
  suggestionIndex = (i + items.length) % items.length;
  items.forEach((x, n) => x.classList.toggle("active", n === suggestionIndex));
  items[suggestionIndex]?.scrollIntoView({ block: "nearest" });
}
function submitSearch(q) {
  q = String(q || "").trim();
  if (!q) return;
  closeSuggestions();
  if (!globalThis.chrome?.search?.query) {
    toast("Откройте страницу как расширение браузера");
    return;
  }
  if (state.history && !state.privacy)
    writeLocal({ [RECENT]: JSON.stringify([q, ...getRecent().filter((x) => x !== q)].slice(0, 6)) });
  chrome.search.query({ text: q, disposition: "CURRENT_TAB" }, () => {
    if (chrome.runtime.lastError) toast("Поиск недоступен");
  });
}
$("searchForm").onsubmit = (e) => {
  e.preventDefault();
  const active = suggestionIndex >= 0 && searchSuggestions.querySelector(".suggestion.active");
  submitSearch(active?.dataset?.value || searchInput.value);
};
searchInput.addEventListener("focus", openSuggestions);
searchInput.addEventListener("input", openSuggestions);
searchInput.addEventListener("keydown", (e) => {
  if (!searchSuggestions.classList.contains("open")) return;
  if (e.key === "ArrowDown") {
    e.preventDefault();
    setSuggestion(suggestionIndex + 1);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    setSuggestion(suggestionIndex < 0 ? -1 : suggestionIndex - 1);
  }
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-wrap")) closeSuggestions();
});

/* ===== Настройки ===== */
function toggleSettings(on) {
  const panel = $("settings");
  panel.classList.toggle("open", on);
  panel.inert = !on;
  if (on) {
    toggleNotes(false);
    $("closeSettings").focus();
  } else if (panel.contains(document.activeElement)) $("settingsBtn").focus();
}
$("settingsBtn").onclick = () => toggleSettings(true);
$("columnsRow").onclick = (event) => {
  const button = event.target.closest("[data-columns]");
  if (!button) return;
  state.columns = Number(button.dataset.columns);
  if (save()) applyTheme();
};
$("closeSettings").onclick = () => toggleSettings(false);
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#settings,#settingsBtn,#appearanceBtn,#appToast,#presets")) toggleSettings(false);
  if (!e.target.closest("#notesPanel,#notesBtn")) toggleNotes(false);
});
document.querySelectorAll("[data-theme]").forEach(
  (b) =>
    (b.onclick = () => {
      state.theme = b.dataset.theme;
      save();
      applyTheme();
    }),
);
$("clockScaleRange").oninput = (e) => {
  state.clockScale = +e.target.value;
  save();
  applyTheme();
};
$("radiusRange").oninput = (e) => {
  state.radius = +e.target.value;
  save();
  applyTheme();
};
$("cardOpacityRange").oninput = (e) => {
  state.cardOpacity = +e.target.value;
  save();
  applyTheme();
};
$("cardBlurRange").oninput = (e) => {
  state.cardBlur = +e.target.value;
  save();
  applyTheme();
};
$("accentPicker").oninput = (e) => {
  state.accent = e.target.value;
  save();
  applyTheme();
};
$("resetAccentBtn").onclick = () => {
  state.accent = "";
  save();
  applyTheme();
};
$("blurRange").oninput = (e) => {
  state.blur = +e.target.value;
  save();
  applyTheme();
};
$("dimRange").oninput = (e) => {
  state.dim = +e.target.value;
  save();
  applyTheme();
};
$("secondsToggle").onchange = (e) => {
  state.seconds = e.target.checked;
  save();
  updateClock();
};
$("formatToggle").onchange = (e) => {
  state.format24 = e.target.checked;
  save();
  updateClock();
};
const permissionFields = [
  ["bookmarks", "showBookmarks", "bookmarksToggle"],
  ["favicon", "favicons", "faviconsToggle"],
];
async function checkPermissions(next) {
  for (const [permission, key] of permissionFields) {
    if (next[key])
      try {
        next[key] = !!(await globalThis.chrome?.permissions?.contains({ permissions: [permission] }));
      } catch {
        next[key] = false;
      }
  }
}
for (const [permission, key, id] of permissionFields) {
  const input = $(id);
  input.onchange = async () => {
    input.disabled = true;
    const wanted = input.checked;
    try {
      const options = { permissions: [permission] };
      if (wanted) {
        state[key] = !!(await globalThis.chrome?.permissions?.request(options));
        if (!state[key])
          toast(
            key === "favicons" && state.siteIcons
              ? "Браузер не дал доступ к кэшу. Иконки с сайтов по-прежнему включены."
              : "Браузер не предоставил доступ",
          );
      } else {
        state[key] = false;
        await globalThis.chrome?.permissions?.remove(options);
      }
    } catch (error) {
      state[key] = false;
      if (/context invalidated/i.test(error.message))
        toast("Расширение обновилось. Откройте новую вкладку и повторите попытку.", { duration: 6500 });
      else
        toast(
          "Ошибка при запросе разрешения на " +
            (key === "favicons" ? "доступ к кэшу иконок" : "доступ к закладкам") +
            ". " +
            error.message,
          { duration: 6500 },
        );
    } finally {
      save();
      input.disabled = false;
      input.checked = state[key];
      renderLinks();
    }
  };
}
globalThis.chrome?.permissions?.onRemoved?.addListener(({ permissions }) => {
  for (const [permission, key, id] of permissionFields) {
    if (permissions.includes(permission) && state[key]) {
      state[key] = false;
      $(id).checked = false;
      save();
      renderLinks();
    }
  }
});
$("historyToggle").onchange = (e) => {
  state.history = e.target.checked;
  save();
  closeSuggestions();
};
$("clearRecent").onclick = () => {
  localStorage.removeItem(RECENT);
  closeSuggestions();
  toast("История запросов очищена");
};
$("resetBtn").onclick = () => {
  if (!confirm("Вернуть оформление по умолчанию и удалить загруженный фон? Ссылки и заметки сохранятся."))
    return;
  const old = sceneSettings().media;
  const scene = state.scene;
  Object.assign(state, styleOnly(fresh()), { idle: 0 });
  if (currentPage(state).scene) state.scene = scene;
  Object.assign(sceneSettings(), { scene: "plain", media: "", mediaName: "", bg: "", useMedia: true });
  if (save()) {
    if (old) mediaStore("delete", old);
    render();
    toast("Оформление сброшено");
  }
};
$("shortcutsToggle").onchange = (e) => {
  state.shortcuts = e.target.checked;
  save();
  renderLinks();
};
$("dateToggle").onchange = (e) => {
  state.showDate = e.target.checked;
  save();
  applyTheme();
};
$("greetingToggle").onchange = (e) => {
  state.showGreeting = e.target.checked;
  save();
  applyTheme();
};
$("animToggle").onchange = (e) => {
  state.animateBg = e.target.checked;
  save();
  applyTheme();
};
$("gridToggle").onchange = (e) => {
  state.grid = e.target.checked;
  save();
  applyTheme();
};
$("gridIntensityRange").oninput = (e) => {
  state.gridOpacity = +e.target.value;
  save();
  applyTheme();
};
$("newTabToggle").onchange = (e) => {
  state.openInNewTab = e.target.checked;
  save();
  renderLinks();
};
$("hostToggle").onchange = (e) => {
  state.showHost = e.target.checked;
  save();
  applyTheme();
};
$("userNameInput").oninput = (e) => {
  state.userName = e.target.value.trim();
  save();
  updateClock();
};

/* ===== Экспорт / импорт настроек ===== */
$("exportBtn").onclick = () => {
  const settings = { ...state, bg: "", media: "", mediaName: "", privacy: false };
  const data = {
    app: "dotnest",
    version: 4,
    settings,
    recent: getRecent(),
    notes: localStorage.getItem(NOTES) || "",
  };
  download(
    "dotnest-" + new Date().toISOString().slice(0, 10) + ".json",
    JSON.stringify(
      data,
      (k, v) => (["iconPath", "city"].includes(k) ? undefined : ["media", "mediaName"].includes(k) ? "" : v),
      2,
    ),
    "application/json",
  );
};
$("importInput").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  if (file.size > 32 * 1024 * 1024) {
    toast("Файл больше 32 МБ");
    return;
  }
  let parsed, next;
  try {
    parsed = JSON.parse(await file.text());
    if (!isRecord(parsed) || (parsed.app && !["dotnest", "minimal-new-tab"].includes(parsed.app)))
      throw Error();
    next = decodeSettings(parsed.settings ?? parsed, true);
    if (next.bg) {
      const img = new Image();
      img.src = next.bg;
      await img.decode();
    }
    if (!next.bg)
      Object.assign(next, {
        bg: state.bg,
        media: state.media,
        mediaName: state.mediaName,
        useMedia: state.useMedia,
      });
    next.privacy = false;
    next.siteIcons = state.siteIcons && next.siteIcons;
    for (const pg of next.pages) {
      const old = state.pages.find((p) => p.id === pg.id);
      if (old?.media)
        Object.assign(pg, {
          media: old.media,
          mediaName: old.mediaName,
          useMedia: old.useMedia,
          scene: pg.scene || old.scene,
        });
    }
    await checkPermissions(next);
  } catch {
    toast("Некорректный файл. Проверьте настройки, фон и адреса сайтов.", { duration: 4000 });
    return;
  }
  if (
    !confirm(
      "Заменить настройки и ссылки данными из файла? Если включены иконки сайтов, Dotnest обратится к добавленным доменам. Если в нём есть заметки или история запросов, они также заменят текущие.",
    )
  )
    return;
  const changes = { [SETTINGS]: JSON.stringify(next) };
  if (Array.isArray(parsed.recent)) changes[RECENT] = JSON.stringify(recentList(parsed.recent));
  if (typeof parsed.notes === "string") changes[NOTES] = parsed.notes;
  if (!writeLocal(changes)) return;
  if (state.media && !next.media) mediaStore("delete", state.media);
  state = next;
  pruneWallpapers();
  noteIndex = 0;
  if (NOTES in changes) notesArea.value = changes[NOTES];
  render();
  toast("Настройки импортированы");
};

/* ===== Горячие клавиши: «/» поиск, «1–9» ссылки, «E» режим перемещения, «N» заметки ===== */
document.addEventListener("keydown", (e) => {
  if (
    e.defaultPrevented ||
    focusing ||
    arranging ||
    e.repeat ||
    gripArmed ||
    e.key === "Escape" ||
    document.querySelector(".modal:not(.hidden),dialog[open]")
  )
    return;
  if (!state.privacy && (e.ctrlKey || e.metaKey) && e.shiftKey && e.code === "KeyK") {
    e.preventDefault();
    showCommands();
    return;
  }
  if (
    !e.altKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey &&
    e.code === "KeyF" &&
    !e.target.matches("input,textarea,select")
  ) {
    e.preventDefault();
    focusMode(true);
    return;
  }
  if (
    e.shiftKey &&
    e.code === "KeyD" &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.metaKey &&
    !e.target.matches("input,textarea")
  ) {
    e.preventDefault();
    togglePrivacy();
    return;
  }
  if (
    (e.ctrlKey || e.metaKey) &&
    e.code === "KeyK" &&
    state.showSearch &&
    !e.target.matches("textarea,input:not(#searchInput)")
  ) {
    e.preventDefault();
    hidePanels();
    searchInput.focus();
    return;
  }
  if (
    e.ctrlKey ||
    e.metaKey ||
    e.target.matches("input,textarea,select,[contenteditable]") ||
    $("settings").classList.contains("open")
  )
    return;
  if (e.altKey) {
    if (!state.privacy && /^[1-9]$/.test(e.key)) {
      e.preventDefault();
      choosePage(+e.key - 1);
    }
    return;
  }
  if (e.key === "/" && state.showSearch) {
    e.preventDefault();
    searchInput.focus();
    return;
  }
  if (state.privacy) return;
  if (e.key === "?") {
    e.preventDefault();
    showPanel("general", "keyList");
    return;
  }
  if (e.shiftKey) {
    if (["KeyL", "KeyB", "KeyP"].includes(e.code)) {
      e.preventDefault();
      if (e.code === "KeyL") openLinkModal();
      else groupDialog(e.code === "KeyP");
    }
    return;
  }
  if (e.key >= "1" && e.key <= "9") {
    if (!state.shortcuts || reorderMode) return;
    const x = [...state.links].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))[+e.key - 1];
    if (x) {
      if (state.openInNewTab) {
        window.open(x.url, "_blank", "noopener");
      } else {
        location.href = x.url;
      }
    }
  } else if (e.key === "e" || e.key === "E" || e.key === "у" || e.key === "У") {
    setReorderMode(!reorderMode);
  } else if (e.key === "n" || e.key === "N" || e.key === "т" || e.key === "Т") {
    e.preventDefault();
    toggleNotes();
  }
});

/* ===== Модалки ===== */
$("firstLink").onclick = $("addLinkBtn").onclick = () => openLinkModal();
$("editLinksBtn").onclick = () => setReorderMode(!reorderMode);
$("bulkEditBtn").onclick = openLinksEditor;
$("closeLinksEditor").onclick = closeLinksEditor;
$("cancelLinksEditor").onclick = closeLinksEditor;
$("saveAllLinks").onclick = saveAllLinks;
$("editorAddBtn").onclick = () => {
  editorLinks.push({ name: "", url: "" });
  renderEditorList();
  const rows = document.querySelectorAll(".editor-item");
  rows[rows.length - 1]?.querySelector(".editor-name")?.focus();
};
$("linksEditorModal").onclick = (e) => {
  if (e.target === $("linksEditorModal")) closeLinksEditor();
};
$("closeModal").onclick = closeModal;
$("cancelLink").onclick = closeModal;
$("saveLink").onclick = submitLinkModal;
$("deleteLink").onclick = () => {
  if (editingIndex !== null && state.links[editingIndex]) {
    const position = editingIndex;
    const [removed] = state.links.splice(position, 1);
    const id = discard("link", removed, position);
    if (!save()) return;
    renderLinks();
    deletionToast(id);
  }
  closeModal();
};
$("linkModal").onclick = (e) => {
  if (e.target === $("linkModal")) closeModal();
};
[$("linkName"), $("linkUrl")].forEach((el) =>
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submitLinkModal();
    }
  }),
);

/* Esc: подсказки → модалки → заметки → режим перемещения → настройки */
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || document.querySelector("dialog[open]") || e.defaultPrevented) return;
  if (document.querySelector(".floating:not([hidden])")) {
    closeMenus();
    return;
  }
  if (searchSuggestions.classList.contains("open")) {
    closeSuggestions();
    return;
  }
  if (!$("linkModal").classList.contains("hidden")) {
    closeModal();
    return;
  }
  if (!$("linksEditorModal").classList.contains("hidden")) {
    closeLinksEditor();
    return;
  }
  if (notesPanel.classList.contains("open")) {
    toggleNotes(false);
    return;
  }
  if ($("settings").classList.contains("open")) {
    toggleSettings(false);
    return;
  }
  if (cancelDrag) {
    cancelDrag();
    return;
  }
  if (selection) return stopSelecting();
  if (reorderMode) setReorderMode(false);
});

function openDialog(id, focus) {
  closeMenus();
  toggleSettings(false);
  toggleNotes(false);
  closeSuggestions();
  $(id).classList.remove("hidden");
  document.querySelectorAll(".page,.topbar").forEach((el) => (el.inert = true));
  focus.focus();
}
function closeDialog(id) {
  $(id).classList.add("hidden");
  document.querySelectorAll(".page,.topbar").forEach((el) => (el.inert = false));
  $(id === "linksEditorModal" ? "bulkEditBtn" : state.links.length ? "addLinkBtn" : "firstLink").focus();
}
window.addEventListener("storage", (e) => {
  if (e.key === NOTES || e.key === null) refreshNotes();
  if (e.key === RECENT || e.key === null) closeSuggestions();
  if (e.key === SETTINGS || e.key === null) {
    cancelDrag?.();
    const next = load();
    closeMenus();
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    if (arranging) endLayout(false);
    if (
      (next.privacy ||
        currentBoard(next).id !== currentBoard(state).id ||
        JSON.stringify(next.links) !== JSON.stringify(state.links)) &&
      document.querySelector(".modal:not(.hidden)")
    ) {
      closeModal();
      closeLinksEditor();
      toast("Ссылки изменились в другой вкладке");
    }
    state = next;
    rememberWallpapers();
    render();
  }
});
async function start() {
  rememberWallpapers();
  initLibrary();
  initActions();
  initWorkspace();
  initWidgets();
  initScene();
  for (const [key, label] of Object.entries(CLOCKS)) $("clockFace").add(new Option(label, key));
  $("clockFace").onchange = (e) => {
    state.clockFace = e.target.value;
    save();
    applyTheme();
  };
  for (const key of ["showSearch", "showClock", "compact"])
    $(key + "Toggle").onchange = (e) => {
      state[key] = e.target.checked;
      save();
      applyTheme();
    };

  if (state.showBookmarks || state.favicons) await checkPermissions(state);
  render();
}
start();
