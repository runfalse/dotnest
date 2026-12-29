"use strict";
let focusing = false,
  autoFocus = false,
  idleTimer,
  arranging = false,
  layoutDraft,
  layoutFrame;
function focusMode(on, automatic = false) {
  if (on) {
    hidePanels();
    stopSelecting();
    if (reorderMode) setReorderMode(false);
    window.scrollTo(0, 0);
  }
  focusing = on;
  autoFocus = on && automatic;
  document.body.classList.toggle("focused", on);
  $("focusExit").hidden = !on || automatic;
  $("clock").hidden = !on && !state.showClock;
  scheduleLayout();
  if (!on) resetIdle();
}
function resetIdle() {
  clearTimeout(idleTimer);
  if (state.idle && !document.hidden && !focusing)
    idleTimer = setTimeout(() => {
      if (
        arranging ||
        reorderMode ||
        document.querySelector("dialog[open],.modal:not(.hidden),.settings.open,.notes-panel.open") ||
        document.activeElement?.matches("textarea,input,select")
      )
        return resetIdle();
      focusMode(true, true);
    }, state.idle * 60000);
}
function applyWorkspace() {
  document.body.dataset.cards = state.cards;
  document.body.dataset.font = state.typeface;
  document.body.classList.toggle("frosted", state.frosted);
  for (const key of ["parallax", "dayGreeting", "frosted"]) $(key).checked = state[key];
  for (const key of ["idle", "typeface", "cards"]) $(key).value = state[key];
  if (!state.parallax || !motionEnabled()) $("background").style.transform = "";
  resetIdle();
  scheduleLayout();
}
function blocks() {
  return [$("timeBlock"), $("searchBlock"), $("shortcuts"), ...$("widgetDeck").children];
}
function scheduleLayout() {
  cancelAnimationFrame(layoutFrame);
  layoutFrame = requestAnimationFrame(() => {
    const list = blocks();
    for (const el of list) el.style.translate = "";
    if (focusing || innerWidth < 760) return;
    const page = document.querySelector(".page").getBoundingClientRect();
    const layout = arranging ? layoutDraft : state.layout;
    for (const el of list) {
      const pos = layout[el.id];
      if (!pos || el.hidden) continue;
      const r = el.getBoundingClientRect();
      const x = page.left + 14 + Math.max(0, page.width - 28 - r.width) * pos[0];
      const y = page.top + 74 + Math.max(0, page.height - 150 - r.height) * pos[1];
      el.style.translate = x - r.left + "px " + (y - r.top) + "px";
    }
  });
}
function beginLayout() {
  if (innerWidth < 760) return toast("Расширьте окно до 760 пикселей для перемещения");
  hidePanels();
  stopSelecting();
  if (reorderMode) setReorderMode(false);
  layoutDraft = structuredClone(state.layout);
  arranging = true;
  document.body.classList.add("arranging");
  $("layoutTools").hidden = false;
}
function endLayout(commit) {
  arranging = false;
  document.body.classList.remove("arranging");
  $("layoutTools").hidden = true;
  if (commit) {
    state.layout = layoutDraft;
    save();
  }
  scheduleLayout();
}
function dragBlock(e) {
  if (!arranging || e.button !== 0) return;
  const el = blocks().find((block) => block.contains(e.target));
  if (!el) return;
  e.preventDefault();
  e.stopPropagation();
  const start = el.getBoundingClientRect(),
    page = document.querySelector(".page").getBoundingClientRect();
  const dx = e.clientX - start.left,
    dy = e.clientY - start.top;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  el.setPointerCapture(e.pointerId);
  el.classList.add("moving");
  el.onpointermove = (ev) => {
    if (!arranging) return;
    layoutDraft[el.id] = [
      clamp((ev.clientX - dx - page.left - 14) / Math.max(1, page.width - start.width - 28)),
      clamp((ev.clientY - dy - page.top - 74) / Math.max(1, page.height - start.height - 150)),
    ];
    scheduleLayout();
  };
  el.onlostpointercapture = () => {
    el.onpointermove = null;
    el.classList.remove("moving");
  };
}
function drawPresets() {
  const list = $("presetList");
  list.replaceChildren();
  state.presets.forEach(({ name, style }, i) => {
    const row = document.createElement("div");
    row.append(
      actionButton("palette", name, () => {
        Object.assign(state, decodeStyle(style));
        Object.assign(sceneSettings(), { scene: style.scene, useMedia: false });
        $("presets").close();
        if (save()) render();
      }),
      actionButton("download", "Скачать", () =>
        download(
          "dotnest-style.json",
          JSON.stringify({ app: "dotnest-style", name, style }, null, 2),
          "application/json",
        ),
      ),
      actionButton("trash", "Удалить", () => {
        if (confirm("Удалить стиль «" + name + "»?")) {
          state.presets.splice(i, 1);
          save();
          drawPresets();
        }
      }),
    );
    list.append(row);
  });
}
function initWorkspace() {
  initScenes();
  for (const b of document.querySelectorAll("[data-panel]")) b.onclick = () => showPanel(b.dataset.panel);
  for (const key of ["cards", "typeface", "frosted", "parallax", "dayGreeting", "idle"])
    $(key).onchange = (e) => {
      state[key] =
        key === "idle" ? +e.target.value : e.target.type === "checkbox" ? e.target.checked : e.target.value;
      if (save()) {
        applyTheme();
        updateClock();
      }
    };
  $("presetsBtn").onclick = () => {
    drawPresets();
    $("presets").showModal();
  };
  $("presetForm").onsubmit = (e) => {
    e.preventDefault();
    const name = $("presetName").value.trim();
    if (!name) return;
    state.presets.push({
      name,
      style: structuredClone({ ...styleOnly(state), scene: sceneSettings().scene }),
    });
    if (save()) {
      $("presetName").value = "";
      drawPresets();
    }
  };
  $("loadStyle").onclick = () => $("styleFile").click();
  $("styleFile").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 32768) throw Error();
      const data = JSON.parse(await file.text());
      if (
        data.app !== "dotnest-style" ||
        typeof data.name !== "string" ||
        !isRecord(data.style) ||
        !THEMES.includes(data.style.theme)
      )
        throw Error();
      state.presets.push({ name: data.name.slice(0, 40) || "Стиль", style: decodeStyle(data.style) });
      if (save()) drawPresets();
    } catch {
      alert("Выберите JSON-файл стиля Dotnest");
    }
  };
  $("focusBtn").onclick = () => focusMode(true);
  $("focusExit").onclick = () => focusMode(false);
  $("layoutMenu").onclick = $("layoutBtn").onclick = $("editLayout").onclick = beginLayout;
  $("layoutReset").onclick = () => {
    layoutDraft = {};
    scheduleLayout();
  };
  $("layoutDone").onclick = () => endLayout(true);
  $("layoutCancel").onclick = () => endLayout(false);
  document.addEventListener("pointerdown", dragBlock, true);
  document.addEventListener(
    "keydown",
    (e) => {
      if (autoFocus) {
        focusMode(false);
        e.preventDefault();
        return;
      }
      if (focusing && (e.code === "KeyF" || e.key === "Escape")) {
        e.preventDefault();
        focusMode(false);
        return;
      }
      if (arranging && e.key === "Escape") {
        e.preventDefault();
        endLayout(false);
      }
    },
    true,
  );
  for (const ev of ["pointermove", "pointerdown", "wheel", "keydown", "visibilitychange"])
    document.addEventListener(
      ev,
      () => {
        if (autoFocus) focusMode(false);
        else if (state.idle) resetIdle();
      },
      { passive: true },
    );
  const resize = new ResizeObserver(scheduleLayout);
  for (const el of [...blocks(), document.querySelector(".page"), $("widgetDeck")]) resize.observe(el);
  window.addEventListener("resize", scheduleLayout);
}
