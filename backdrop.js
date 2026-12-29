"use strict";
// Draw the still layers only when the scene, palette or viewport changes.
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let stillKey = "",
  playing = false,
  frame = 0,
  last = 0,
  elapsed = 0;
let width,
  height,
  stars = [],
  tint,
  mode;
const palette = {
  minimal: [210, 4],
  glass: [214, 14],
  mono: [0, 0],
  snow: [213, 20],
  ocean: [199, 68],
  forest: [157, 47],
  rose: [337, 56],
  neon: [172, 80],
  midnight: [231, 66],
  aurora: [263, 62],
};
function paintScene() {
  const canvases = ["sky", "effects", "horizon", "ripples"].map((id) => $(id));
  width = innerWidth;
  height = innerHeight;
  const scale = Math.min(devicePixelRatio, 1.65, 2400 / width);
  const [sky, , front] = canvases.map((c, i) => {
    if (i > 1 && mode !== "lake") {
      c.width = c.height = 1;
      return null;
    }
    c.width = Math.floor(width * scale);
    c.height = Math.floor(height * scale);
    const ctx = c.getContext("2d");
    ctx.scale(scale, scale);
    return ctx;
  });
  let seed = 814;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const [hue, sat] = palette[state.theme];
  const light = state.theme === "snow";
  tint = (v, a = 1, shift = 0) => `hsla(${hue + shift},${sat}%,${light ? 100 - v : v}%,${a})`;
  function glow(ctx, x, y, r, l, opacity, shift = 0) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, tint(l, opacity, shift));
    g.addColorStop(1, tint(l, 0, shift));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const w = width,
    h = height;
  stars = Array.from({ length: Math.min(800, Math.round((w * h) / 1900)) }, () => ({
    x: random(),
    y: random(),
    r: random(),
    s: random() * 7,
  }));
  const gradient = sky.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, tint(mode === "plain" ? 5 : 4));
  gradient.addColorStop(0.71, tint(mode === "lake" ? 25 : mode === "plain" ? 7 : 10));
  gradient.addColorStop(1, tint(3));
  sky.fillStyle = gradient;
  sky.fillRect(0, 0, w, h);
  if (mode === "plain") {
    glow(sky, w * 0.28, 0, h * 0.68, 30, 0.19);
    glow(sky, w * 0.89, h, h * 0.6, 26, 0.14, -40);
  } else {
    glow(sky, w * 0.12, h * 0.52, h * 0.8, 45, 0.24, -45);
    glow(sky, w * 0.93, h * 0.32, h * 0.65, 60, 0.25, 12);
  }
  if (mode === "lake") {
    const x = w * 0.79,
      y = h * 0.265,
      r = Math.min(w, h) * 0.037;
    glow(sky, x, y, r * 9, 85, 0.33);
    glow(sky, x, y, r * 2.7, 95, 0.29);
    sky.fillStyle = tint(97);
    sky.beginPath();
    sky.arc(x, y, r, 0, Math.PI * 2);
    sky.fill();
    // Multiple ridgelines with receding silhouettes.
    for (let layer = 0; layer < 5; layer++) {
      const path = new Path2D();
      path.moveTo(0, h);
      let noise = 0;
      for (let i = 0; i <= w + 2; i += 2) {
        const u = i / w;
        noise = noise * 0.91 + (random() - 0.5) * 0.008;
        const v =
          0.63 +
          layer * 0.065 -
          0.24 * Math.pow(Math.abs(2 * u - 1), 2) +
          0.052 * Math.sin(10 * u + layer * 2) +
          0.025 * Math.cos(23 * u - layer) +
          0.009 * Math.sin(49 * u + layer) +
          noise;
        path.lineTo(i, h * v);
        if (layer > 1) {
          const size = h * (0.001 + random() ** 3 * 0.004 * layer);
          path.lineTo(i + 1, h * v - size);
          path.lineTo(i + 2, h * v);
        }
      }
      path.lineTo(w, h);
      path.closePath();
      front.fillStyle = tint(17 - layer * 3);
      front.fill(path);
    }
    const water = front.createLinearGradient(0, h * 0.785, 0, h);
    water.addColorStop(0, tint(16));
    water.addColorStop(1, tint(3));
    front.fillStyle = water;
    front.fillRect(0, h * 0.785, w, h * 0.22);
    for (let i = 0; i < 2300; i++) {
      const u = random(),
        v = random();
      front.fillStyle = tint(82, 0.02 + random() * 0.07);
      front.fillRect(u * w, (0.785 + v * 0.215) * h, (2 + random() * 30) * (0.4 + v), 0.7);
    }
    for (let side = 0; side < 2; side++) {
      front.save();
      if (side) {
        front.translate(w, 0);
        front.scale(-1, 1);
      }
      front.fillStyle = tint(3);
      for (let i = 0; i < w * 0.39; i += 1) {
        const f = 1 - i / (w * 0.39);
        const y = h * (1.025 - 0.27 * f * f + 0.012 * Math.sin(39 * f));
        front.fillRect(i, y, 2, h - y);
        if (random() < 0.18) {
          const ht = h * (0.016 + random() * 0.19) * f * f;
          for (let j = 0; j < 20; j++) {
            const a = ht * j * 0.009;
            front.beginPath();
            front.moveTo(i, y - ht + ht * j * 0.044);
            front.lineTo(i - a * random(), y - ht + ht * (0.19 + j * 0.044));
            front.lineTo(i + a * random(), y - ht + ht * (0.19 + j * 0.044));
            front.fill();
          }
        }
      }
      front.restore();
    }
  }
}
function tick(time = 0) {
  const ctx = $("effects").getContext("2d"),
    w = width,
    h = height;
  if (playing) frame = requestAnimationFrame(tick);
  if (time && last && time - last < (mode === "plain" ? 80 : 41)) return;
  if (last && time) elapsed += (Math.min(100, time - last) * state.speed) / 100000;
  last = time;
  const t = elapsed;
  ctx.clearRect(0, 0, w, h);
  if (drawWeatherScene(ctx, w, h, t)) return;
  if (mode === "silk") {
    for (let i = 0; i < 64; i++) {
      const f = i / 64;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let x = 0; x < w + 10; x += 8) {
        let u = x / w;
        let y =
          0.46 +
          0.2 * Math.sin(u * 6 + t * 0.21 + f * 1.6) +
          0.13 * Math.cos(u * 4 - t * 0.15 + f * 3.1) +
          f * 0.3;
        ctx.lineTo(x, y * h);
      }
      ctx.strokeStyle = tint(75, 0.13 * (1 - f) + 0.016, 70 * f - 35);
      ctx.stroke();
    }
  }
  const count = Math.floor(((stars.length * state.density) / 100) * (mode === "plain" ? 0.22 : 1));
  for (let i = 0; i < count; i++) {
    const point = stars[i],
      k = point.r;
    const a = 0.5 + 0.5 * Math.sin(t * (0.45 + k * 0.7) + point.s);
    const x = point.x * w + Math.sin(point.s + t * 0.19) * 10;
    let y = point.y * h;
    if (mode === "plain" || mode === "silk") y = (((y - t * (1 + k * 4)) % h) + h) % h;
    const size = 0.25 + k * k * (mode === "space" ? 1.5 : 1);
    ctx.fillStyle = tint(95, (mode === "plain" ? 0.22 : 0.78) * (0.12 + a * 0.88));
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    if (mode === "space" && k > 0.96) {
      ctx.fillRect(x - 4, y - 0.32, 8, 0.64);
      ctx.fillRect(x - 0.32, y - 4, 0.64, 8);
    }
  }
  if (mode === "lake") {
    // Reflections are on a transparent overlay above the water.
    const ripples = $("ripples").getContext("2d");
    ripples.clearRect(0, 0, w, h);
    for (let i = 0; i < 75; i++) {
      const f = i / 75;
      const x = 0.79 * w + Math.sin(t * 1.2 + i * 34) * (0.02 + f * 0.08) * w;
      ripples.fillStyle = tint(95, 0.42 * (1 - f) * (0.6 + 0.4 * Math.sin(t * 1.4 + i)));
      ripples.fillRect(x, (0.786 + 0.104 * f) * h, (0.006 + 0.012 * f) * w, 0.9);
    }
  }
}
function motionEnabled() {
  return state.animateBg && !motion.matches && !document.hidden;
}
function refreshScene() {
  cancelAnimationFrame(frame);
  last = 0;
  $("ownScene").checked = !!currentPage(state).scene;
  const custom = !state.privacy && sceneSettings().useMedia && (sceneSettings().media || sceneSettings().bg);
  $("returnBgBtn").hidden = !!custom || !(sceneSettings().media || sceneSettings().bg);
  $("motionHint").hidden = !motion.matches;
  $("densityRange").closest("label").hidden = !!custom;
  $("speedRange").closest("label").hidden = !!custom && !/\.(webm|mp4)$/i.test(sceneSettings().mediaName);
  mode = custom ? "custom" : sceneSettings().scene;
  const moving = motionEnabled();
  playing = !!(!custom && moving && (mode === "lake" || mode === "silk" || state.density));
  const key = [mode, state.theme, innerWidth, innerHeight].join();
  if (stillKey !== key) {
    if (stillKey && !motion.matches && state.animateBg)
      $("background").animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 420 });
    stillKey = key;
    if (!custom) paintScene();
    for (const id of ["sky", "effects", "horizon", "ripples"]) {
      $(id).hidden = !!custom || (mode !== "lake" && (id === "horizon" || id === "ripples"));
      if (custom) $(id).width = $(id).height = 1;
    }
  }
  if (!custom) tick();
  syncMedia(custom, moving);
  $("sceneName").textContent = custom ? "Свой фон" : SCENES[mode];
  $("mediaHint").textContent =
    sceneSettings().mediaName ||
    "PNG, JPG, GIF, WebP, AVIF, MP4 или WebM до 80 МБ. Видео воспроизводится без звука.";
  $("playBtn").innerHTML = icon(state.animateBg ? "pause" : "play");
  $("playBtn").title = state.animateBg ? "Приостановить фон" : "Включить анимацию";
  $("playBtn").setAttribute("aria-label", $("playBtn").title);
  $("playBtn").disabled = motion.matches;
  $("animToggle").disabled = motion.matches;
  $("animToggle").checked = state.animateBg && !motion.matches;
  $("playBtn").hidden = !!custom && !/\.(webm|mp4|gif|webp|avif)$/i.test(sceneSettings().mediaName);
  $("background").style.filter = "blur(" + state.blur + "px)";
  $("background").style.setProperty("--bleed", -state.blur * 2 + "px");
  for (const key of ["speed", "density"]) {
    $(key + "Range").value = state[key];
    $(key + "Value").textContent = state[key] + "%";
  }
  document
    .querySelectorAll("[data-scene]")
    .forEach((b) => b.classList.toggle("active", !custom && b.dataset.scene === mode));
}

