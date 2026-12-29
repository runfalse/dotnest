"use strict";
let noteIndex = 0,
  calendarOffset = 0,
  widgetTick;
function noteTexts() {
  return [localStorage.getItem(NOTES) || "", ...state.memos];
}
function refreshNotes() {
  if (state.privacy) return;
  const all = noteTexts();
  noteIndex = Math.min(noteIndex, all.length - 1);
  $("noteSelect").replaceChildren(
    ...all.map((text, i) => new Option(text.trim().split("\n")[0].slice(0, 40) || "Заметка " + (i + 1), i)),
  );
  $("noteSelect").value = noteIndex;
  if (notesArea.value !== all[noteIndex]) notesArea.value = all[noteIndex];
  $("deleteNote").disabled = noteIndex === 0 && !all[0];
  if ($("notePreview")) $("notePreview").textContent = all[noteIndex].slice(0, 240) || "Написать заметку…";
}
function saveNote() {
  let ok;
  if (noteIndex) {
    state.memos[noteIndex - 1] = notesArea.value;
    ok = save();
  } else ok = writeLocal({ [NOTES]: notesArea.value });
  if (ok) refreshNotes();
  return ok;
}
function drawCalendar() {
  const today = new Date(),
    date = new Date(today.getFullYear(), today.getMonth() + calendarOffset, 1);
  const length = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const first = (date.getDay() + 6) % 7;
  $("month").textContent = date.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
  $("days").innerHTML =
    "Пн Вт Ср Чт Пт Сб Вс"
      .split(" ")
      .map((d) => "<small>" + d + "</small>")
      .join("") +
    "<i></i>".repeat(first) +
    Array.from(
      { length },
      (_, i) =>
        '<span class="' +
        (!calendarOffset && i + 1 === today.getDate() ? "today" : "") +
        '">' +
        (i + 1) +
        "</span>",
    ).join("");
}
function secondsLeft() {
  const t = state.timer;
  return t.end ? Math.max(0, Math.ceil((t.end - Date.now()) / 1000)) : t.left;
}
function clocks() {
  clearTimeout(widgetTick);
  if (document.hidden || state.privacy || !state.widgets.length) return;
  const now = Date.now();
  if ($("remaining")) {
    const t = secondsLeft();
    $("remaining").textContent = t
      ? [Math.floor(t / 60), t % 60].map((n) => String(n).padStart(2, "0")).join(":")
      : "Готово";
    $("runTimer").textContent = t && state.timer.end ? "Пауза" : "Старт";
  }
  if ($("countdown")) {
    const minutes = Math.ceil((Date.parse(state.event.date) - now) / 60000);
    $("countdown").textContent =
      minutes > 0
        ? [
            Math.floor(minutes / 1440) + " д.",
            (Math.floor(minutes / 60) % 24) + " ч.",
            (minutes % 60) + " мин.",
          ].join(" ")
        : "Событие наступило";
  }
  document.querySelectorAll("time[data-zone]").forEach(
    (el) =>
      (el.textContent = new Date(now).toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: el.dataset.zone,
      })),
  );
  if ($("days") && $("days").dataset.day !== new Date().toDateString()) {
    $("days").dataset.day = new Date().toDateString();
    drawCalendar();
  }
  if ($("weatherValue") && state.city) forecast();
  const interval = $("remaining") && state.timer.end > now ? 1000 : 60000;
  widgetTick = setTimeout(clocks, interval - (now % interval) + 10);
}
function widgetTasks(el) {
  el.insertAdjacentHTML(
    "beforeend",
    '<div id="taskList"></div><form><input placeholder="Новая задача" aria-label="Новая задача" maxlength="180" required><button title="Добавить">' +
      icon("add") +
      "</button></form>",
  );
  state.tasks.forEach((task, i) => {
    const row = document.createElement("div");
    row.innerHTML =
      '<label><input type="checkbox" ' +
      (task.done ? "checked" : "") +
      "><span>" +
      esc(task.name) +
      '</span></label><button title="Удалить">' +
      icon("close") +
      "</button>";
    row.querySelector("input").onchange = (e) => {
      task.done = e.target.checked;
      save();
    };
    row.querySelector("button").onclick = () => {
      state.tasks.splice(i, 1);
      if (save()) renderWidgets();
    };
    $("taskList").append(row);
  });
  el.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const name = e.target.elements[0].value.trim();
    if (!name) return;
    state.tasks.push({ name, done: false });
    if (save()) {
      renderWidgets();
      $("tasks").querySelector("form input").focus();
    }
  };
}
function widgetTimer(el) {
  el.insertAdjacentHTML(
    "beforeend",
    '<strong id="remaining"></strong><div class="widget-row"><select aria-label="Длительность" id="minutes"></select><button id="runTimer"></button><button id="resetTimer" title="Сбросить">' +
      icon("undo") +
      "</button></div>",
  );
  const t = state.timer;
  for (const n of new Set([5, 15, 25, 45, 60, t.duration])) $("minutes").add(new Option(n + " мин", n));
  $("minutes").value = t.duration;
  $("resetTimer").onclick = $("minutes").onchange = () => {
    t.duration = +$("minutes").value;
    t.left = t.duration * 60;
    t.end = 0;
    save();
    clocks();
  };
  $("runTimer").onclick = () => {
    const remaining = secondsLeft();
    if (t.end && remaining) {
      t.left = remaining;
      t.end = 0;
    } else {
      t.left = remaining || t.duration * 60;
      t.end = Date.now() + 1000 * t.left;
    }
    save();
    clocks();
  };
}
function widgetEvent(el, editing = false) {
  const { name, date } = state.event;
  el.insertAdjacentHTML(
    "beforeend",
    date && !editing
      ? '<button id="eventEdit">' +
          esc(name || "Событие") +
          icon("edit") +
          '</button><strong id="countdown"></strong><small>' +
          esc(new Date(date).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" })) +
          "</small>"
      : '<form><input placeholder="Событие" maxlength="60" aria-label="Событие"><input type="datetime-local" required aria-label="Дата"><button>Сохранить</button></form>',
  );
  if (date && !editing)
    $("eventEdit").onclick = () => {
      el.querySelectorAll("button,strong,small").forEach((node) => node.remove());
      widgetEvent(el, true);
      const fields = el.querySelector("form").elements;
      fields[0].value = name;
      fields[1].value = date;
    };
  else
    el.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const fields = e.target.elements;
      state.event = { name: fields[0].value.trim(), date: fields[1].value };
      if (save()) renderWidgets();
    };
}
function widgetZones(el) {
  for (const [i, zone] of state.zones.entries()) {
    const row = document.createElement("div");
    row.className = "widget-row";
    row.innerHTML =
      "<span>" +
      esc(zone.split("/").pop().replaceAll("_", " ")) +
      '</span><time data-zone="' +
      esc(zone) +
      '"></time><button title="Удалить">' +
      icon("close") +
      "</button>";
    row.querySelector("button").onclick = () => {
      state.zones.splice(i, 1);
      if (save()) renderWidgets();
    };
    el.append(row);
  }
  if (state.zones.length >= 8) return;
  el.insertAdjacentHTML(
    "beforeend",
    '<form><select aria-label="Часовой пояс"></select><button title="Добавить">' +
      icon("add") +
      "</button></form>",
  );
  const select = el.querySelector("select");
  for (const zone of Intl.supportedValuesOf("timeZone"))
    if (!state.zones.includes(zone)) select.add(new Option(zone.replaceAll("_", " "), zone));
  el.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    state.zones.push(select.value);
    if (save()) renderWidgets();
  };
}
let weatherCache, weatherRequest, locationRequest;
function weatherSignal(controller) {
  if (AbortSignal.any) return AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]);
  return controller.signal;
}
async function weatherJSON(url, signal) {
  const r = await fetch(url, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
  if (!r.ok) throw Error();
  return r.json();
}
async function forecast() {
  const { lat, lon } = state.city,
    key = lat + "," + lon;
  const out = $("weatherValue");
  if (weatherCache?.key === key && weatherCache.until > Date.now()) {
    out.textContent = weatherCache.text;
    return;
  }
  if (weatherRequest?.key === key) return;
  weatherRequest?.abort();
  const request = (weatherRequest = new AbortController());
  request.key = key;
  try {
    const { current } = await weatherJSON(
      "https://api.open-meteo.com/v1/forecast?latitude=" +
        lat +
        "&longitude=" +
        lon +
        "&current=temperature_2m,weather_code",
      weatherSignal(request),
    );
    if (!Number.isFinite(current?.temperature_2m)) throw Error();
    const c = current.weather_code;
    const desc =
      c === 0
        ? "Ясно"
        : c < 4
          ? "Облачно"
          : c < 50
            ? "Туман"
            : c < 70
              ? "Дождь"
              : c < 80
                ? "Снег"
                : c < 85
                  ? "Ливень"
                  : c < 90
                    ? "Снег"
                    : "Гроза";
    weatherCache = {
      key,
      text: Math.round(current.temperature_2m) + "° · " + desc,
      until: Date.now() + 900000,
    };
  } catch {
    if (!request.signal.aborted) weatherCache = { key, text: "Нет данных", until: Date.now() + 60000 };
  } finally {
    if (request === weatherRequest) {
      weatherRequest = null;
      if ($("weatherValue") && weatherCache?.key === key) $("weatherValue").textContent = weatherCache.text;
    }
  }
}
function widgetWeather(el) {
  el.insertAdjacentHTML(
    "beforeend",
    (state.city
      ? '<div class="widget-row"><span>' +
        esc(state.city.name) +
        '</span><button id="removeCity" title="Убрать город">' +
        icon("close") +
        '</button></div><strong id="weatherValue">…</strong>'
      : "<p>Для прогноза отправим город и его координаты в Open-Meteo.</p>") +
      '<form><input aria-label="Город" placeholder="Город" maxlength="60" required><button title="Найти">' +
      icon("find") +
      '</button></form><small>Данные <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · GeoNames</small>',
  );
  if (state.city)
    $("removeCity").onclick = () => {
      state.city = null;
      weatherCache = null;
      if (save()) renderWidgets();
    };
  el.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const name = e.target.elements[0].value.trim();
    if (!name) return;
    locationRequest?.abort();
    const req = (locationRequest = new AbortController());
    try {
      const data = await weatherJSON(
        "https://geocoding-api.open-meteo.com/v1/search?count=1&language=ru&name=" + encodeURIComponent(name),
        weatherSignal(req),
      );
      if (!el.isConnected || state.privacy) return;
      const city = data.results?.[0];
      if (!Number.isFinite(city?.latitude) || !Number.isFinite(city?.longitude))
        return toast("Город не найден");
      state.city = {
        name: [city.name, city.country_code].join(", ").slice(0, 80),
        lat: city.latitude,
        lon: city.longitude,
      };
      if (save()) renderWidgets();
    } catch {
      if (!req.signal.aborted) toast("Не удалось получить данные о городе");
    }
  };
}
function renderWidgets() {
  const deck = $("widgetDeck");
  locationRequest?.abort();
  if (state.privacy || !state.widgets.includes("weather") || !state.city) {
    weatherRequest?.abort();
    weatherRequest = null;
  }
  deck.replaceChildren();
  deck.hidden = state.privacy || !state.widgets.length;
  for (const input of $("widgetOptions").querySelectorAll("input"))
    input.checked = state.widgets.includes(input.value);
  if (!deck.hidden)
    for (const key of state.widgets) {
      const el = document.createElement("article");
      el.id = key;
      el.className = "widget";
      el.innerHTML = "<h3>" + icon(key) + widgetNames[key] + "</h3>";
      deck.append(el);
      if (key === "notes") {
        el.insertAdjacentHTML("beforeend", '<button id="notePreview"></button>');
        $("notePreview").onclick = () => toggleNotes(true);
        refreshNotes();
      }
      if (key === "tasks") widgetTasks(el);
      if (key === "weather") widgetWeather(el);
      if (key === "timer") widgetTimer(el);
      if (key === "zones") widgetZones(el);
      if (key === "event") widgetEvent(el);
      if (key === "calendar") {
        el.insertAdjacentHTML(
          "beforeend",
          '<div class="widget-row"><button id="prev" title="Назад">‹</button><button id="month" title="Сегодня"></button><button id="next" title="Вперёд">›</button></div><div id="days"></div>',
        );
        for (const [id, n] of [
          ["prev", -1],
          ["month", 0],
          ["next", 1],
        ])
          $(id).onclick = () => {
            calendarOffset = n ? calendarOffset + n : 0;
            drawCalendar();
          };
        drawCalendar();
      }
    }
  clocks();
  scheduleLayout();
}
function initWidgets() {
  $("widgetBtn").onclick = $("widgetMenu").onclick = () => showPanel("widgetsView");
  for (const [key, name] of Object.entries(widgetNames)) {
    const row = document.createElement("label");
    row.className = "switch-row";
    row.innerHTML = icon(key) + "<span>" + name + '</span><input type="checkbox" value="' + key + '">';
    row.querySelector("input").onchange = (e) => {
      state.widgets = state.widgets.filter((id) => id !== key);
      if (e.target.checked) state.widgets.push(key);
      if (save()) renderWidgets();
    };
    $("widgetOptions").append(row);
  }
  $("noteSelect").onchange = (e) => {
    noteIndex = +e.target.value;
    refreshNotes();
    notesArea.focus();
  };
  $("newNote").onclick = () => {
    noteIndex = state.memos.push("");
    if (save()) {
      refreshNotes();
      notesArea.focus();
    }
  };
  $("deleteNote").onclick = () => {
    if (!confirm("Удалить текущую заметку?")) return;
    if (noteIndex) {
      state.memos.splice(noteIndex - 1, 1);
      noteIndex--;
      save();
    } else writeLocal({ [NOTES]: "" });
    refreshNotes();
  };
  document.addEventListener("visibilitychange", clocks);
}
