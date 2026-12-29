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
    const p = browser.pages()[0],
      errors = [],
      requests = [];
    p.on("pageerror", (err) => {
      errors.push(err.message);
      console.error(err.message);
    });
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(12500);
    await browser.route(/^https?:/, (route) => {
      const req = route.request(),
        u = new URL(req.url());
      requests.push(req.url());
      if (process.env.LIVE_VK === "1" && ["vk.com", "vk.ru"].includes(u.hostname)) return route.continue();
      if (u.hostname === "geocoding-api.open-meteo.com")
        return route.fulfill({
          json: { results: [{ name: "Paris", country_code: "FR", latitude: 48.86, longitude: 2.35 }] },
        });
      if (u.hostname === "api.open-meteo.com")
        return route.fulfill({ json: { current: { temperature_2m: 18, weather_code: 0 } } });
      if (
        ["/favicon.ico", "/images/icons/pwa/favicon_32.png"].includes(u.pathname) &&
        ["vk.com", "vk.ru"].includes(u.hostname) &&
        !req.headers().referer
      )
        return route.fulfill({ path: path.join(dir, "icons/icon32.png") });
      errors.push(req.url());
      return route.abort();
    });
    const click = (s) => p.locator(s).click(),
      press = (k) => p.keyboard.press(k);
    const add = async (name, url) => {
      await click((await p.isVisible("#firstLink")) ? "#firstLink" : "#addLinkBtn");
      await p.fill("#linkName", name);
      await p.fill("#linkUrl", url);
      await click("#saveLink");
    };
    await p.goto("chrome://newtab/");
    assert.equal(await p.isVisible("#widgetDeck"), false);
    await p.evaluate(() => {
      localStorage.setItem(
        SETTINGS,
        JSON.stringify({ links: [{ name: "VK", url: "https://vk.com/user?test=1" }], favicons: false }),
      );
    });
    await p.reload();
    await p.waitForSelector(".favicon-img:not(.pending)");
    await add("ВК", "vk.ru");
    await p.waitForFunction(
      () => [...document.querySelectorAll(".favicon-img")].filter((el) => el.naturalWidth > 0).length === 2,
    );
    assert.deepEqual(
      await p.locator(".favicon-img").evaluateAll((els) => els.map((el) => new URL(el.src).hostname)),
      ["vk.com", "vk.ru"],
    );
    assert.equal(await p.evaluate(() => state.favicons), false);
    await click("#appearanceBtn");
    await p.evaluate(() => {
      chrome.permissions.request = async () => {
        throw Error("Test denial");
      };
    });
    await click("#faviconsToggle");
    assert.match(await p.innerText("#appToast"), /Test denial/);
    assert.equal(await p.isChecked("#faviconsToggle"), false);
    await click("#siteIconsToggle");
    await click("#closeSettings");
    const before = requests.length;
    await p.reload();
    assert.equal(await p.locator(".favicon-img").count(), 0);
    await add("Локальная", "127.0.0.1");
    assert.equal(requests.length, before);
    await p.locator(".link").last().click({ button: "right" });
    await click("#context button:first-child");
    await p.setInputFiles("#iconFile", path.join(dir, "icons/icon48.png"));
    await p.waitForSelector("#iconPreview");
    await click("#saveLink");
    await p.reload();
    await p.waitForSelector(".favicon-img:not(.pending)");
    assert.match(await p.locator(".favicon-img").getAttribute("src"), /^data:image\/webp/);
    await p.locator(".link").last().click({ button: "right" });
    await click("#context button:nth-child(2)");
    assert.equal(await p.locator(".link-name").first().innerText(), "Локальная");
    await press("Shift+b");
    await p.fill("#groupName", "Планы");
    await click("#groupSave");
    await click("#commandBtn");
    await p.fill("#commandInput", "Быстрый доступ");
    await press("Enter");
    await click("#boardActions");
    await click("#context button:nth-child(2)");
    await click(".link:nth-child(2) a");
    await click(".link:nth-child(3) a");
    await click("#selection button:nth-child(2)");
    await click("#destinations button");
    assert.equal(await p.locator(".link").count(), 1);
    await click("#editLinksBtn");
    const drag = async (a, b) => {
      const r = await p.locator(a).boundingBox(),
        d = await p.locator(b).boundingBox();
      await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await p.mouse.down();
      await p.mouse.move(d.x + d.width / 2, d.y + d.height / 2, { steps: 10 });
      await p.mouse.up();
    };
    await drag(".link .drag-grip", "#targets button");
    assert.equal(await p.evaluate(() => state.links.length), 0);
    await press("Control+Shift+k");
    await p.fill("#commandInput", "Планы");
    await press("Enter");
    assert.equal(await p.locator(".link").count(), 3);
    console.log("OK legacy VK, denied browser permission, local icon, pin, search, group and drag transfer");
    await press("f");
    assert(await p.isVisible("#focusExit"));
    assert(!(await p.isVisible("#searchInput")));
    await press("Escape");
    await click("#appearanceBtn");
    await click("#ownScene");
    for (const scene of ["rain", "snowfall", "fog", "waves"]) {
      await click('[data-scene="' + scene + '"]');
      assert.deepEqual(await p.evaluate(() => [mode, state.scene, state.theme]), [scene, "plain", "minimal"]);
    }
    await p.selectOption("#cards", "circles");
    await click("#presetsBtn");
    await p.fill("#presetName", "Мой стиль");
    await click("#presetForm button");
    const download = p.waitForEvent("download");
    await click("#presetList button:nth-child(2)");
    const style = JSON.parse(fs.readFileSync(await (await download).path(), "utf8"));
    assert.equal(style.style.cards, "circles");
    assert(!JSON.stringify(style).includes("vk."));
    await press("Escape");
    await click("#doneBtn");
    await p.reload();
    assert.equal(await p.evaluate(() => mode), "waves");
    await click("#widgetBtn");
    const toggle = (k) => click('#widgetOptions input[value="' + k + '"]');
    for (const k of ["tasks", "timer", "calendar"]) await toggle(k);
    await click("#doneBtn");
    await p.fill("#tasks form input", "Продумать маршрут");
    await press("Enter");
    await click("#taskList input");
    await p.fill("#tasks form input", "Забрать билеты");
    await press("Enter");
    await click("#runTimer");
    await p.reload();
    assert.equal(await p.innerText("#runTimer"), "Пауза");
    await click("#runTimer");
    assert(await p.isChecked("#taskList input:first-child >> nth=0"));
    await click("#next");
    assert.equal(await p.locator(".today").count(), 0);
    await click("#month");
    if (process.env.STORE_SCREENSHOTS === "1") {
      await p.evaluate(() => {
        state.links = [];
        render();
      });
      await p.mouse.move(10, 10);
      await p.screenshot({ path: "store/06-widgets.png", animations: "disabled" });
    }
    await click("#widgetBtn");
    for (const k of ["notes", "event", "zones", "weather"]) await toggle(k);
    await click("#doneBtn");
    await click("#notePreview");
    await p.fill("#notesArea", "Первая");
    await click("#newNote");
    await p.fill("#notesArea", "Вторая");
    await p.selectOption("#noteSelect", "0");
    assert.equal(await p.inputValue("#notesArea"), "Первая");
    await click("#closeNotes");
    await p.fill("#event input:first-child", "Поездка");
    await p.fill("#event input[type=datetime-local]", "2099-12-30T12:00");
    await click("#event form button");
    await p.waitForSelector("#countdown");
    await click("#zones form button");
    assert.equal(await p.locator("#zones time").count(), 3);
    assert(!requests.some((r) => r.includes("open-meteo")));
    await p.fill("#weather input", "Paris");
    await click("#weather form button");
    await p.waitForFunction(() => document.querySelector("#weatherValue")?.textContent.includes("18°"));
    await click("#privacyBtn");
    await p.reload();
    assert(!(await p.isVisible("#widgetDeck")));
    assert.equal(requests.filter((r) => r.includes("open-meteo")).length, 2);
    await click("#unhide");
    await click("#menuBtn");
    await click("#layoutMenu");
    await drag("#timeBlock", "#searchBlock");
    await click("#layoutDone");
    await p.reload();
    assert.equal(await p.evaluate(() => state.layout.timeBlock.length), 2);
    assert.equal(await p.evaluate(() => state.memos[0]), "Вторая");
    await p.setViewportSize({ width: 360, height: 700 });
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log("OK focus, per-page scenes, presets, layouts, seven widgets, privacy and opt-in weather");
  } finally {
    await browser.close();
  }
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
