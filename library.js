"use strict";

function closeMenus() {
  document.querySelectorAll(".floating").forEach((el) => (el.hidden = true));
  document
    .querySelectorAll(".anchor [aria-expanded]")
    .forEach((el) => el.setAttribute("aria-expanded", "false"));
}
function menuToggle(btn, menu) {
  const open = menu.hidden;
  closeMenus();
  if (!open) return;
  menu.classList.remove("up");
  menu.hidden = false;
  btn.setAttribute("aria-expanded", "true");
  const bounds = menu.getBoundingClientRect();
  if (bounds.bottom > innerHeight - 12 && bounds.top > innerHeight / 2) menu.classList.add("up");
  else menu.classList.remove("up");
}
function hidePanels() {
  closeMenus();
  toggleNotes(false);
  toggleSettings(false);
  closeSuggestions();
}
function choosePage(index) {
  if (state.privacy || !state.pages[index]) return;
  state.page = index;
  changeGroup();
}
function changeGroup() {
  if (!motion.matches)
    document.querySelector(".page").animate([{ opacity: 0.42 }, { opacity: 1 }], { duration: 260 });
  closeMenus();
  if (reorderMode) setReorderMode(false);
  if (save()) render();
}
function groups(isPage) {
  return isPage ? state.pages : currentPage(state).boards;
}
function buildGroupMenu(isPage) {
  const pg = currentPage(state),
    index = isPage ? state.page : pg.board;
  const list = groups(isPage);
  const menu = $(isPage ? "pageMenu" : "boardMenu");
  menu.replaceChildren();
  list.forEach((g, i) => {
    const row = document.createElement("div");
    row.className = "group-row";
    row.innerHTML = `<button class="${i === index ? "selected" : ""}">${icon(i === index ? "check" : isPage ? "page" : "grid")}<span>${esc(g.name)}</span></button><button class="tool" title="Изменить" aria-label="Изменить">${icon("edit")}</button>`;
    row.firstElementChild.onclick = () => {
      if (isPage) choosePage(i);
      else {
        pg.board = i;
        changeGroup();
      }
    };
    row.lastElementChild.onclick = () => groupDialog(isPage, i);
    menu.append(row);
  });
  const button = document.createElement("button");
  button.className = "create";
  button.innerHTML = icon("add") + (isPage ? "Новая страница" : "Новая доска");
  button.onclick = () => groupDialog(isPage);
  menu.append(button);
  if (isPage) {
    const addBoard = document.createElement("button");
    addBoard.innerHTML = icon("grid") + "Новая доска";
    addBoard.onclick = () => groupDialog(false);
    menu.append(addBoard);
  }
}
function groupDialog(isPage, index = null) {
  if (state.privacy) return;
  hidePanels();
  const list = groups(isPage);
  const edit = index !== null;
  $("groupTitle").textContent = edit
    ? isPage
      ? "Изменить страницу"
      : "Изменить доску"
    : isPage
      ? "Новая страница"
      : "Новая доска";
  $("groupName").value = edit ? list[index].name : "";
  $("groupRemove").hidden = !edit;
  $("groupSave").textContent = edit ? "Сохранить" : "Создать";
  $("groupCancel").onclick = () => $("groupDialog").close();
  $("groupForm").onsubmit = (e) => {
    e.preventDefault();
    const name = $("groupName").value.trim();
    if (!name) return $("groupName").focus();
    if (edit) list[index].name = name;
    else {
      list.push(isPage ? pageGroup(name) : board(name));
      if (isPage) state.page = list.length - 1;
      else currentPage(state).board = list.length - 1;
    }
    $("groupDialog").close();
    state.shortcuts = true;
    changeGroup();
  };
  $("groupRemove").onclick = () => {
    if (!confirm("Переместить «" + list[index].name + "» вместе с содержимым в корзину?")) return;
    const pg = currentPage(state);
    const id = discard(isPage ? "page" : "board", list[index], index, isPage ? "" : pg.id);
    const selected = isPage ? state.page : pg.board;
    list.splice(index, 1);
    if (!list.length) list.push(isPage ? pageGroup() : board());
    const next = Math.min(selected - (selected > index ? 1 : 0), list.length - 1);
    if (isPage) state.page = next;
    else pg.board = next;
    $("groupDialog").close();
    changeGroup();
    deletionToast(id);
  };
  $("groupDialog").showModal();
  $("groupName").select();
}
function discard(type, value, position, parent = currentBoard(state).id) {
  const id = crypto.randomUUID();
  state.trash.unshift({ id, type, value, parent, position, time: Date.now() });
  return id;
}
function deletionToast(id) {
  toast("Перемещено в корзину", { action: "Вернуть", duration: 5000, onAction: () => restore(id) });
}
function restore(id) {
  const i = state.trash.findIndex((item) => item.id === id);
  if (i === -1 || state.privacy) return;
  const [t] = state.trash.splice(i, 1);
  let list;
  if (t.type === "page") list = state.pages;
  if (t.type === "board") {
    const pg = state.pages.find((p) => p.id === t.parent) || currentPage(state);
    state.page = state.pages.indexOf(pg);
    list = pg.boards;
  }
  if (t.type === "link") {
    const pg = state.pages.find((p) => p.boards.some((b) => b.id === t.parent)) || currentPage(state);
    state.page = state.pages.indexOf(pg);
    const idx = pg.boards.findIndex((b) => b.id === t.parent);
    if (idx >= 0) pg.board = idx;
    list = currentBoard(state).links;
  }
  const position = Math.min(t.position, list.length);
  list.splice(position, 0, t.value);
  if (t.type === "page") state.page = position;
  if (t.type === "board") currentPage(state).board = position;
  if (save()) {
    render();
    toast("Восстановлено");
  }
}
function showTrash() {
  const container = $("trashList");
  container.replaceChildren();
  const items = state.trash.filter((t) => Date.now() - t.time < RETENTION);
  $("emptyTrash").hidden = !items.length;
  if (!items.length) container.textContent = "Корзина пуста";
  for (const t of items) {
    const row = document.createElement("div");
    row.className = "trash-row";
    row.innerHTML = `${icon(t.type === "link" ? "bookmark" : t.type === "page" ? "page" : "grid")}<div><strong>${esc(t.value.name)}</strong><small>${{ link: "Ссылка", page: "Страница", board: "Доска" }[t.type]} · ${new Date(t.time).toLocaleDateString("ru-RU")}</small></div><button class="tool" title="Восстановить" aria-label="Восстановить">${icon("undo")}</button><button class="tool danger" title="Удалить навсегда" aria-label="Удалить навсегда">${icon("trash")}</button>`;
    row.querySelector("button").onclick = () => restore(t.id);
    row.lastElementChild.onclick = () => {
      if (!confirm("Удалить навсегда?")) return;
      state.trash = state.trash.filter((x) => x.id !== t.id);
      save();
      showTrash();
    };
    container.append(row);
  }
}
function togglePrivacy() {
  hidePanels();
  cancelDrag?.();
  if (reorderMode) setReorderMode(false);
  state.privacy = !state.privacy;
  if (save()) {
    render();
    if (state.privacy) toast("Данные скрыты на странице Dotnest", { duration: 2400 });
  }
}
function renderLibrary() {
  const hidden = state.privacy;
  document.body.classList.toggle("private", hidden);
  $("unhide").hidden = !hidden;
  $("privacyBtn").innerHTML = icon(hidden ? "eye" : "hide");
  $("privacyBtn").title = hidden ? "Показать данные (Shift+D)" : "Режим приватности (Shift+D)";
  $("privacyBtn").setAttribute("aria-label", $("privacyBtn").title);
  $("pageName").textContent = hidden ? "" : currentPage(state).name;
  $("boardName").textContent = hidden ? "" : currentBoard(state).name;
  if (hidden) {
    hidePanels();
    $("groupDialog").close();
    $("searchInput").value = "";
    $("searchSuggestions").replaceChildren();
    $("appToast")?.remove();
    $("notesArea").value = "";
    $("importText").value = "";
    $("trashList").replaceChildren();
  } else {
    refreshNotes();
    if (!$("recent").hidden) showTrash();
  }
}
function download(name, data, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportHTML() {
  let body =
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Dotnest</TITLE>\n<H1>Dotnest</H1>\n<DL><p>\n';
  for (const pg of state.pages) {
    body += "<DT><H3>" + esc(pg.name) + "</H3>\n<DL><p>\n";
    for (const b of pg.boards) {
      body += "<DT><H3>" + esc(b.name) + "</H3>\n<DL><p>\n";
      for (const link of b.links) body += '<DT><A HREF="' + esc(link.url) + '">' + esc(link.name) + "</A>\n";
      body += "</DL><p>\n";
    }
    body += "</DL><p>\n";
  }
  download("dotnest-bookmarks.html", body + "</DL><p>", "text/html;charset=utf-8");
}
function parseBookmarks(text, html) {
  if (html) {
    const template = document.createElement("template");
    template.innerHTML = text;
    return Array.from(template.content.querySelectorAll("a[href]"), (a) => ({
      url: a.getAttribute("href"),
      name: a.textContent,
    }));
  }
  return text.split(/\r?\n/).map((line) => {
    const match = line
      .trim()
      .match(/^(?:(.*?)\s+)?((?:https?:\/\/|(?:www\.)?[^\s/:]+\.[^\s/:]+)\S*)(?:\s+(.+))?$/i);
    return match ? { name: match[1] || match[3], url: match[2] } : null;
  });
}
function importLinks(items) {
  if (state.privacy) return;
  const seen = new Set(state.links.map((x) => x.url));
  const links = [];
  for (const item of items) {
    const url = siteURL(item?.url);
    if (url && !seen.has(url)) {
      links.push({ name: (item.name?.trim() || host(url)).slice(0, 32), url });
      seen.add(url);
    }
  }
  if (!links.length) return toast("Новых адресов не найдено");
  if (
    !confirm(
      "Добавить в «" +
        currentBoard(state).name +
        "» " +
        pluralSites(links.length) +
        "?" +
        (state.siteIcons ? " При отображении иконок Dotnest обратится к добавленным сайтам." : ""),
    )
  )
    return;
  state.links.push(...links);
  state.shortcuts = true;
  if (save()) {
    $("importText").value = "";
    hidePanels();
    render();
    toast("Добавлено · " + pluralSites(links.length));
  }
}
async function browserImport() {
  const permissions = { permissions: ["bookmarks"] };
  let temporary = false;
  try {
    if (!(await chrome.permissions.contains(permissions))) {
      if (!(await chrome.permissions.request(permissions)))
        return toast("Доступ к закладкам не предоставлен");
      temporary = true;
    }
    const tree = await chrome.bookmarks.getTree();
    const items = [];
    function walk(nodes) {
      for (const n of nodes) {
        if (n.url && siteURL(n.url, false)) items.push({ name: n.title, url: n.url });
        if (n.children) walk(n.children);
      }
    }
    walk(tree);
    importLinks(items);
  } catch {
    toast("Не удалось импортировать закладки");
  } finally {
    if (temporary && !state.showBookmarks) await chrome.permissions.remove(permissions);
  }
}

const panels = {
  widgetsView: ["widgets", "Виджеты"],
  general: ["gear", "Настройки"],
  design: ["palette", "Оформление"],
  imports: ["download", "Импорт закладок"],
  recent: ["archive", "Недавно удалённые"],
};
function showPanel(view = "general", focusId) {
  if (state.privacy) return;
  closeMenus();
  closeSuggestions();
  for (const key in panels) $(key).hidden = key !== view;
  document
    .querySelectorAll("[data-panel]")
    .forEach((b) => b.classList.toggle("active", b.dataset.panel === view));
  const [glyph, label] = panels[view];
  $("panelTitle").innerHTML = icon(glyph) + label;
  $("panelBack").hidden = view === "general";
  if (view === "recent") showTrash();
  toggleSettings(true);
  const content = document.querySelector(".settings-content");
  content.scrollTop = 0;
  if (focusId) $(focusId).scrollIntoView({ block: "start" });
}
function initLibrary() {
  $("menuBtn").onclick = () => menuToggle($("menuBtn"), $("menu"));
  for (const name of ["page", "board"]) {
    $(name + "Btn").onclick = () => {
      buildGroupMenu(name === "page");
      menuToggle($(name + "Btn"), $(name + "Menu"));
    };
  }
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".anchor,.floating")) closeMenus();
  });
  $("privateMenu").onclick = $("privacyBtn").onclick = $("unhide").onclick = togglePrivacy;
  $("settingsBtn").onclick = $("panelBack").onclick = () => showPanel();
  $("appearanceBtn").onclick = $("designMenu").onclick = () => showPanel("design");
  $("sceneBtn").onclick = () => showPanel("design", "sceneOptions");
  $("recentBtn").onclick = () => showPanel("recent");
  $("firstImport").onclick = $("importMenu").onclick = $("importBtn").onclick = () => showPanel("imports");
  $("doneBtn").onclick = () => toggleSettings(false);
  $("brand").onclick = () => showPanel("general", "about");
  $("keysBtn").onclick = () => showPanel("general", "keyList");
  $("jsonImport").onclick = () => $("importInput").click();
  $("exportHtml").onclick = exportHTML;
  $("browserImport").onclick = browserImport;
  $("htmlImport").onclick = () => $("htmlFile").click();
  $("htmlFile").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast("Выберите файл до 10 МБ");
    try {
      importLinks(parseBookmarks(await file.text(), /\.html?$/i.test(file.name)));
    } catch {
      toast("Не удалось прочитать файл");
    }
  };
  $("textImport").onclick = () => importLinks(parseBookmarks($("importText").value, false));
  $("emptyTrash").onclick = () => {
    if (!confirm("Удалить всё из корзины без возможности восстановления?")) return;
    state.trash = [];
    save();
    showTrash();
  };
  $("wipeBtn").onclick = async () => {
    if (
      !confirm(
        "Удалить все страницы, ссылки, заметки, фон и настройки Dotnest? Закладки браузера сохранятся.",
      )
    )
      return;
    if (!confirm("Это действие необратимо. Удалить все данные Dotnest?")) return;
    await clearMedia();
    for (const key of [NOTES, RECENT, SETTINGS]) localStorage.removeItem(key);
    if (globalThis.chrome?.permissions)
      await chrome.permissions.remove({ permissions: ["bookmarks", "favicon"] }).catch(() => {});
    location.reload();
  };
  const shortcuts = [
    ["Поиск", "Ctrl K"],
    ["Поиск по Dotnest", "Ctrl Shift K"],
    ["Фокус", "F"],
    ["Новая ссылка", "Shift L"],
    ["Новая доска", "Shift B"],
    ["Новая страница", "Shift P"],
    ["Режим приватности", "Shift D"],
    ["Страница 1–9", "Alt 1–9"],
    ["Открыть ссылку", "1–9"],
    ["Редактирование", "E"],
    ["Заметки", "N"],
    ["Этот список", "?"],
    ["Сохранить вкладку", "Ctrl Shift Y"],
  ];
  for (const [name, keys] of shortcuts) {
    $("keyList").insertAdjacentHTML(
      "beforeend",
      `<div class="key-row"><span>${name}</span>${keys
        .split(" ")
        .map((key) => "<kbd>" + key + "</kbd>")
        .join("")}</div>`,
    );
  }
  $("keyList").insertAdjacentHTML(
    "beforeend",
    '<p class="hint">Команды страницы работают, когда фокус на вкладке. Браузер может перехватывать Ctrl + K, для поиска также доступна клавиша /. Сохранение вкладки настраивается на странице сочетаний клавиш расширений.</p>',
  );
}
