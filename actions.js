"use strict";
// Load only artwork. Never send the saved page path or search parameters to a favicon service.
function loadIcon(box, link) {
  const page = new URL(link.url),
    sources = new Set();
  if (link.icon) sources.add(link.icon);
  if (
    state.siteIcons &&
    link.index !== undefined &&
    !state.privacy &&
    !page.port &&
    /\.[a-z][a-z0-9-]+$/i.test(page.hostname) &&
    !/\.(local|internal|localhost|home|lan|test|invalid|onion)$/i.test(page.hostname)
  ) {
    const origin = "https://" + page.hostname;
    if (link.iconPath) sources.add(origin + link.iconPath);
    sources.add(origin + "/favicon.ico");
    if (/(^|\.)vk\.(com|ru)$/.test(page.hostname))
      sources.add(origin + "/images/icons/pwa/favicon_32.png?12");
    sources.add(origin + "/apple-touch-icon.png");
  }
  if (state.favicons && chrome.runtime?.getURL) {
    const src = new URL(chrome.runtime.getURL("/_favicon/"));
    src.searchParams.set("pageUrl", page.href);
    src.searchParams.set("size", "64");
    sources.add(src.href);
  }
  if (!sources.size) return;
  const img = new Image(),
    queue = sources.values();
  img.alt = "";
  img.className = "favicon-img pending";
  img.loading = "lazy";
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  img.onload = () => {
    img.classList.remove("pending");
    box.replaceChildren(img);
  };
  function next() {
    const src = queue.next().value;
    if (src) img.src = src;
    else img.remove();
  }
  img.onerror = () => {
    if (box.isConnected && !state.privacy) next();
  };
  box.append(img);
  next();
}
let customIcon = "",
  iconVersion = 0;
