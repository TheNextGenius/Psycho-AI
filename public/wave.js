// Project a rippled sheet as a cloud of luminous points.
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const pixel = Math.max(2, window.devicePixelRatio);
  canvas.width = w * pixel;
  canvas.height = h * pixel;
  ctx.scale(pixel, pixel);
  const light = document.body.classList.contains('light');
  ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
  const { sin, cos, PI, exp } = Math;
  const cols = Math.max(150, Math.min(340, w / 3.7));
  let seed = 9876;
  const rand = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
  for (let row = 0; row < 94; row++) {
    const v = row / 93;
    const dust = row > 78;
    for (let i = 0; i < cols; i++) {
      const u = i / cols;
      const t = u * 2 * PI;
      const x = w * (u + 0.034 * sin(t * 1.6 + v * 3.2));
      const y = h * (0.52 + (v - 0.45) * 0.31
        + 0.19 * sin(t * 1.56 + 0.6 + v * 2.9)
        + 0.116 * cos(t * 2.65 - 0.95 - 2.2 * v)
        + 0.057 * sin(t * 3.55 + v * 3.7));
      const scatter = dust ? 0.6 : 0.005 + 0.12 * v ** 6;
      const opacity = sin(PI * u) ** 1.45 * (0.36 + rand() * 0.64)
        * (dust ? 0.48 : 0.24 + 0.61 * exp(-(((v - 0.22) * 5) ** 2)) + 0.21 * v);
      ctx.globalAlpha = opacity;
      ctx.fillStyle = light ? '#008b77' : v < 0.35 ? '#5cffce' : '#36c9ba';
      const r = (0.37 + rand() * 0.53) * (w < 600 ? 0.77 : 1);
      ctx.beginPath();
      ctx.arc(x + (rand() - 0.5) * scatter * h, y + (rand() - 0.5) * scatter * h, r, 0, 2 * PI);
      ctx.fill();
    }
  }
}
new ResizeObserver(draw).observe(canvas);
new MutationObserver(draw).observe(document.body, { attributes: true, attributeFilter: ['class'] });
