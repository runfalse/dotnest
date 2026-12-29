"use strict";
function sceneSettings() {
  const pg = currentPage(state);
  return pg.scene ? pg : state;
}
function drawWeatherScene(ctx, w, h, t) {
  const density = state.density / 100;
  if (mode === "rain" || mode === "snowfall") {
    const snow = mode === "snowfall";
    for (let i = 0; i < stars.length * density; i++) {
      const { x, y, r, s } = stars[i];
      let cx = x * w,
        cy = y * h;
      if (snow) {
        cx += Math.sin(t * 0.55 + s) * 24 * r;
        cy = ((cy + t * (8 + 25 * r)) % (h + 6)) - 3;
        ctx.fillStyle = tint(97, 0.22 + r * 0.48);
        ctx.beginPath();
        ctx.arc(cx, cy, 0.65 + r * r * 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (i % 3 === 0) {
        cy = ((cy + t * (150 + 220 * r)) % (h + 24)) - 12;
        ctx.strokeStyle = tint(85, 0.08 + r * 0.12);
        ctx.lineWidth = 0.5 + r;
        ctx.beginPath();
        ctx.moveTo(cx + 2, cy - 12);
        ctx.lineTo(cx, cy);
        ctx.stroke();
      } else {
        const phase = t * 0.3 + s;
        cy = (cy + t * 1.6 + Math.pow(Math.max(0, Math.sin(phase)), 12) * 15 * r) % h;
        const size = 0.6 + 2.7 * r * r;
        ctx.fillStyle = tint(4, 0.4);
        ctx.beginPath();
        ctx.ellipse(cx, cy, size, size * 1.35, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = tint(90, 0.12 + 0.28 * r);
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(cx, cy, size, 0, 2.4);
        ctx.stroke();
      }
    }
  } else if (mode === "fog") {
    for (let i = 0; i < 12 * density; i++) {
      const p = stars[i];
      if (!p) break;
      const x = (p.x + 0.25 * Math.sin(t * 0.11 + p.s)) * w,
        y = (0.2 + p.y * 0.85 + 0.09 * Math.sin(t * 0.15 + i)) * h,
        r = (0.32 + p.r * 0.25) * w;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, tint(83, 0.14));
      g.addColorStop(1, tint(83, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  } else if (mode === "waves") {
    const layers = Math.ceil(16 * density);
    for (let i = 0; i < layers; i++) {
      const top = h * (0.41 + (i * 0.52) / layers);
      ctx.beginPath();
      for (let x = -8; x < w + 10; x += 8) {
        const u = x / w;
        ctx.lineTo(
          x,
          top +
            h *
              (0.081 * Math.sin(6 * u + t * 0.36 + i * 0.17) + 0.038 * Math.cos(11 * u - t * 0.25 + i * 0.3)),
        );
      }
      const g = ctx.createLinearGradient(0, top - h * 0.11, 0, top + h * 0.16);
      g.addColorStop(0, tint(16));
      g.addColorStop(1, tint(2));
      ctx.fillStyle = g;
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tint(90, 0.1);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  } else return false;
  return true;
}
function initScenes() {
  $("ownScene").onchange = (e) => {
    const pg = currentPage(state);
    if (e.target.checked) pg.scene = state.scene;
    else delete pg.scene;
    if (save()) refreshScene();
  };
  document.addEventListener("pointermove", (e) => {
    if (!state.parallax || !motionEnabled() || arranging) return;
    $("background").style.transform =
      "scale(1.045) translate(" +
      (0.5 - e.clientX / innerWidth) * 2 +
      "%," +
      (0.5 - e.clientY / innerHeight) * 2 +
      "%)";
  });
}
