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
      if (
        route.request().resourceType() === "image" &&
        /^https:\/\/[^/]+\/(favicon\.ico|apple-touch-icon\.png)$/.test(route.request().url())
      )
        return route.fulfill({ status: 200, contentType: "image/png", body: "" });
      network.push(route.request().url());
      return route.abort();
    });
    const p = browser.pages()[0];
    p.on("pageerror", (err) => errors.push(err.stack));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(10000);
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
    // Simulate the active web tab as headless Brave doesn't expose the toolbar UI.
    const popup = await browser.newPage();
    await popup.addInitScript(() => {
      chrome.tabs.query = async () => [{ title: "Popup", url: "https://popup.example/" }];
    });
    await popup.goto(new URL("popup.html", p.url()).href);
    await popup.click("form button", { timeout: 3000 });
    await p.waitForFunction(() => state.links[0]?.name === "Popup");
    if (!popup.isClosed()) await popup.close();
    await p.evaluate(() => localStorage.clear());
    await p.reload();
    await click("#firstImport");
    await p.fill(
      "#importText",
      "Example https://example.com\nhttps://example.com\nhttps://example.org\njavascript:bad",
    );
    await click("#textImport");
    assert.deepEqual(await names(), ["Example", "example.org"]);
    await click("#pageBtn");
    await click("#pageMenu .create");
    await p.fill("#groupName", "Работа");
    await click("#groupSave");
    assert.deepEqual(await names(), []);
    await p.keyboard.press("Shift+b");
    await p.fill("#groupName", "Проект");
    await click("#groupSave");
    await add("Test", "test.net");
    await click("#boardBtn");
    await click("#boardMenu .group-row:last-of-type .tool");
    await click("#groupRemove");
    assert.deepEqual(await names(), []);
    await click("#menuBtn");
    await click("#recentBtn");
    await click(".trash-row button:first-of-type");
    await click("#doneBtn");
    assert.deepEqual(await names(), ["Test"]);
    await click("#privacyBtn");
    await p.reload();
    assert.deepEqual(await names(), []);
    assert(await p.isVisible("#unhide"));
    assert(!(await p.isVisible("#notesBtn")));
    await p.keyboard.press("Shift+d");
    assert.deepEqual(await names(), ["Test"]);
    await p.keyboard.press("Alt+1");
    assert.deepEqual(await names(), ["Example", "example.org"]);
    await click("#menuBtn");
    await click("#settingsBtn");
    const htmlWait = p.waitForEvent("download");
    await click("#exportHtml");
    const html = fs.readFileSync(await (await htmlWait).path(), "utf8");
    assert(html.includes("<H3>Проект</H3>"));
    await click("#importBtn");
    await p.setInputFiles("#htmlFile", {
      name: "export.html",
      mimeType: "text/html",
      buffer: Buffer.from(html),
    });
    await p.waitForFunction(() => state.links.length === 3);
    await click("#pageBtn");
    await click("#pageMenu .group-row:nth-child(2) .tool");
    await click("#groupRemove");
    await click(".toast-action");
    assert.deepEqual(await names(), ["Test"]);
    await click("#appearanceBtn");
    await click("[data-scene=lake]");
    await click("#closeSettings");
    await p.reload();

    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.waitForFunction(() => playing && elapsed > 0);
    await click("#playBtn");
    assert.equal(await p.evaluate(() => playing), false);
    await click("#playBtn");
    await click("#appearanceBtn");
    const bytes = await p.evaluate(async () => {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 100;
      const ctx = c.getContext("2d");
      const capture = c.captureStream(12);
      const recorder = new MediaRecorder(capture, { mimeType: "video/webm" });
      const data = new Promise(
        (resolve) =>
          (recorder.ondataavailable = async (e) =>
            resolve(Array.from(new Uint8Array(await e.data.arrayBuffer())))),
      );
      recorder.start();
      for (let j = 0; j < 7; j++) {
        ctx.fillStyle = j % 2 ? "red" : "green";
        ctx.fillRect(0, 0, 128, 100);
        await new Promise((resolve) => setTimeout(resolve, 85));
      }
      recorder.stop();
      capture.getTracks().forEach((track) => track.stop());
      return data;
    });
    await p.setInputFiles("#fileInput", {
      name: "motion.webm",
      mimeType: "video/webm",
      buffer: Buffer.from(bytes),
    });
    await p.waitForFunction(() => state.media && !document.querySelector("#film").paused);
    await p.reload();
    await p.waitForFunction(() => !document.querySelector("#film").paused);
    await click("#playBtn");
    assert(
      await p.evaluate(() => document.querySelector("#film").paused && document.querySelector("#film").muted),
    );
    await click("#shuffleBtn");
    await click("#appearanceBtn");
    await click("#returnBgBtn");
    await click("#closeSettings");
    await click("#playBtn");
    await p.waitForFunction(() => state.media && !document.querySelector("#film").paused);
    await click("#appearanceBtn");
    const gif = Buffer.from(
      "47494638396101000100800000000000ffffff21ff0b4e45545343415045322e30030100000021f904000a0000002c000000000100010000020244010021f904000a0000002c00000000010001000002024c01003b",
      "hex",
    );
    await p.setInputFiles("#fileInput", { name: "motion.gif", mimeType: "image/gif", buffer: gif });
    await p.waitForFunction(
      () => state.mediaName === "motion.gif" && document.querySelector("#photo").naturalWidth === 1,
    );
    await click("#closeSettings");
    await click("#playBtn");
    await p.waitForFunction(() => document.querySelector("#photo").src.startsWith("data:image/"));
    await p.emulateMedia({ reducedMotion: "reduce" });
    await click("#menuBtn");
    await click("#settingsBtn");
    await click("#wipeBtn");
    await p.waitForFunction(
      () => typeof state !== "undefined" && !localStorage.length && !state.links.length,
    );
    assert.deepEqual(await names(), []);
    console.log("OK import/export HTML and text, pages, boards, trash, privacy, live canvas, video, reset");
    await p.evaluate(() => {
      localStorage.setItem(
        "minimalNewTab",
        JSON.stringify({ theme: "mono", links: [{ name: "Legacy", url: "https://example.net" }] }),
      );
    });
    await p.reload();
    assert.deepEqual(await names(), ["Legacy"]);
    await p.evaluate(() => localStorage.clear());
    await p.reload();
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
    await click("#appearanceBtn");
    await click("[data-columns='6']");
    await p.setInputFiles("#fileInput", path.join(dir, "icons/icon128.png"));
    await p.waitForFunction(() => state.media && document.querySelector("#photo").naturalWidth > 0);
    await p.reload();
    assert.equal(await p.evaluate(() => state.columns), 6);
    await p.waitForFunction(() => state.media && document.querySelector("#photo").naturalWidth > 0);
    await click("#appearanceBtn");
    await click("#resetBgBtn");
    assert.equal(await p.evaluate(() => state.media), "");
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
      settings: { theme: "minimal", links: examples, userName: "Алекс", showBookmarks: true },
      notes:
        "На сегодня\n\n□ Выбрать фотографии для альбома\n□ Заказать билеты на выходные\n□ Забрать книги из библиотеки",
    });
    await p.waitForFunction(() => state.links.length === 10);
    assert.equal(await p.evaluate(() => state.showBookmarks), false);
    await click("#closeSettings");
    await p.reload();
    await shot("02-links");
    await click("#appearanceBtn");
    await click("[data-scene=lake]");
    await click("#closeSettings");
    await shot("05-lake");
    await click("#appearanceBtn");
    await click("[data-scene=plain]");
    await click("#closeSettings");
    await click("#menuBtn");
    await click("#settingsBtn");
    await shot("03-settings");
    const download = p.waitForEvent("download");
    await click("#exportBtn");
    const file = await download;
    const backup = JSON.parse(fs.readFileSync(await file.path(), "utf8"));
    assert.deepEqual(backup.settings.pages[0].boards[0].links, examples);
    assert(backup.notes.includes("альбома"));
    await importFile({ links: [], bg: "https://example.org/bg.jpg" });
    await p.waitForFunction(() => document.querySelector("#appToast").textContent.includes("Некорректный"));
    assert.deepEqual(
      await names(),
      examples.map((x) => x.name),
    );
    await click("#closeSettings");
    await click("#appearanceBtn");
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
    await click("#appearanceBtn");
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
      "OK wallpaper, settings, backup, optional bookmarks off, tab sync, 75 links, 5 widths, only expected icon requests intercepted",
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