let database;
function mediaStore(method, id, value) {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("dotnest-media", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("wallpapers");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database.then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction("wallpapers", method === "get" ? "readonly" : "readwrite");
        const store = tx.objectStore("wallpapers");
        const request =
          method === "clear" ? store.clear() : method === "put" ? store.put(value, id) : store[method](id);
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
      }),
  );
}
const clearMedia = () => mediaStore("clear");
// Release page wallpapers only after committing deletion of the last reference, including trash.
let savedWallpapers = new Set();
function rememberWallpapers() {
  savedWallpapers = new Set(
    [...state.pages, ...state.trash.filter((t) => t.type === "page").map((t) => t.value)]
      .map((pg) => pg.media)
      .filter(Boolean),
  );
}
function pruneWallpapers() {
  const previous = savedWallpapers;
  rememberWallpapers();
  for (const id of previous)
    if (!savedWallpapers.has(id) && state.media !== id)
      mediaStore("delete", id).catch(() => toast("Не удалось удалить старый фон"));
}
let mediaKey = "",
  url = "",
  poster = "",
  videoMode = false;
function controlMedia(show) {
  const video = $("film"),
    photo = $("photo");
  video.hidden = !(videoMode && show && url);
  photo.hidden = !video.hidden || !(poster || url);
  if (video.hidden) video.pause();
  else {
    video.muted = true;
    video.playbackRate = state.speed / 100;
    video.play().catch(() => {
      if (!video.hidden) {
        video.hidden = true;
        photo.hidden = false;
        toast("Не удалось воспроизвести видео");
      }
    });
  }
  const source = !videoMode && show && url ? url : poster;
  if (source && photo.getAttribute("src") !== source) photo.src = source;
}
async function syncMedia(key, show) {
  if (key === mediaKey) return controlMedia(show);
  mediaKey = key;
  if (url) URL.revokeObjectURL(url);
  url = "";
  poster = "";
  videoMode = false;
  $("film").pause();
  $("film").removeAttribute("src");
  $("film").load();
  $("photo").removeAttribute("src");
  controlMedia(false);
  if (!key) return;
  if (sceneSettings().bg && !sceneSettings().media) {
    poster = sceneSettings().bg;
    controlMedia(false);
    return;
  }
  try {
    const record = await mediaStore("get", key);
    if (mediaKey !== key) return;
    if (!record) throw Error();
    poster = record.poster;
    videoMode = record.file.type.startsWith("video/");
    url = URL.createObjectURL(record.file);
    if (videoMode) $("film").src = url;
    controlMedia(motionEnabled());
  } catch {
    toast("Фон недоступен. Выберите файл заново");
  }
}
async function uploadMedia(file) {
  const target = sceneSettings();
  if (!file) return;
  if (
    file.size > 80 * 1024 * 1024 ||
    !/^((image\/(png|avif|jpeg|gif|webp))|(video\/(mp4|webm)))$/.test(file.type)
  )
    return toast("Неподдерживаемый формат или размер больше 80 МБ");
  const source = URL.createObjectURL(file),
    isVideo = file.type.startsWith("video/");
  const node = isVideo ? document.createElement("video") : new Image();
  $("uploadBtn").disabled = true;
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("timeout")), 15000);
      node[isVideo ? "onloadeddata" : "onload"] = () => {
        clearTimeout(timer);
        resolve();
      };
      node.onerror = () => {
        clearTimeout(timer);
        reject(Error("media"));
      };
      node.muted = true;
      node.src = source;
    });
    const w = isVideo ? node.videoWidth : node.naturalWidth,
      h = isVideo ? node.videoHeight : node.naturalHeight;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1920 / Math.max(w, h));
    canvas.width = Math.max(1, w * scale);
    canvas.height = Math.max(1, h * scale);
    canvas.getContext("2d").drawImage(node, 0, 0, canvas.width, canvas.height);
    const poster = canvas.toDataURL("image/webp", 0.87);
    const id = crypto.randomUUID();
    await mediaStore("put", id, { file, poster });
    if (target !== sceneSettings()) {
      await mediaStore("delete", id);
      return toast("Страница изменилась. Выберите файл ещё раз");
    }
    const old = target.media;
    sceneSettings().media = id;
    sceneSettings().useMedia = true;
    sceneSettings().mediaName = file.name.slice(0, 120);
    sceneSettings().bg = "";
    if (save()) {
      refreshScene();
      if (old) await mediaStore("delete", old);
    } else await mediaStore("delete", id);
  } catch {
    toast("Не удалось сохранить фон. Проверьте формат и свободное место.", { duration: 4200 });
  } finally {
    URL.revokeObjectURL(source);
    $("uploadBtn").disabled = false;
  }
}
function selectScene(key) {
  sceneSettings().scene = key;
  sceneSettings().useMedia = false;
  if (save()) refreshScene();
}
function initScene() {
  for (const [key, name] of Object.entries(SCENES)) {
    const btn = document.createElement("button");
    btn.className = "theme-card";
    btn.dataset.scene = key;
    btn.innerHTML = "<i></i><span>" + name + "</span>";
    btn.onclick = () => selectScene(key);
    $("sceneOptions").append(btn);
  }
  for (const key of ["speed", "density"])
    $(key + "Range").oninput = (e) => {
      state[key] = +e.target.value;
      save();
      refreshScene();
    };
  $("uploadBtn").onclick = () => $("fileInput").click();
  $("fileInput").onchange = (e) => {
    uploadMedia(e.target.files[0]);
    e.target.value = "";
  };
  $("returnBgBtn").onclick = () => {
    sceneSettings().useMedia = true;
    if (save()) refreshScene();
  };
  $("resetBgBtn").onclick = () => {
    const old = sceneSettings().media;
    if ((old || sceneSettings().bg) && !confirm("Удалить загруженный фон и вернуть минималистичную сцену?"))
      return;
    Object.assign(sceneSettings(), { scene: "plain", media: "", mediaName: "", bg: "", useMedia: true });
    if (save()) {
      refreshScene();
      if (old) mediaStore("delete", old).catch(() => toast("Не удалось очистить файл"));
    }
  };
  $("playBtn").onclick = () => {
    state.animateBg = !state.animateBg;
    save();
    applyTheme();
  };
  $("shuffleBtn").onclick = () => {
    const scenes = Object.keys(SCENES);
    selectScene(scenes[(scenes.indexOf(sceneSettings().scene) + 1) % scenes.length]);
  };
  window.addEventListener("resize", refreshScene);
  motion.addEventListener("change", refreshScene);
  document.addEventListener("visibilitychange", refreshScene);
}
