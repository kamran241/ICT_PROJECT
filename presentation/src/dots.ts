/* Dot grid behind the slides. Dots near the mouse grow, take the slide's colour
   and move gently away from the cursor. Change the numbers below to restyle it. */

const GAP = 28; // space between dots (px)
const SIZE = 1.3; // normal dot radius (px)
const GROW = 4.5; // extra radius right under the cursor (px)
const REACH = 180; // how far from the cursor dots react (px)
const PUSH = 14; // how far dots move away from the cursor (px)
const DOT_COLOR = [120, 98, 72]; // normal dot colour (r, g, b), soft brown on cream

let accent = [108, 92, 231];

export function setDotColor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  accent = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function startDots(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  let mouseX = -9999;
  let mouseY = -9999;
  let near = 0; // eases 0 → 1 when the mouse is on the page, so dots settle smoothly

  window.addEventListener('pointermove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
  }, { passive: true });
  document.addEventListener('pointerleave', () => {
    mouseX = mouseY = -9999;
  });

  function resize() {
    const ratio = Math.min(window.devicePixelRatio, 2);
    canvas.width = window.innerWidth * ratio;
    canvas.height = window.innerHeight * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function draw() {
    requestAnimationFrame(draw);
    near += ((mouseX > -9999 ? 1 : 0) - near) * 0.1;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (let y = GAP / 2; y < window.innerHeight; y += GAP) {
      for (let x = GAP / 2; x < window.innerWidth; x += GAP) {
        const dx = x - mouseX;
        const dy = y - mouseY;
        const dist = Math.hypot(dx, dy);
        const k = Math.max(0, 1 - dist / REACH) * near; // 1 under the cursor, 0 far away
        const push = (k * PUSH) / (dist || 1);
        const c = DOT_COLOR.map((v, i) => Math.round(v + (accent[i] - v) * k));
        ctx.fillStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${0.28 + k * 0.6})`;
        ctx.beginPath();
        ctx.arc(x + dx * push, y + dy * push, SIZE + GROW * k * k, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  draw();
}
