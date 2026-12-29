// Run from the repository root with playwright-core installed.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

async function test() {
  const dir = path.resolve(process.argv[2] || ".");
  const browser = await chromium.launchPersistentContext("", {
    executablePath:
      process.env.BRAVE_PATH || "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
    headless: true,
    args: [
      "--headless=new",
      "--disable-extensions-except=" + dir,
      "--load-extension=" + dir,
      "--no-first-run",
    ],
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  try {
    const errors = [],
      network = [];
    browser.on("pageerror", (err) => errors.push(err.stack));
    await browser.route(/^https?:/, (route) => {
      network.push(route.request().url());
      return route.abort();
    });
    const p = browser.pages()[0];
    p.on("pageerror", (err) => errors.push(err.stack));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(4000);
    const click = (selector) => p.locator(selector).click();
    const names = () => p.locator(".link-name").allTextContents();
    const shot = async (name) => {
      if (process.env.STORE_SCREENSHOTS === "1") {
        await p.mouse.move(10, 10);
        await p.screenshot({ path: "store/" + name + ".png", animations: "disabled" });
      }
    };
    const importFile = (data) =>
      p.setInputFiles("#importInput", {
        name: "settings.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      });
    const add = async (name, url) => {
      await click((await names()).length ? "#addLinkBtn" : "#firstLink");
      await p.fill("#linkName", name);
      await p.fill("#linkUrl", url);
      await click("#saveLink");
    };
    const remove = async (index) => {
      const card = p.locator(".link").nth(index);
      await card.hover();
      await card.locator(".link-edit").click();
      await click("#deleteLink");
    };
    await p.goto("chrome://newtab/");
    assert.match(p.url(), /^chrome-extension:.*\/newtab.html$/);
    assert.deepEqual(await names(), []);
    assert.deepEqual(
      await p.evaluate(() => [typeof chrome.search.query, typeof chrome.bookmarks, localStorage.length]),
      ["function", "undefined", 0],
    );
    await shot("01-start");
    await p.focus("#firstLink");
    await p.keyboard.press("n");
    await p.keyboard.type("Quick note");
    await p.reload();
    assert.equal(await p.inputValue("#notesArea"), "Quick note");
    await click("#searchInput");
    await p.keyboard.press("Enter");
    assert.equal(await p.locator(".suggestion").count(), 0);
    await add("Invalid", "javascript:alert(1)");
    assert(await p.isVisible("#linkModal"));
    await click("#cancelLink");
    await add("One", "one.example");
    await add("Two", "two.example");
    await add("Three", "three.example");
    await remove(1);
    assert.deepEqual(await names(), ["One", "Three"]);
    await click(".toast-action");
    assert.deepEqual(await names(), ["One", "Two", "Three"]);
    await click("#editLinksBtn");
    const drag = await p.locator(".drag-grip").first().boundingBox(),
      dest = await p.locator(".link").last().boundingBox();
    await p.mouse.move(drag.x + 8, drag.y + 16);
    await p.mouse.down();
    await p.mouse.move(dest.x + dest.width - 10, dest.y + 22, { steps: 10 });
    await p.mouse.up();
    await p.reload();
    assert.deepEqual(await names(), ["Two", "Three", "One"]);
    await click("#editLinksBtn");
    await click("#bulkEditBtn");
    for (let i = 0; i < 3; i++) await p.locator(".editor-remove").first().click();
    await click("#saveAllLinks");
    await p.reload();
    assert.deepEqual(await names(), []);
    await add("Test", "example.org");
    await remove(0);
    await p.reload();
    assert.deepEqual(await names(), []);
    console.log("OK clean install, notes, empty search, URL validation, drag, undo, bulk and last deletion");
    await click("#settingsBtn");
    await click("[data-columns='6']");
    await p.setInputFiles("#fileInput", path.join(dir, "icons/icon128.png"));
    await p.waitForFunction(() => state.bg.startsWith("data:image/webp"));
    await p.reload();
    assert.equal(await p.evaluate(() => state.columns), 6);
    assert.match(await p.evaluate(() => state.bg), /^data:image/);
    await click("#settingsBtn");
    await click("#resetBgBtn");
    assert.equal(await p.evaluate(() => state.bg), "");
    await click("#resetBtn");
    assert.equal(await p.evaluate(() => state.columns), 5);
    const examples = [
      ["Википедия", "https://ru.wikipedia.org/"],
      ["Карты", "https://openstreetmap.org/"],
      ["Почта", "https://mail.google.com/"],
      ["Календарь", "https://calendar.google.com/"],
      ["GitHub", "https://github.com/"],
      ["Музыка", "https://music.yandex.ru/"],
      ["Диск", "https://drive.google.com/"],
      ["Книги", "https://openlibrary.org/"],
      ["Figma", "https://figma.com/"],
      ["Погода", "https://meteoinfo.ru/"],
    ].map(([name, url]) => ({ name, url }));
    await importFile({
      settings: { theme: "aurora", links: examples, userName: "Алекс", showBookmarks: true },
      notes:
        "На сегодня\n\n□ Выбрать фотографии для альбома\n□ Заказать билеты на выходные\n□ Забрать книги из библиотеки",
    });
    await p.waitForFunction(() => state.links.length === 10);
    assert.equal(await p.evaluate(() => state.showBookmarks), false);
    await click("#closeSettings");
    await p.reload();
    await shot("02-links");
    await click("#settingsBtn");
    await shot("03-settings");
    const download = p.waitForEvent("download");
    await click("#exportBtn");
    const file = await download;
    const backup = JSON.parse(fs.readFileSync(await file.path(), "utf8"));
    assert.deepEqual(backup.settings.links, examples);
    assert(backup.notes.includes("альбома"));
    await importFile({ links: [], bg: "https://example.org/bg.jpg" });
    await p.waitForFunction(() => document.querySelector("#appToast").textContent.includes("Некорректный"));
    assert.deepEqual(
      await names(),
      examples.map((x) => x.name),
    );
    await click("[data-theme=snow]");
    await click("#closeSettings");
    await p.reload();
    await click("#notesBtn");
    await shot("04-notes");
    await p.keyboard.press("Escape");
    const other = await browser.newPage();
    await other.goto("chrome://newtab/");
    await click("#notesBtn");
    await p.fill("#notesArea", "Shared");
    await click("#closeNotes");
    await other.waitForFunction(() => document.querySelector("#notesArea").value === "Shared");
    await click("#settingsBtn");
    await click("#secondsToggle");
    await click("#formatToggle");
    await other.waitForFunction(() => state.seconds === true && !state.format24);
    await other.close();
    await importFile({
      links: Array.from({ length: 75 }, (_, i) => ({ name: "Site " + i, url: "https://example.org/" + i })),
      theme: "bad class",
      columns: 99,
      seconds: true,
      format24: false,
      clockScale: 125,
    });
    await p.waitForFunction(() => state.links.length === 75);
    await click("#closeSettings");
    await p.reload();
    for (const width of [320, 440, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 520 });
      await p.locator(".link").last().scrollIntoViewIfNeeded();
      const layout = await p.evaluate(() => [
        document.body.scrollWidth <= innerWidth,
        document.querySelector(".link:last-child").getBoundingClientRect().bottom <= innerHeight + 1,
        document.querySelector("#clock").getBoundingClientRect().width <= innerWidth,
      ]);
      assert.deepEqual(layout, [true, true, true], "layout at " + width + " " + layout);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    console.log(
      "OK wallpaper, settings, backup, optional bookmarks off, tab sync, 75 links, 5 widths, zero external requests",
    );
    await p.fill("#searchInput", "minimal tab test");
    await p.keyboard.press("Enter");
    await p.waitForURL(/^https?:/, { waitUntil: "commit", timeout: 2500 }).catch(() => {});
    assert(
      network.some((url) => url.includes("minimal") && url.includes("test")),
      "Search request missing: " + network,
    );
    console.log("OK search via browser, intercepted before network");
  } finally {
    await browser.close();
  }
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
