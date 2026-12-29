"use strict";
const $ = (id) => document.getElementById(id);
function toast(message) {
  $("status").textContent = message;
}
async function initialize() {
  const snapshot = localStorage.getItem(SETTINGS);
  const data = load();
  if (data.privacy) return toast("Данные скрыты. Отключите режим приватности на вкладке Dotnest.");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = siteURL(tab?.url, false);
  if (!url) return toast("Откройте веб-сайт, который хотите сохранить.");
  toast(new URL(url).hostname);
  $("name").value = (tab.title || new URL(url).hostname).slice(0, 32);
  for (const pg of data.pages)
    for (const b of pg.boards) {
      const option = new Option(pg.name + " / " + b.name, b.id);
      $("target").add(option);
      if (b === currentBoard(data)) option.selected = true;
    }
  $("form").hidden = false;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const name = $("name").value.trim();
    if (!name) return toast("Введите название");
    const next = localStorage.getItem(SETTINGS) === snapshot ? data : load();
    if (next.privacy) return toast("Данные скрыты");
    const board = next.pages.flatMap((pg) => pg.boards).find((b) => b.id === $("target").value);
    if (!board) return toast("Доска изменилась. Откройте окно заново.");
    if (board.links.some((x) => x.url === url)) return toast("Сайт уже есть на этой доске");
    const link = { name, url };
    try {
      const fav = new URL(tab.favIconUrl);
      if (fav.origin === new URL(url).origin && validIconPath(fav.pathname)) link.iconPath = fav.pathname;
    } catch {}
    board.links.push(link);
    if (writeLocal({ [SETTINGS]: JSON.stringify(next) })) {
      $("form").hidden = true;
      toast("Ссылка сохранена");
      setTimeout(() => window.close(), 900);
    }
  };
}
window.addEventListener("storage", (e) => {
  if (e.key === SETTINGS) location.reload();
});
initialize().catch(() => toast("Не удалось получить адрес вкладки."));