function previewIcon(src = "") {
  ++iconVersion;
  customIcon = src;
  $("iconPreview").hidden = $("clearIcon").disabled = !src;
  if (src) $("iconPreview").src = src;
  else $("iconPreview").removeAttribute("src");
  $("saveLink").disabled = false;
}
async function resizeIcon(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) return toast("Выберите изображение до 5 МБ");
  const version = ++iconVersion;
  $("saveLink").disabled = true;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (version !== iconVersion) return;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const scale = Math.min(64 / img.width, 64 / img.height),
      w = img.width * scale,
      h = img.height * scale;
    canvas.getContext("2d").drawImage(img, (64 - w) / 2, (64 - h) / 2, w, h);
    previewIcon(canvas.toDataURL("image/webp", 0.92));
  } catch {
    toast("Не удалось прочитать иконку");
  } finally {
    URL.revokeObjectURL(url);
    if (version === iconVersion) $("saveLink").disabled = false;
  }
}
function editSite(old, name, url, src = old?.icon) {
  const link = { name, url };
  if (old?.pinned) link.pinned = true;
  if (src) link.icon = src;
  if (old?.iconPath && new URL(old.url).origin === new URL(url).origin) link.iconPath = old.iconPath;
  return link;
}
function actionButton(glyph, label, fn, detail = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.title = label;
  b.innerHTML =
    icon(glyph) + "<span>" + esc(label) + "</span>" + (detail ? "<small>" + esc(detail) + "</small>" : "");
  b.onclick = fn;
  return b;
}
function actionMenu(x, y, actions) {
  closeMenus();
  closeSuggestions();
  const menu = $("context");
  menu.replaceChildren();
  for (const [glyph, label, fn] of actions) {
    const b = actionButton(glyph, label, () => {
      closeMenus();
      fn();
    });
    if (glyph === "trash") b.className = "danger";
    menu.append(b);
  }
  menu.hidden = false;
  menu.style.left = Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 12)) + "px";
  menu.style.top = Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 12)) + "px";
  menu.firstChild.focus({ preventScroll: true });
}
function otherBoards() {
  return state.pages.flatMap((pg) =>
    pg.boards.filter((b) => b !== currentBoard(state)).map((b) => ({ b, label: pg.name + " / " + b.name })),
  );
}
function moveSites(ids, id) {
  const dest = otherBoards().find((x) => x.b.id === id)?.b;
  if (!dest || !ids.length) return;
  const selected = new Set(ids);
  dest.links.push(...state.links.filter((_, i) => selected.has(i)));
  state.links = state.links.filter((_, i) => !selected.has(i));
  stopSelecting();
  if (save()) {
    renderLinks(true);
    toast("Перемещено в «" + dest.name + "»");
  }
}
function chooseDestination(ids) {
  const list = $("destinations");
  list.replaceChildren();
  for (const { b, label } of otherBoards())
    list.append(
      actionButton(
        "grid",
        label,
        () => {
          $("moveDialog").close();
          moveSites(ids, b.id);
        },
        pluralSites(b.links.length),
      ),
    );
  if (!list.children.length) return toast("Сначала создайте ещё одну доску (Shift + B)");
  $("moveDialog").showModal();
}
function removeSites(ids) {
  if (
    !ids.length ||
    (ids.length > 1 && !confirm("Переместить в корзину выбранные сайты (" + ids.length + ")?"))
  )
    return;
  let last;
  for (const i of ids.sort((a, b) => b - a)) last = discard("link", state.links.splice(i, 1)[0], i);
  stopSelecting();
  if (save()) {
    renderLinks(true);
    if (ids.length === 1) deletionToast(last);
    else toast("В корзине " + pluralSites(ids.length));
  }
}
let selection = null;
function stopSelecting() {
  selection = null;
  $("selection").hidden = true;
  document.body.classList.remove("selecting");
  document.querySelectorAll(".link.chosen").forEach((c) => c.classList.remove("chosen"));
}
function selectSites(indices) {
  if (reorderMode) setReorderMode(false);
  selection = new Set(indices);
  document.body.classList.add("selecting");
  document
    .querySelectorAll(".link")
    .forEach((c) => c.classList.toggle("chosen", c.dataset.index !== "" && selection.has(+c.dataset.index)));
  const bar = $("selection");
  bar.hidden = false;
  bar.replaceChildren(
    actionButton("check", "Все · " + selection.size, () =>
      selectSites(selection.size === state.links.length ? [] : state.links.map((_, i) => i)),
    ),
    actionButton("move", "Перенести", () => chooseDestination([...selection])),
    actionButton("trash", "Удалить", () => removeSites([...selection])),
    actionButton("close", "Отмена", stopSelecting),
  );
  bar.children[1].disabled = bar.children[2].disabled = !selection.size;
}
function renderTargets() {
  const row = $("targets");
  row.replaceChildren();
  if (reorderMode)
    for (const { b, label } of otherBoards()) {
      const target = actionButton("move", label, () => toast("Перетащите сюда карточку за точки"));
      target.dataset.drop = b.id;
      row.append(target);
    }
  row.hidden = !row.children.length;
}
function siteMenu(e, i) {
  e.preventDefault();
  const link = state.links[i];
  actionMenu(e.clientX, e.clientY, [
    ["edit", "Редактировать", () => openLinkModal(i)],
    [
      "pin",
      link.pinned ? "Открепить" : "Закрепить",
      () => {
        if (link.pinned) delete link.pinned;
        else link.pinned = true;
        if (save()) renderLinks(true);
      },
    ],
    ["move", "Переместить", () => chooseDestination([i])],
    ["check", "Выбрать", () => selectSites([i])],
    [
      "copy",
      "Скопировать адрес",
      async () => {
        try {
          await navigator.clipboard.writeText(link.url);
          toast("Адрес скопирован");
        } catch {
          toast("Браузер запретил копирование");
        }
      },
    ],
    ["trash", "В корзину", () => removeSites([i])],
  ]);
}
async function openBoard() {
  const sites = [...new Set(state.links.map((l) => l.url))];
  if (sites.length > 10 && !confirm("Открыть вкладки (" + sites.length + ")?")) return;
  try {
    for (const url of sites) await chrome.tabs.create({ url, active: false });
  } catch {
    toast("Не удалось открыть все сайты");
  }
}
function showCommands() {
  if (state.privacy) return;
  hidePanels();
  $("commandInput").value = "";
  const rows = [
    ["add", "Добавить сайт", () => openLinkModal()],
    ["grid", "Новая доска", () => groupDialog(false)],
    ["page", "Новая страница", () => groupDialog(true)],
    ["palette", "Оформление", () => showPanel("design")],
    ["gear", "Настройки", () => showPanel()],
    ["widgets", "Виджеты", () => showPanel("widgetsView")],
    ["move", "Расположение", beginLayout],
    ["focus", "Фокус", () => focusMode(true)],
    ["notes", "Заметки", () => toggleNotes(true)],
    ["archive", "Недавно удалённые", () => showPanel("recent")],
    ["download", "Импорт закладок", () => showPanel("imports")],
    ...THEMES.map((key) => [
      "palette",
      "Тема · " + document.querySelector('[data-theme="' + key + '"]').textContent.trim(),
      () => {
        state.theme = key;
        if (save()) applyTheme();
      },
      "Тема",
    ]),
  ];
  state.pages.forEach((pg, p) => {
    rows.push(["page", pg.name, () => choosePage(p), "Страница"]);
    pg.boards.forEach((b, j) => {
      rows.push([
        "grid",
        b.name,
        () => {
          pg.board = j;
          choosePage(p);
        },
        pg.name,
      ]);
      for (const x of b.links)
        rows.push([
          "bookmark",
          x.name,
          () => {
            if (state.openInNewTab) window.open(x.url, "_blank", "noopener");
            else location.href = x.url;
          },
          pg.name + " / " + b.name + " · " + host(x.url),
          x.url,
        ]);
    });
  });
  const input = $("commandInput"),
    list = $("results");
  let active;
  function highlight(i) {
    const n = list.children.length;
    if (!n) return;
    active = (i + n) % n;
    for (const [j, b] of [...list.children].entries()) b.classList.toggle("active", j === active);
    list.children[active].scrollIntoView({ block: "nearest" });
  }
  input.oninput = () => {
    list.replaceChildren();
    const q = input.value.trim().toLowerCase();
    for (const [g, title, fn, detail, url] of rows) {
      if (q && ![title, detail, url].join(" ").toLowerCase().includes(q)) continue;
      list.append(
        actionButton(
          g,
          title,
          () => {
            $("commands").close();
            fn();
          },
          detail || "Команда",
        ),
      );
      if (list.children.length === 100) break;
    }
    if (!list.children.length) list.textContent = "Ничего не найдено";
    highlight(0);
  };
  input.onkeydown = (e) => {
    if (["ArrowDown", "ArrowUp", "Enter"].includes(e.key)) {
      e.preventDefault();
      if (e.key === "Enter") list.children[active]?.click();
      else highlight(active + (e.key === "ArrowDown" ? 1 : -1));
    }
  };
  $("commands").showModal();
  input.oninput();
  input.focus();
}
function initActions() {
  $("commandBtn").onclick = $("commandMenu").onclick = showCommands;
  document.querySelectorAll(".dismiss").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
  $("chooseIcon").onclick = () => $("iconFile").click();
  $("clearIcon").onclick = () => previewIcon();
  $("iconFile").onchange = (e) => {
    resizeIcon(e.target.files[0]);
    e.target.value = "";
  };
  $("siteIconsToggle").onchange = (e) => {
    state.siteIcons = e.target.checked;
    if (save()) renderLinks(true);
  };
  $("boardActions").onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    actionMenu(r.right - 214, r.bottom + 6, [
      ["external", "Открыть все", openBoard],
      ["check", "Выбрать несколько", () => selectSites([])],
      ["edit", "Список ссылок", openLinksEditor],
    ]);
  };
  linksGrid.addEventListener(
    "click",
    (e) => {
      const card = e.target.closest(".link");
      if (selection && card) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (card.dataset.index === "") return;
        const i = +card.dataset.index;
        if (!selection.delete(i)) selection.add(i);
        selectSites(selection);
      }
    },
    true,
  );
}
