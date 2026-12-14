import * as THREE from 'three';

/**
 * One animated 3D scene per slide.
 *
 * `update(u, t)` is a pure function of `u` (the step being explained: 0 → number of steps,
 * fractional while a step animates) and `t` (seconds, for idle spinning). Because it only
 * depends on u, jumping to a step or replaying the loop always draws the right picture.
 */
export type SceneHandle = {
  group: THREE.Group;
  update: (u: number, t: number) => void;
};

export type SceneName =
  | 'overview'
  | 'upload'
  | 'chunk'
  | 'embeddings'
  | 'retrieve'
  | 'generate'
  | 'memory'
  | 'boundaries'
  | 'ragIdea'
  | 'rag'
  | 'stt'
  | 'sttIdea'
  | 'sttParts'
  | 'tts'
  | 'ttsIdea'
  | 'ttsSteps'
  | 'studyPlan'
  | 'studyTutor';

/* ------------------------------------------------------------------ helpers */

const GREEN = '#178a5c';
const RED = '#d23b3b';
const PAPER = '#ffffff';
const INK = '#2b2433'; // dark text and lines on the cream page

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
/** Eased 0 → 1 while u moves from a to b. */
const seg = (u: number, a: number, b: number) => smooth((u - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const mix = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);

/** Seeded random numbers, so every replay looks identical. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fade an object and everything inside it (alpha 0 hides it). */
function fade(obj: THREE.Object3D, alpha: number) {
  obj.visible = alpha > 0.01;
  obj.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    (Array.isArray(m) ? m : [m]).forEach((mat) => {
      if (mat.userData.base === undefined) mat.userData.base = mat.opacity;
      mat.transparent = true;
      mat.opacity = mat.userData.base * alpha;
    });
  });
}

function tint(obj: THREE.Mesh, color: THREE.ColorRepresentation) {
  const mat = obj.material as THREE.MeshStandardMaterial;
  mat.color.set(color);
  if (mat.emissive) mat.emissive.set(color);
}

function glow(color: THREE.ColorRepresentation, opacity = 1, emissive = 0.45) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: emissive,
    roughness: 0.35,
    metalness: 0.1,
    transparent: true,
    opacity,
  });
}

function box(w: number, h: number, d: number, color: THREE.ColorRepresentation, opacity = 1) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow(color, opacity));
}

function orb(color: THREE.ColorRepresentation, r = 0.07, emissive = 0.9) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), glow(color, 1, emissive));
}

/** Text that always faces the camera. `size` is the text height in scene units. */
function label(
  text: string,
  opts: { size?: number; color?: string; bg?: string; bold?: boolean } = {},
) {
  const size = (opts.size ?? 0.17) * 1.2; // 1.2 = readable on a projector
  const px = 64;
  const font = `${opts.bold ? 700 : 500} ${px}px "DM Sans", "Segoe UI", sans-serif`;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  const padX = opts.bg ? px * 0.5 : 6;
  const w = Math.ceil(ctx.measureText(text).width + padX * 2);
  const h = Math.ceil(px * (opts.bg ? 1.6 : 1.35));
  canvas.width = w;
  canvas.height = h;
  ctx.font = font;
  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, h * 0.32);
    ctx.fill();
  }
  ctx.fillStyle = opts.color ?? (opts.bg ? '#ffffff' : INK);
  ctx.textBaseline = 'middle';
  ctx.fillText(text, padX, h / 2 + 3);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false }),
  );
  sprite.renderOrder = 10; // labels draw on top of the 3D shapes
  sprite.scale.set((size * w) / h, size * (opts.bg ? 1.6 / 1.35 : 1), 1);
  sprite.userData.baseScale = sprite.scale.clone();
  return sprite;
}

/** A sheet of paper with grey "text lines" (`userData.bars`). */
function paper(w: number, h: number, lines: number, lineColor: THREE.ColorRepresentation = '#8f86b8') {
  const group = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), glow(PAPER, 1, 0.08));
  group.add(sheet);
  const bars: THREE.Mesh[] = [];
  for (let i = 0; i < lines; i += 1) {
    const lw = w * 0.72 * (i === lines - 1 ? 0.55 : i % 3 === 2 ? 0.82 : 1);
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(lw, h * 0.045, 0.01),
      new THREE.MeshBasicMaterial({ color: lineColor, transparent: true }),
    );
    bar.position.set(-w * 0.36 + lw / 2, h * 0.36 - (i * h * 0.72) / Math.max(1, lines - 1), 0.016);
    group.add(bar);
    bars.push(bar);
  }
  group.userData.sheet = sheet;
  group.userData.bars = bars;
  return group;
}

/** The classic "database" icon: stacked discs (`userData.discs`). */
function database(color: THREE.ColorRepresentation, r = 0.45, discs = 3) {
  const group = new THREE.Group();
  const list: THREE.Mesh[] = [];
  for (let i = 0; i < discs; i += 1) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.2, 40), glow(color, 0.85, 0.35));
    disc.position.y = i * 0.26;
    disc.rotation.x = 0.28;
    group.add(disc);
    list.push(disc);
  }
  group.userData.discs = list;
  return group;
}

/** The AI model: a spinning wireframe crystal around a glowing core. */
function llmCore(color: THREE.ColorRepresentation, r = 0.5) {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(r, 1),
    new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.7 }),
  );
  const heart = orb(color, r * 0.42, 1.2);
  group.add(shell, heart);
  group.userData.shell = shell;
  group.userData.heart = heart;
  return group;
}

/** Outline box for a "window" or "server". */
function frame(w: number, h: number, color: THREE.ColorRepresentation, fill = 0.07) {
  const group = new THREE.Group();
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: fill, depthWrite: false }),
  );
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h)),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8 }),
  );
  group.add(back, edges);
  return group;
}

let dotTexture: THREE.Texture | null = null;
function roundDot() {
  if (dotTexture) return dotTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.55, 'rgba(255,255,255,0.9)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  dotTexture = new THREE.CanvasTexture(canvas);
  dotTexture.userData.shared = true; // reused by every scene, never disposed
  return dotTexture;
}

/** A cloud of dots = many stored chunk vectors. */
function pointCloud(positions: THREE.Vector3[], color: THREE.ColorRepresentation, size = 0.08, opacity = 0.6) {
  const geometry = new THREE.BufferGeometry().setFromPoints(positions);
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color,
      size,
      map: roundDot(),
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
}

function randomBall(count: number, radius: number, seed: number, avoid?: { at: THREE.Vector3; r: number }) {
  const random = rng(seed);
  const points: THREE.Vector3[] = [];
  while (points.length < count) {
    const p = v(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
    if (p.length() > 1) continue;
    p.multiplyScalar(radius);
    if (avoid && p.distanceTo(avoid.at) < avoid.r) continue;
    points.push(p);
  }
  return points;
}

/** A thick line (WebGL lines are always 1px) that can grow from a to b. */
const UP = v(0, 1, 0);
function beam(color: THREE.ColorRepresentation, radius = 0.014, opacity = 0.9) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 8),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity }),
  );
  mesh.userData.radius = radius;
  return mesh;
}
function setBeam(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const dir = b.clone().sub(a);
  const length = dir.length();
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  if (length > 1e-6) mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  const r = mesh.userData.radius as number;
  mesh.scale.set(r, Math.max(length, 1e-4), r);
}

/** Grow or shrink an object; labels keep their width-to-height shape. */
function resize(obj: THREE.Object3D, k: number) {
  const base = obj.userData.baseScale as THREE.Vector3 | undefined;
  if (base) obj.scale.copy(base).multiplyScalar(k);
  else obj.scale.setScalar(k);
}

function add(group: THREE.Object3D, obj: THREE.Object3D, at?: THREE.Vector3) {
  if (at) obj.position.copy(at);
  group.add(obj);
  return obj;
}

/* ------------------------------------------------------------------ scenes */

/** Cover: the whole RAG pipeline, one station per step. */
function overviewScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const P = [v(-1.3, 1.75), v(1.3, 0.88), v(-1.3, 0), v(1.3, -0.88), v(-1.3, -1.76)];

  const doc = paper(0.5, 0.66, 5);
  const chunks = new THREE.Group();
  ['#1f9e85', '#d9733f', '#c4487f'].forEach((c, i) => {
    add(chunks, box(0.56, 0.14, 0.08, c), v((i - 1) * 0.07, (1 - i) * 0.2, 0));
  });
  const cloud = pointCloud(randomBall(45, 0.42, 3), accent, 0.09, 0.9);
  const core = llmCore(accent, 0.36);
  const db = database(accent, 0.3, 3);
  db.children.forEach((c) => (c.position.y -= 0.26));

  const stations: THREE.Object3D[] = [doc, chunks, cloud, core, db];
  const names = ['1 · Upload a PDF', '2 · Cut text into chunks', '3 · Turn chunks into vectors', '4 · Search + AI answer', '5 · Remember the chat'];
  const labels = stations.map((station, i) => {
    add(group, station, P[i]);
    return add(group, label(names[i], { size: 0.17, bg: '#3d3550' }), P[i].clone().add(v(P[i].x < 0 ? 1.3 : -1.3, 0, 0.3)));
  });

  const beams = P.slice(0, -1).map(() => add(group, beam(accent, 0.016)) as THREE.Mesh);
  const packet = add(group, orb(INK, 0.07, 1.4));

  return {
    group,
    update(u, t) {
      stations.forEach((station, i) => {
        const on = seg(u, i, i + 0.35);
        const active = Math.min(Math.floor(u), 4) === i;
        station.scale.setScalar(lerp(0.65, 1, on) * (active ? 1 + 0.07 * Math.sin(t * 5) : 1));
        fade(station, lerp(0.18, 1, on));
        fade(labels[i], lerp(0.25, 1, on));
      });
      beams.forEach((b, i) => {
        const k = seg(u, i + 0.45, i + 1);
        setBeam(b, P[i], mix(P[i], P[i + 1], k));
        fade(b, k > 0 ? 0.65 : 0);
      });
      const i = Math.min(Math.floor(u), 3);
      packet.position.copy(mix(P[i], P[i + 1], seg(u, i + 0.45, i + 1)));
      fade(packet, u < 4 ? 1 : 0);
      cloud.rotation.y = t * 0.4;
      core.rotation.set(t * 0.3, t * 0.5, 0);
    },
  };
}

/** Upload: browser → Flask → temporary file → PyMuPDF reads each page. */
function uploadScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const browserAt = v(-1.3, 1.15);
  const serverAt = v(1.3, 1.15);

  const browser = add(group, frame(1.7, 1.2, '#a3a5bf'), browserAt);
  add(browser, box(1.7, 0.13, 0.01, '#a3a5bf', 0.5), v(0, 0.535, 0));
  add(group, label('Your browser', { size: 0.15, color: '#5b5266' }), browserAt.clone().add(v(0, 0.82)));

  const server = add(group, frame(1.25, 1.0, accent, 0.1), serverAt);
  add(group, label('Flask server · app.py', { size: 0.15, color: '#5b5266' }), serverAt.clone().add(v(0, 0.72)));
  const check = add(group, label('✓ it is a PDF · under 25 MB', { size: 0.14, color: GREEN }), v(1.3, 0.42));

  const temp = add(group, paper(0.42, 0.56, 4, '#8c8c9c'), v(1.3, -0.3));
  const tempLabel = add(group, label('temporary copy · deleted after reading', { size: 0.12, color: '#5b5266' }), v(1.1, -0.72));

  const ends = [v(-1.55, -1.45), v(0, -1.45), v(1.55, -1.45)];
  const pages = ends.map(() => add(group, paper(0.62, 0.82, 6)));
  const pageLabels = ends.map((at, i) =>
    add(group, label(`page ${i + 1} → text`, { size: 0.14, color: accent }), at.clone().add(v(0, -0.6))),
  );
  const grey = new THREE.Color('#8f86b8');
  const lit = new THREE.Color(accent);

  return {
    group,
    update(u, t) {
      const toServer = seg(u, 0.9, 1.6);
      const spread = seg(u, 3.0, 3.6);
      pages.forEach((page, i) => {
        const start = browserAt.clone().add(v(i * 0.08 - 0.08, -0.05 - i * 0.04, 0.05 * i));
        const inServer = serverAt.clone().add(v(i * 0.06 - 0.06, -0.04 * i, 0.08 + 0.04 * i));
        page.position.copy(mix(mix(start, inServer, toServer), ends[i], spread));
        page.scale.setScalar(lerp(lerp(0.72, 0.6, toServer), 1, spread));
        page.rotation.y = Math.sin(t * 0.8 + i) * 0.08 * spread;
        (page.userData.bars as THREE.Mesh[]).forEach((bar, j) => {
          const k = seg(u, 3.35 + i * 0.12 + j * 0.05, 3.55 + i * 0.12 + j * 0.05);
          (bar.material as THREE.MeshBasicMaterial).color.copy(grey).lerp(lit, k);
        });
        fade(pageLabels[i], seg(u, 3.5 + i * 0.12, 3.8 + i * 0.12));
      });
      server.scale.setScalar(1 + 0.04 * Math.sin(t * 6) * (u > 1 && u < 2 ? 1 : 0));
      fade(check, seg(u, 1.4, 1.75));
      const tempOn = seg(u, 2.0, 2.5) * (1 - seg(u, 3.55, 3.95));
      fade(temp, tempOn);
      fade(tempLabel, tempOn);
      temp.position.y = lerp(0.2, -0.3, seg(u, 2.0, 2.5));
    },
  };
}

/** Chunk & index: page text → overlapping chunks → MiniLM → vectors → ChromaDB. */
function chunkScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const colors = ['#1f9e85', '#d9733f', '#c4487f', accent];
  const random = rng(11);

  const strip = add(group, new THREE.Group());
  for (let i = 0; i < 12; i += 1) add(strip, box(0.32, 0.07, 0.03, '#a39cc7'), v(-2.06 + i * 0.375, 1.7));
  const stripLabel = add(group, label('page text (extra spaces removed)', { size: 0.14, color: '#5b5266' }), v(0, 2.02));

  const chunkAt = colors.map((_, i) => v(-1.65 + i * 1.1, 1.0 + (i % 2 ? -0.09 : 0.09), i * 0.01));
  const chunks = colors.map((c, i) => add(group, box(1.2, 0.26, 0.06, c, 0.92), chunkAt[i]) as THREE.Mesh);
  const chunkLabels = chunkAt.map((at, i) => add(group, label(`chunk ${i + 1}`, { size: 0.12, color: '#5b5266' }), at.clone().add(v(0, 0.27))));
  const overlaps = [0, 1, 2].map((i) =>
    add(group, box(0.1, 0.42, 0.08, INK, 0.85), v(-1.1 + i * 1.1, 1.0, 0.05)),
  );
  const info = add(group, label('≈ 800 characters each · neighbours share 150 (dark = overlap)', { size: 0.12, color: '#5b5266' }), v(0, 0.62));

  const ringAt = v(0, -0.02);
  const ring = add(group, new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 12, 48), glow(accent, 1, 0.9)), ringAt);
  const ringLabel = add(group, label('MiniLM model', { size: 0.14, color: accent, bold: true }), v(1.15, -0.02));

  const vectorAt = colors.map((_, i) => v(-1.65 + i * 1.1, -0.72));
  const vectors = colors.map((c, i) => {
    const vec = add(group, new THREE.Group(), vectorAt[i]);
    for (let j = 0; j < 9; j += 1) {
      const h = (random() * 2 - 1) * 0.26;
      const bar = add(vec, box(0.05, Math.max(Math.abs(h), 0.03), 0.04, c), v(-0.24 + j * 0.06, h / 2));
      bar.userData.h = h;
    }
    return vec;
  });
  const vectorLabel = add(group, label('[0.12, −0.48, 0.33, …]  each chunk = 384 numbers', { size: 0.13, color: '#5b5266' }), v(0, -1.12));

  const dbAt = v(0, -1.95);
  const db = add(group, database(accent, 0.42, 3), dbAt);
  const dbLabel = add(group, label('ChromaDB: text + vector + page no.', { size: 0.13, color: '#5b5266' }), v(1.45, -1.7));

  return {
    group,
    update(u, t) {
      strip.children.forEach((bar, i) => fade(bar, seg(u, i * 0.04, i * 0.04 + 0.3) * (1 - seg(u, 1.0, 1.5))));
      fade(stripLabel, seg(u, 0, 0.3) * (1 - seg(u, 1.0, 1.4)));

      const cut = seg(u, 1.0, 1.7);
      chunks.forEach((chunk, i) => {
        const a = 2.0 + i * 0.22;
        const intoRing = seg(u, a, a + 0.3);
        const from = v(chunkAt[i].x, 1.7, 0);
        chunk.position.copy(mix(mix(from, chunkAt[i], cut), ringAt, intoRing));
        chunk.scale.set(lerp(0.94, 1, cut) * lerp(1, 0.25, intoRing), lerp(0.35, 1, cut), 1);
        fade(chunk, cut * (1 - seg(u, a + 0.22, a + 0.32)));
        fade(chunkLabels[i], seg(u, 1.4, 1.8) * (1 - seg(u, 1.95, 2.1)));

        const out = seg(u, a + 0.3, a + 0.6);
        const intoDb = seg(u, 3.0 + i * 0.15, 3.5 + i * 0.15);
        vectors[i].position.copy(mix(mix(ringAt, vectorAt[i], out), dbAt.clone().add(v(0, 0.55)), intoDb));
        vectors[i].scale.setScalar(lerp(0.3, 1, out) * lerp(1, 0.25, intoDb));
        fade(vectors[i], out * (1 - seg(u, 3.35 + i * 0.15, 3.5 + i * 0.15)));
      });
      overlaps.forEach((o) => fade(o, seg(u, 1.55, 1.85) * (1 - seg(u, 1.95, 2.15))));
      fade(info, seg(u, 1.5, 1.85) * (1 - seg(u, 2.6, 2.9)));

      const ringBusy = u > 2 && u < 3 ? 1 : 0;
      ring.rotation.set(t * 0.5, t * 0.9 * (1 + ringBusy * 3), 0);
      fade(ring, lerp(0.35, 1, seg(u, 1.8, 2.05)));
      fade(ringLabel, lerp(0.3, 1, seg(u, 1.8, 2.05)));
      fade(vectorLabel, seg(u, 2.55, 2.85));

      fade(db, lerp(0.3, 1, seg(u, 2.85, 3.1)));
      db.scale.setScalar(1 + 0.05 * Math.sin(t * 6) * (u > 3 && u < 3.9 ? 1 : 0));
      fade(dbLabel, seg(u, 3.1, 3.4));
    },
  };
}

/** Embeddings explained: meaning becomes position in space. */
function embeddingsScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const space = add(group, new THREE.Group());
  space.rotation.x = 0.12;

  [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)].forEach((axis) => {
    const b = add(space, beam('#8c8aa3', 0.006, 0.35)) as THREE.Mesh;
    setBeam(b, axis.clone().multiplyScalar(-1.7), axis.clone().multiplyScalar(1.7));
  });

  const clusters = [
    { name: 'money words', color: GREEN, center: v(1.15, 0.55, 0.2), words: ['sales', 'revenue', 'profit'] },
    { name: 'BI words', color: accent, center: v(-1.1, 0.5, -0.3), words: ['dashboard', 'report', 'KPI'] },
    { name: 'animal words', color: '#d9733f', center: v(0.1, -1.1, 0.4), words: ['cat', 'dog', 'puppy'] },
  ];
  const offsets = [v(-0.3, 0.22, 0.1), v(0.32, 0.04, -0.15), v(0.02, -0.3, 0.2)];
  const wordAt: Record<string, THREE.Vector3> = {};
  const halos: THREE.Object3D[] = [];
  const clusterLabels: THREE.Object3D[] = [];
  clusters.forEach((cluster) => {
    cluster.words.forEach((word, i) => {
      const at = cluster.center.clone().add(offsets[i]);
      wordAt[word] = at;
      add(space, orb(cluster.color, 0.065), at);
      add(space, label(word, { size: 0.14 }), at.clone().add(v(0, 0.16)));
    });
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 28, 18),
      new THREE.MeshBasicMaterial({ color: cluster.color, transparent: true, opacity: 0.13, depthWrite: false }),
    );
    halos.push(add(space, halo, cluster.center));
    clusterLabels.push(
      add(space, label(cluster.name, { size: 0.13, color: cluster.color, bold: true }), cluster.center.clone().add(v(0, -0.78))),
    );
  });

  const sentence = add(group, label('“Sales grew 20%”', { size: 0.17, bg: '#2c2f45' }), v(0, 1.95));
  const numbers = add(group, label('[0.21, −0.07, 0.64, …]  384 numbers', { size: 0.15, bg: '#2c2f45', color: GREEN }), v(0, 1.95));
  const newPoint = add(space, orb(INK, 0.09, 1.4));
  const newTarget = clusters[0].center.clone().add(v(0.05, -0.08, -0.28));

  const far = add(space, beam(RED, 0.012)) as THREE.Mesh;
  const farLabel = add(space, label('far apart = unrelated', { size: 0.14, color: RED }), mix(wordAt.profit, wordAt.puppy, 0.5).add(v(0.45, 0)));

  const origin = v(0, 0, 0);
  const arrowA = add(space, beam(GREEN, 0.014)) as THREE.Mesh;
  const arrowB = add(space, beam(GREEN, 0.014)) as THREE.Mesh;
  const arrowC = add(space, beam(RED, 0.012, 0.7)) as THREE.Mesh;
  const closeLabel = add(space, label('small angle · distance 0.08 → similar', { size: 0.13, color: GREEN }), v(1.0, 1.25, 0.2));
  const farAngle = add(space, label('distance 0.91 → unrelated', { size: 0.13, color: RED }), v(0.6, -1.65, 0.4));
  const originDot = add(space, orb(INK, 0.045), origin);

  return {
    group,
    update(u, t) {
      space.rotation.y = Math.sin(t * 0.25) * 0.45;

      fade(sentence, seg(u, 0, 0.25) * (1 - seg(u, 0.4, 0.55)));
      fade(numbers, seg(u, 0.4, 0.55) * (1 - seg(u, 0.95, 1.1)));
      newPoint.position.copy(mix(v(0, 1.85, 0), newTarget, seg(u, 0.55, 0.95)));
      fade(newPoint, seg(u, 0.45, 0.6));

      halos.forEach((h, i) => fade(h, seg(u, 1.0 + i * 0.15, 1.4 + i * 0.15)));
      clusterLabels.forEach((l, i) => fade(l, seg(u, 1.1 + i * 0.15, 1.5 + i * 0.15)));

      const k = seg(u, 2.0, 2.6) * (1 - seg(u, 3.0, 3.25));
      setBeam(far, wordAt.profit, mix(wordAt.profit, wordAt.puppy, seg(u, 2.0, 2.6)));
      fade(far, k > 0 ? 1 : 0);
      fade(farLabel, seg(u, 2.45, 2.75) * (1 - seg(u, 3.0, 3.25)));

      const a = seg(u, 3.0, 3.4);
      setBeam(arrowA, origin, mix(origin, wordAt.sales, a));
      setBeam(arrowB, origin, mix(origin, wordAt.revenue, a));
      setBeam(arrowC, origin, mix(origin, wordAt.dog, seg(u, 3.35, 3.7)));
      fade(arrowA, a > 0 ? 1 : 0);
      fade(arrowB, a > 0 ? 1 : 0);
      fade(arrowC, u > 3.35 ? 1 : 0);
      fade(originDot, a);
      fade(closeLabel, seg(u, 3.3, 3.55));
      fade(farAngle, seg(u, 3.6, 3.85));
    },
  };
}

/** Question & retrieve: the question becomes a point, the nearest chunks are picked, weak ones dropped. */
function retrieveScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const space = add(group, new THREE.Group(), v(0, -0.3));
  const q = v(0.25, 0, 0.2);

  add(space, pointCloud(randomBall(120, 1.8, 7, { at: q, r: 1.15 }), accent, 0.08, 0.45));
  const neighbours = [
    { at: q.clone().add(v(0.45, 0.25, 0.1)), d: '0.31', keep: true },
    { at: q.clone().add(v(-0.36, 0.42, -0.2)), d: '0.42', keep: true },
    { at: q.clone().add(v(-0.2, -0.52, 0.15)), d: '0.55', keep: true },
    { at: q.clone().add(v(0.92, -0.45, -0.2)), d: '0.88', keep: false },
    { at: q.clone().add(v(-0.98, -0.18, 0.35)), d: '0.91', keep: false },
  ];
  const dots = neighbours.map((n) => add(space, orb(accent, 0.075, 0.6), n.at) as THREE.Mesh);
  const beams = neighbours.map(() => add(space, beam(INK, 0.011, 0.85)) as THREE.Mesh);
  const numbers = neighbours.map((n) => add(space, label(n.d, { size: 0.13 }), n.at.clone().add(v(0, 0.17))));
  const verdicts = neighbours.map((n) =>
    add(space, label(n.keep ? `${n.d} ✓ keep` : `${n.d} ✗ drop`, { size: 0.13, color: n.keep ? GREEN : RED, bold: true }), n.at.clone().add(v(0, 0.17))),
  );

  const query = add(space, orb(INK, 0.11, 1.5), q);
  const queryHalo = add(space, new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.18, depthWrite: false })), q);
  const queryLabel = add(space, label('your question as a vector', { size: 0.13, color: INK }), q.clone().add(v(0, -0.28)));

  const limit = add(space, new THREE.Group(), q);
  add(limit, new THREE.Mesh(new THREE.SphereGeometry(0.8, 28, 18), new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.08, depthWrite: false })));
  add(limit, new THREE.Mesh(new THREE.SphereGeometry(0.8, 18, 12), new THREE.MeshBasicMaterial({ color: GREEN, wireframe: true, transparent: true, opacity: 0.18 })));
  const limitLabel = add(group, label('keep only distance ≤ 0.85', { size: 0.14, color: GREEN, bold: true }), v(0, -2.05));

  const question = add(group, label('“What is business intelligence?”', { size: 0.17, bg: '#3d3550' }), v(0, 1.95));
  const cloudLabel = add(group, label('every dot = one stored chunk', { size: 0.13, color: '#5b5266' }), v(-1.35, 1.45));

  return {
    group,
    update(u, t) {
      space.rotation.y = Math.sin(t * 0.2) * 0.35;
      fade(cloudLabel, 1 - seg(u, 1.0, 1.3));

      const drop = seg(u, 1.0, 1.6);
      fade(question, seg(u, 0, 0.35) * (1 - seg(u, 1.35, 1.6)));
      question.position.set(0, lerp(2.15, 1.95, seg(u, 0, 0.35)) - drop * 1.5, 0);
      fade(query, seg(u, 1.35, 1.7));
      query.scale.setScalar(lerp(0.3, 1, seg(u, 1.35, 1.7)) * (1 + 0.06 * Math.sin(t * 5)));
      fade(queryHalo, seg(u, 1.35, 1.7));
      fade(queryLabel, seg(u, 1.55, 1.9) * (1 - seg(u, 2.0, 2.2)));

      const judge = seg(u, 3.0, 3.4);
      neighbours.forEach((n, i) => {
        const a = 2.0 + i * 0.15;
        const grow = seg(u, a, a + 0.4);
        setBeam(beams[i], q, mix(q, n.at, grow));
        const verdictColor = n.keep ? GREEN : RED;
        tint(dots[i], new THREE.Color(accent).lerp(new THREE.Color('#ffffff'), grow * 0.5).lerp(new THREE.Color(verdictColor), judge));
        dots[i].scale.setScalar(lerp(1, 1.4, grow));
        (beams[i].material as THREE.MeshBasicMaterial).color.set(INK).lerp(new THREE.Color(verdictColor), judge);
        const keepAlpha = n.keep ? 1 : lerp(1, 0.3, judge);
        fade(beams[i], grow > 0 ? keepAlpha : 0);
        fade(dots[i], lerp(0.55, 1, grow) * keepAlpha);
        fade(numbers[i], seg(u, a + 0.3, a + 0.5) * (1 - judge));
        fade(verdicts[i], judge);
      });
      fade(limit, judge);
      fade(limitLabel, judge);
    },
  };
}

/** Generate & cite: question + passages + rules + history → Groq → answer with page chips. */
function generateScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const coreAt = v(0.75, 0.45);
  const core = add(group, llmCore(accent, 0.6), coreAt);
  const coreLabel = add(group, label('Groq AI · gpt-oss-120b', { size: 0.15, color: accent, bold: true }), coreAt.clone().add(v(0, 0.88)));
  const tempLabel = add(group, label('temperature 0.2 = stick to the facts', { size: 0.12, color: '#5b5266' }), coreAt.clone().add(v(0, -0.82)));

  const cards = [
    { text: 'Question: What is BI?', color: INK },
    { text: 'Passage · page 1', color: accent },
    { text: 'Passage · page 3', color: accent },
    { text: 'Passage · page 5', color: accent },
    { text: 'Rules: use only the PDFs', color: '#c9971f' },
    { text: 'History: last 6 messages', color: '#1f9e85' },
  ];
  const cardAt = cards.map((_, i) => v(-1.6, 1.8 - i * 0.6 - (i >= 4 ? 0.12 : 0)));
  const cardGroups = cards.map((card, i) => {
    const c = add(group, new THREE.Group(), cardAt[i]);
    add(c, box(1.45, 0.44, 0.04, '#fffaf0', 0.95));
    add(c, box(0.06, 0.44, 0.05, card.color), v(-0.7, 0, 0.01));
    add(c, label(card.text, { size: 0.12 }), v(0.04, 0, 0.05));
    return c;
  });

  const answerAt = v(0.75, -1.55);
  const answer = add(group, new THREE.Group(), answerAt);
  add(answer, box(2.3, 0.9, 0.04, '#fffaf0', 0.97));
  add(answer, box(2.3, 0.05, 0.05, GREEN), v(0, 0.43, 0.01));
  add(answer, label('Answer: BI turns company data into insights…', { size: 0.12 }), v(0, 0.2, 0.05));
  [0, 1].forEach((j) => add(answer, box(j ? 1.3 : 1.9, 0.04, 0.02, '#6f7090'), v(j ? -0.3 : 0, -0.03 - j * 0.12, 0.03)));
  const chips = ['page 1', 'page 3'].map((text, i) =>
    add(answer, label(text, { size: 0.11, bg: accent, color: '#ffffff', bold: true }), v(-0.62 + i * 0.62, -0.32, 0.06)),
  );

  return {
    group,
    update(u, t) {
      const thinking = u > 2 && u < 3.2 ? 1 : 0;
      core.rotation.set(t * 0.3, t * 0.5 + seg(u, 2, 3) * 4, 0);
      core.scale.setScalar(lerp(0.75, 1, seg(u, 1.8, 2.1)) * (1 + 0.06 * Math.sin(t * 7) * thinking));
      fade(core, lerp(0.35, 1, seg(u, 1.8, 2.1)));
      fade(coreLabel, lerp(0.35, 1, seg(u, 1.8, 2.1)));
      fade(tempLabel, seg(u, 2.3, 2.6));

      cardGroups.forEach((card, i) => {
        const show = i < 4 ? seg(u, i * 0.15, i * 0.15 + 0.4) : seg(u, 1.0 + (i - 4) * 0.25, 1.4 + (i - 4) * 0.25);
        const a = 2.0 + i * 0.1;
        const fly = seg(u, a, a + 0.5);
        card.position.copy(mix(cardAt[i].clone().add(v(-0.5 * (1 - show), 0)), coreAt, fly));
        card.scale.setScalar(lerp(1, 0.12, fly));
        fade(card, show * (1 - seg(u, a + 0.38, a + 0.5)));
      });

      const out = seg(u, 3.0, 3.5);
      answer.position.copy(mix(coreAt, answerAt, out));
      answer.scale.setScalar(lerp(0.15, 1, out));
      fade(answer, out);
      chips.forEach((chip, i) => {
        const pop = seg(u, 3.45 + i * 0.15, 3.7 + i * 0.15);
        fade(chip, pop * out);
      });
    },
  };
}

/** Chat memory: chat_id → load history → better follow-up search → save. */
function memoryScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const dbAt = v(-1.55, -1.85);
  const db = add(group, database(accent, 0.48, 4), dbAt);
  const discs = db.userData.discs as THREE.Mesh[];
  const dbTop = dbAt.clone().add(v(0, 0.9));
  add(group, label('chats.db (SQLite)', { size: 0.14, color: '#5b5266' }), v(-0.35, -1.55));

  const newQ = add(group, label('You: explain more', { size: 0.15, bg: '#5b4fc4' }), v(1.05, 1.85));
  const chatId = add(group, label('chat_id: 1', { size: 0.12, bg: '#2c2f45', color: '#5b5266' }), v(1.05, 1.47));

  const histQAt = v(-1.0, 1.0);
  const histAAt = v(-0.6, 0.48);
  const histQ = add(group, label('You: What is BI?', { size: 0.14, bg: '#5b4fc4' }), histQAt);
  const histA = add(group, label('SmartBot: BI turns data into insights…', { size: 0.14, bg: '#2c2f45' }), histAAt);

  const searchAt = v(0.45, -0.3);
  const search = add(group, label('search: “What is BI? explain more”', { size: 0.15, bg: '#3d3550', color: GREEN }), searchAt);
  const found = add(group, label('✓ finds the BI pages again', { size: 0.13, color: GREEN }), v(0.45, -0.68));
  const linkA = add(group, beam(GREEN, 0.01)) as THREE.Mesh;
  const linkB = add(group, beam(GREEN, 0.01)) as THREE.Mesh;

  const newA = add(group, label('SmartBot: BI improves decisions…', { size: 0.14, bg: '#2c2f45' }), v(1.0, 1.0));
  const saved = add(group, label('saved only after a successful answer', { size: 0.12, color: '#5b5266' }), v(0.5, -1.2));

  return {
    group,
    update(u, t) {
      const ask = seg(u, 0, 0.4);
      fade(newQ, ask);
      fade(chatId, seg(u, 0.4, 0.7));

      const load = (k: number, at: THREE.Vector3, obj: THREE.Object3D) => {
        obj.position.copy(mix(dbTop, at, k));
        resize(obj, lerp(0.3, 1, k));
      };
      const qUp = seg(u, 1.0, 1.5);
      const aUp = seg(u, 1.25, 1.75);
      load(qUp, histQAt, histQ);
      load(aUp, histAAt, histA);
      const dim = 1 - 0.6 * seg(u, 3.0, 3.3);
      fade(histQ, qUp * dim);
      fade(histA, aUp * dim);
      discs.slice(0, 3).forEach((d, i) => (d.scale.y = 1 + 0.25 * Math.sin(t * 6 + i) * (u > 1 && u < 1.8 ? 1 : 0)));

      const merge = seg(u, 2.0, 2.5);
      setBeam(linkA, histQAt, mix(histQAt, searchAt, merge));
      setBeam(linkB, v(1.05, 1.75), mix(v(1.05, 1.75), searchAt, merge));
      fade(linkA, merge > 0 ? 0.8 * (1 - seg(u, 3.0, 3.2)) : 0);
      fade(linkB, merge > 0 ? 0.8 * (1 - seg(u, 3.0, 3.2)) : 0);
      fade(search, seg(u, 2.4, 2.7) * (1 - seg(u, 3.0, 3.2)));
      fade(found, seg(u, 2.65, 2.95) * (1 - seg(u, 3.0, 3.2)));

      const answerIn = seg(u, 2.9, 3.15);
      const sink = seg(u, 3.3, 3.8);
      newQ.position.copy(mix(v(1.05, 1.85), dbTop, sink));
      newA.position.copy(mix(v(1.0, 1.0), dbTop, seg(u, 3.4, 3.9)));
      resize(newQ, lerp(1, 0.25, sink));
      resize(newA, lerp(1, 0.25, seg(u, 3.4, 3.9)));
      fade(newQ, ask * (1 - seg(u, 3.65, 3.8)));
      fade(newA, answerIn * (1 - seg(u, 3.75, 3.9)));
      fade(chatId, seg(u, 0.4, 0.7) * (1 - seg(u, 3.2, 3.4)));

      const grow = seg(u, 3.7, 3.95);
      discs[3].scale.set(1, Math.max(grow, 0.001), 1);
      fade(discs[3], grow);
      fade(saved, seg(u, 3.5, 3.8));
    },
  };
}

/** Boundaries & demo: text PDFs only, then follow the cited page. */
function boundariesScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const textAt = v(-1.15, 1.0);
  const scanAt = v(1.15, 1.0);
  const textPage = add(group, paper(0.82, 1.08, 7), textAt);
  const pageNo = add(group, label('page 4', { size: 0.12, color: '#5b5266' }), textAt.clone().add(v(0, 0.7)));
  const textOk = add(group, label('✓ text PDF: can be read', { size: 0.13, color: GREEN, bold: true }), textAt.clone().add(v(0, -0.72)));

  const scan = add(group, new THREE.Group(), scanAt);
  const scanSheet = add(scan, new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.08, 0.02), glow('#cfcbd8', 1, 0.2))) as THREE.Mesh;
  const random = rng(5);
  for (let i = 0; i < 42; i += 1) {
    const s = 0.05 + random() * 0.09;
    const shade = new THREE.Color().setHSL(0.7, 0.05, 0.3 + random() * 0.4);
    add(scan, box(s, s, 0.01, shade), v((random() - 0.5) * 0.66, (random() - 0.5) * 0.9, 0.016));
  }
  const scanBad = add(group, label('✗ scanned photo: no text (needs OCR)', { size: 0.13, color: RED, bold: true }), scanAt.clone().add(v(0, -0.72)));

  const question = add(group, label('You: What is OLAP?', { size: 0.14, bg: '#5b4fc4' }), v(-0.75, -0.55));
  const answer = add(group, label('SmartBot: OLAP = analysing data in many dimensions', { size: 0.14, bg: '#2c2f45' }), v(0.25, -1.08));
  const chipAt = v(1.2, -1.45);
  const chip = add(group, label('page 4', { size: 0.13, bg: accent, color: '#ffffff', bold: true }), chipAt);

  const bar = (textPage.userData.bars as THREE.Mesh[])[3];
  const highlightAt = textAt.clone().add(bar.position).add(v(0, 0, 0.03));
  const highlight = add(group, box(0.66, 0.09, 0.01, '#c9971f', 0.75), highlightAt);
  const lens = add(group, new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 10, 48), glow('#c9971f', 1, 0.9)), highlightAt);
  const follow = add(group, beam('#c9971f', 0.012)) as THREE.Mesh;

  return {
    group,
    update(u, t) {
      const show = seg(u, 0, 0.4);
      fade(textPage, show);
      fade(pageNo, show);
      const reject = seg(u, 0.5, 0.95);
      tint(scanSheet, new THREE.Color('#cfcbd8').lerp(new THREE.Color(RED), reject * 0.6));
      scan.position.copy(scanAt.clone().add(v(0, -0.15 * reject, -0.3 * reject)));
      scan.rotation.z = -0.12 * reject;
      fade(scan, show * lerp(1, 0.45, reject));
      fade(textOk, seg(u, 0.55, 0.85));
      fade(scanBad, seg(u, 0.7, 1.0));

      fade(question, seg(u, 1.0, 1.3));
      fade(answer, seg(u, 1.3, 1.65));
      fade(chip, seg(u, 1.6, 1.85));
      chip.position.copy(chipAt).add(v(0, 0.03 * Math.sin(t * 4) * (u > 1.6 && u < 2.2 ? 1 : 0)));

      const go = seg(u, 2.0, 2.5);
      setBeam(follow, chipAt, mix(chipAt, highlightAt, go));
      fade(follow, go > 0 ? 0.9 : 0);
      fade(highlight, seg(u, 2.4, 2.65));
      fade(lens, seg(u, 2.45, 2.8));
      lens.scale.setScalar(lerp(1.6, 1, seg(u, 2.45, 2.8)));
      textPage.scale.setScalar(lerp(1, 1.12, seg(u, 2.3, 2.7)));
    },
  };
}

/* ------------------------------------------------------------------ simple story scenes: RAG, STT, TTS */

/** A ring that grows and fades, like a sound wave. */
function wave(color: THREE.ColorRepresentation) {
  return new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 56), new THREE.MeshBasicMaterial({ color, transparent: true }));
}
/** k goes 0 → 1: the ring grows from `from` to `to` and fades out. */
function setWave(ring: THREE.Object3D, k: number, from: number, to: number, alpha: number) {
  ring.scale.setScalar(lerp(from, to, k));
  fade(ring, alpha * (1 - k));
}

/** A row of bars that jump up and down, like a music player (`userData.bars`). */
function soundBars(color: THREE.ColorRepresentation, count = 9) {
  const group = new THREE.Group();
  const bars: THREE.Mesh[] = [];
  for (let i = 0; i < count; i += 1) {
    const bar = box(0.07, 1, 0.07, color);
    bar.position.x = (i - (count - 1) / 2) * 0.12;
    group.add(bar);
    bars.push(bar);
  }
  group.userData.bars = bars;
  return group;
}
function playBars(group: THREE.Object3D, t: number, loud: number) {
  (group.userData.bars as THREE.Mesh[]).forEach((bar, i) => {
    bar.scale.y = 0.06 + loud * (0.3 + 0.22 * Math.sin(t * 9 + i * 1.7));
  });
}

/** A small card for one piece of the PDF, with its page number. */
function pieceCard(text: string, color: THREE.ColorRepresentation) {
  const group = new THREE.Group();
  add(group, box(0.66, 0.22, 0.05, new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.6), 0.95)); // light tint, visible on cream
  add(group, box(0.05, 0.22, 0.06, color), v(-0.31, 0, 0.01));
  add(group, label(text, { size: 0.1 }), v(0.03, 0, 0.05));
  return group;
}

/** An answer card: white box, green top line, text and a page chip. */
function answerCard(text: string, w = 2.1) {
  const group = new THREE.Group();
  add(group, box(w, 0.55, 0.04, '#fffaf0', 0.97));
  add(group, box(w, 0.04, 0.05, GREEN), v(0, 0.255, 0.01));
  add(group, label(text, { size: 0.11 }), v(-0.2, 0.02, 0.05));
  add(group, label('page 1', { size: 0.1, bg: GREEN, bold: true }), v(w / 2 - 0.33, 0.02, 0.06));
  return group;
}

function microphone() {
  const group = new THREE.Group();
  const head = orb(INK, 0.2, 0.3);
  head.position.y = 0.22;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 16), glow('#6b6478', 1, 0.2));
  stick.position.y = -0.18;
  group.add(head, stick);
  group.userData.head = head;
  return group;
}

function speaker(color: THREE.ColorRepresentation) {
  const group = new THREE.Group();
  const coneMaterial = glow(color, 1, 0.3);
  coneMaterial.side = THREE.DoubleSide;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.45, 32, 1, true), coneMaterial);
  cone.rotation.z = -Math.PI / 2; // the open side faces left, towards the listener
  const magnet = box(0.22, 0.3, 0.3, INK);
  magnet.position.x = 0.32;
  group.add(cone, magnet);
  return group;
}

/** What is RAG: a closed-book AI guesses; an open-book AI (RAG) reads your PDF first. */
function ragIdeaScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const coreAt = v(0.75, 0.35);
  const bookAt = v(-1.45, 0.35);
  const core = add(group, llmCore(accent, 0.5), coreAt);
  add(group, label('AI', { size: 0.16, color: accent, bold: true }), coreAt.clone().add(v(0, 0.75)));
  const question = add(group, label('“What does our BI chapter say?”', { size: 0.15, bg: '#3d3550' }), v(0, 1.85));
  const guess = add(group, label('“Hmm… maybe this?” = a guess', { size: 0.14, color: RED, bold: true }), coreAt.clone().add(v(0, -0.95)));
  const book = add(group, paper(0.85, 1.1, 7), bookAt);
  const bookLabel = add(group, label('your PDF', { size: 0.14, bold: true }), bookAt.clone().add(v(0, -0.78)));
  const from = bookAt.clone().add(v(0.48, 0));
  const to = coreAt.clone().add(v(-0.5, 0));
  const link = add(group, beam(GREEN, 0.014, 0.8)) as THREE.Mesh;
  const packets = [0, 1, 2].map(() => add(group, orb(GREEN, 0.06, 1.2)));
  const answer = add(group, answerCard('BI turns data into insights.'), coreAt.clone().add(v(0, -1.05)));
  const closed = add(group, label('Closed book: answers from memory', { size: 0.15, color: RED, bold: true }), v(0, -2.0));
  const open = add(group, label('Open book (RAG): reads your PDF first', { size: 0.15, color: GREEN, bold: true }), v(0, -2.0));

  return {
    group,
    update(u, t) {
      core.rotation.set(t * 0.3, t * 0.5, 0);
      fade(question, seg(u, 0, 0.3));

      // Step 1: no PDF, so the AI guesses (the red text shakes: it is not sure).
      const bad = seg(u, 0.35, 0.65) * (1 - seg(u, 1.0, 1.2));
      fade(guess, bad);
      guess.position.x = coreAt.x + Math.sin(t * 9) * 0.03 * bad;
      fade(closed, seg(u, 0.1, 0.4) * (1 - seg(u, 1.0, 1.2)));

      // Step 2: the PDF slides in, a green line connects it, pieces flow to the AI, the answer appears.
      const bookIn = seg(u, 1.1, 1.4);
      fade(book, bookIn);
      fade(bookLabel, bookIn);
      book.position.copy(bookAt.clone().add(v(-0.6 * (1 - bookIn), 0)));
      book.rotation.y = Math.sin(t * 0.6) * 0.2;
      const grow = seg(u, 1.35, 1.6);
      setBeam(link, from, mix(from, to, grow));
      fade(link, grow > 0 ? 0.8 : 0);
      packets.forEach((packet, i) => {
        packet.position.copy(mix(from, to, (t * 0.6 + i / 3) % 1));
        fade(packet, seg(u, 1.55, 1.65));
      });
      const ok = seg(u, 1.6, 1.9);
      fade(answer, ok);
      answer.scale.setScalar(lerp(0.3, 1, ok));
      fade(open, bookIn);
    },
  };
}

/** How RAG works: cut the PDF → save the pieces → find the right ones → the AI answers. */
function ragScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const pdfAt = v(-1.65, 1.2);
  const dbAt = v(-1.65, -1.45);
  const qAt = v(1.15, 1.95);
  const coreAt = v(1.15, 0.3);
  const answerAt = v(0.9, -1.5);

  const pdf = add(group, paper(0.7, 0.9, 6), pdfAt);
  add(group, label('your PDF', { size: 0.13, bold: true }), pdfAt.clone().add(v(0, 0.66)));
  const db = add(group, database(accent, 0.42, 3), dbAt);
  db.children.forEach((c) => (c.position.y -= 0.26));
  const dbLabel = add(group, label('ChromaDB (database)', { size: 0.13, bold: true }), dbAt.clone().add(v(0, -0.58)));
  const core = add(group, llmCore(accent, 0.45), coreAt);
  const coreLabel = add(group, label('AI (Groq)', { size: 0.13, bold: true, color: accent }), coreAt.clone().add(v(0, 0.68)));

  const colors = ['#1f9e85', '#d9733f', '#c4487f', '#2f7fc1'];
  const pages = ['page 1', 'page 1', 'page 2', 'page 3'];
  const rowAt = colors.map((_, i) => v(-0.5, 1.65 - i * 0.32));
  const pieces = colors.map((c, i) => add(group, pieceCard(pages[i], c)));

  const question = add(group, label('“What is BI?”', { size: 0.15, bg: '#3d3550' }), qAt);
  const qOrb = add(group, orb(INK, 0.08, 1.4));
  const foundAt = [v(-0.2, 0.15), v(-0.2, -0.2)];
  const found = [0, 2].map((i) => add(group, pieceCard(pages[i], colors[i])));
  const foundLabel = add(group, label('✓ found the matching pieces', { size: 0.12, color: GREEN, bold: true }), v(-0.2, 0.5));
  const answer = add(group, answerCard('BI turns data into insights.'), answerAt);

  return {
    group,
    update(u, t) {
      core.rotation.set(t * 0.3, t * 0.5 + seg(u, 3, 3.6) * 4, 0);
      pdf.rotation.y = Math.sin(t * 0.6) * 0.25;

      // Steps 1 and 2: pieces come out of the PDF, then drop into the database.
      pieces.forEach((piece, i) => {
        const out = seg(u, 0.2 + i * 0.15, 0.6 + i * 0.15);
        const store = seg(u, 1.1 + i * 0.12, 1.55 + i * 0.12);
        piece.position.copy(mix(mix(pdfAt, rowAt[i], out), dbAt.clone().add(v(0, 0.1)), store));
        piece.scale.setScalar(lerp(1, 0.25, store));
        fade(piece, out * (1 - seg(u, 1.45 + i * 0.12, 1.6 + i * 0.12)));
      });
      const saved = seg(u, 1.1, 1.8);
      db.scale.setScalar(1 + 0.06 * Math.sin(t * 6) * (u > 1 && u < 2 ? 1 : 0));
      fade(db, lerp(0.4, 1, saved));
      fade(dbLabel, lerp(0.35, 1, saved));

      // Step 3: the question goes to the database and the matching pieces come out.
      const into = seg(u, 3.0, 3.4);
      question.position.copy(mix(qAt, coreAt, into));
      resize(question, lerp(1, 0.3, into));
      fade(question, seg(u, 2.0, 2.25) * (1 - seg(u, 3.3, 3.4)));
      const travel = seg(u, 2.2, 2.6);
      qOrb.position.copy(mix(qAt, dbAt, travel));
      fade(qOrb, travel > 0 && travel < 1 ? 1 : 0);
      found.forEach((piece, j) => {
        const up = seg(u, 2.6 + j * 0.1, 3.0 + j * 0.1);
        piece.position.copy(mix(mix(dbAt, foundAt[j], up), coreAt, into));
        piece.scale.setScalar(lerp(lerp(0.3, 1, up), 0.15, into));
        fade(piece, up * (1 - seg(u, 3.3, 3.4)));
      });
      fade(foundLabel, seg(u, 2.8, 3.0) * (1 - seg(u, 3.0, 3.2)));

      // Step 4: question + pieces go into the AI, and the answer comes out.
      fade(coreLabel, lerp(0.35, 1, seg(u, 3.0, 3.3)));
      fade(core, lerp(0.4, 1, seg(u, 2.0, 2.3)));
      const out = seg(u, 3.4, 3.8);
      answer.position.copy(mix(coreAt, answerAt, out));
      answer.scale.setScalar(lerp(0.15, 1, out));
      fade(answer, out);
    },
  };
}

/** Speech-to-text: you speak → the recording goes to the server → faster-whisper writes the words. */
function sttScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const micAt = v(-1.7, 0.5);
  const barsAt = v(-0.75, 0.5);
  const coreAt = v(1.2, 0.5);
  const boxAt = v(0, -1.5);

  const mic = add(group, microphone(), micAt);
  add(group, label('you speak', { size: 0.13, bold: true }), micAt.clone().add(v(0, -0.75)));
  const rings = [0, 1, 2].map(() => add(group, wave(RED), micAt.clone().add(v(0, 0.22))));
  const bars = add(group, soundBars(accent), barsAt);
  const core = add(group, llmCore(accent, 0.45), coreAt);
  const coreLabel = add(group, label('faster-whisper listens', { size: 0.13, bold: true, color: accent }), coreAt.clone().add(v(0, 0.7)));

  const words = ['What', 'is', 'BI?'].map((w) => add(group, label(w, { size: 0.17, bold: true })));
  const wordMid = [v(0.75, -0.45), v(1.2, -0.45), v(1.6, -0.45)];
  const wordBox = [v(-0.85, boxAt.y), v(-0.42, boxAt.y), v(-0.02, boxAt.y)];
  const inputBox = add(group, frame(3.2, 0.55, INK, 0.05), boxAt);
  const boxLabel = add(group, label('question box', { size: 0.11, color: '#5b5266' }), boxAt.clone().add(v(-1.15, 0.45)));
  const sendButton = add(group, label('Send ➤', { size: 0.12, bg: accent, bold: true }), boxAt.clone().add(v(1.15, 0, 0.05)));

  return {
    group,
    update(u, t) {
      core.rotation.set(t * 0.3, t * 0.5 + seg(u, 2, 2.8) * 5, 0);

      // Step 1: the mic turns red and sends out sound waves while it records.
      const recording = u < 1 ? seg(u, 0, 0.2) : 1 - seg(u, 1.0, 1.15);
      tint(mic.userData.head as THREE.Mesh, new THREE.Color(INK).lerp(new THREE.Color(RED), recording));
      rings.forEach((ring, i) => setWave(ring, (t * 0.7 + i / 3) % 1, 0.3, 1.1, recording));

      // Step 2: the recording (the bars) travels to the server.
      const send = seg(u, 1.1, 1.8);
      bars.position.copy(mix(barsAt, coreAt, send));
      bars.scale.setScalar(lerp(1, 0.2, seg(u, 1.6, 1.9)));
      fade(bars, seg(u, 0, 0.2) * (1 - seg(u, 1.8, 1.9)));
      playBars(bars, t, u < 1.9 ? 1 : 0);

      // Step 3: faster-whisper "thinks" and the words come out one by one.
      fade(coreLabel, lerp(0.35, 1, seg(u, 1.7, 2.0)));
      core.scale.setScalar(1 + 0.07 * Math.sin(t * 7) * (u > 1.9 && u < 2.8 ? 1 : 0));
      words.forEach((word, i) => {
        const pop = seg(u, 2.2 + i * 0.2, 2.5 + i * 0.2);
        const land = seg(u, 3.0 + i * 0.1, 3.4 + i * 0.1);
        word.position.copy(mix(mix(coreAt, wordMid[i], pop), wordBox[i], land));
        fade(word, pop);
      });

      // Step 4: the words land in the question box, ready to send.
      fade(inputBox, lerp(0.4, 1, seg(u, 2.9, 3.1)));
      fade(boxLabel, lerp(0.4, 1, seg(u, 2.9, 3.1)));
      fade(sendButton, seg(u, 3.5, 3.8));
    },
  };
}

/** STT idea: typing is slow (keys pressed one by one), talking is easy (the whole question at once). */
function sttIdeaScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const kbAt = v(-1.5, 0.2);
  const micAt = v(1.55, 0.35);
  const lineY = -1.15;

  // Left: a keyboard (3 rows of keys) and the question being typed letter by letter.
  add(group, label('Typing', { size: 0.17, bold: true, color: RED }), kbAt.clone().add(v(0, 1.25)));
  const keyboard = add(group, new THREE.Group(), kbAt);
  const keys: THREE.Mesh[] = [];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 7; col += 1) {
      const key = box(0.2, 0.2, 0.08, '#d9d2c6', 0.95);
      key.position.set((col - 3) * 0.25 + row * 0.06, 0.3 - row * 0.27, 0);
      keyboard.add(key);
      keys.push(key);
    }
  }
  keyboard.rotation.x = -0.55; // tilt it back, like a keyboard on a desk
  const typedLeft = -2.45;
  const typed = ['W', 'Wh', 'Wha', 'What', 'What i', 'What is', 'What is B'].map((s) =>
    add(group, label(s, { size: 0.15, bold: true })),
  );
  const typeBox = add(group, frame(2.0, 0.42, INK, 0.05), v(-1.5, lineY));
  const slow = add(group, label('slow: one key at a time', { size: 0.13, color: RED, bold: true }), v(-1.5, -1.75));

  // Right: a microphone with sound waves, and the whole question appears at once.
  add(group, label('Talking', { size: 0.17, bold: true, color: GREEN }), micAt.clone().add(v(0, 1.1)));
  const mic = add(group, microphone(), micAt);
  const rings = [0, 1, 2].map(() => add(group, wave(accent), micAt.clone().add(v(0, 0.22))));
  const sayBox = add(group, frame(2.0, 0.42, INK, 0.05), v(1.55, lineY));
  const said = add(group, label('What is BI?', { size: 0.15, bold: true }), v(1.55, lineY));
  const easy = add(group, label('easy: just say it', { size: 0.13, color: GREEN, bold: true }), v(1.55, -1.75));

  return {
    group,
    update(u, t) {
      // Step 1: keys light up one after another and the text grows slowly.
      const typing = u < 1.05 ? seg(u, 0, 0.15) : 1 - seg(u, 1.05, 1.25);
      keys.forEach((key, i) => {
        const pressed = typing * (Math.floor(t * 4) % keys.length === (i * 5) % keys.length ? 1 : 0);
        key.position.z = -0.05 * pressed;
        tint(key, new THREE.Color('#d9d2c6').lerp(new THREE.Color(RED), pressed));
      });
      const shown = Math.min(typed.length - 1, Math.floor(seg(u, 0.1, 0.95) * typed.length));
      typed.forEach((word, i) => {
        word.position.set(typedLeft + word.scale.x / 2, lineY, 0.05);
        fade(word, i === shown ? lerp(1, 0.45, seg(u, 1.0, 1.2)) : 0);
      });
      fade(typeBox, lerp(1, 0.45, seg(u, 1.0, 1.2)));
      fade(slow, seg(u, 0.5, 0.8) * lerp(1, 0.45, seg(u, 1.0, 1.2)));

      // Step 2: the mic records (red, waves) and the full question pops in at once.
      const talk = seg(u, 1.1, 1.3);
      fade(mic, lerp(0.45, 1, talk));
      tint(mic.userData.head as THREE.Mesh, new THREE.Color(INK).lerp(new THREE.Color(RED), talk * (1 - seg(u, 1.7, 1.8))));
      rings.forEach((ring, i) => setWave(ring, (t * 0.7 + i / 3) % 1, 0.3, 1.0, talk * (1 - seg(u, 1.7, 1.8))));
      fade(sayBox, lerp(0.45, 1, talk));
      const pop = seg(u, 1.5, 1.7);
      fade(said, pop);
      resize(said, lerp(0.4, 1, pop));
      fade(easy, seg(u, 1.6, 1.85));
    },
  };
}

/** STT parts: the chat page (mic button) → Flask server → stt.py with faster-whisper → words back. */
function sttPartsScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const pageAt = v(-1.95, 0.2);
  const flaskAt = v(0, 0.2);
  const sttAt = v(1.95, 0.2);
  const parts = [pageAt, flaskAt, sttAt].map((at) => add(group, frame(1.55, 1.7, accent, 0.08), at));
  const names = [
    ['Chat page', 'HTML: mic button'],
    ['Flask server', 'route /api/stt/'],
    ['stt.py', 'faster-whisper'],
  ].map(([name, job], i) => {
    const at = [pageAt, flaskAt, sttAt][i];
    add(group, label(name, { size: 0.15, bold: true, color: accent }), at.clone().add(v(0, 1.1)));
    return add(group, label(job, { size: 0.11 }), at.clone().add(v(0, -0.62)));
  });

  // What is drawn inside each box.
  const mic = add(group, microphone(), pageAt.clone().add(v(0, 0.15)));
  mic.scale.setScalar(0.85);
  const server = add(group, new THREE.Group(), flaskAt.clone().add(v(0, 0.1)));
  [0, 1, 2].forEach((i) => add(server, box(0.8, 0.18, 0.4, '#6b6478', 0.9), v(0, 0.25 - i * 0.24)));
  const lights = [0, 1, 2].map((i) => add(server, orb(GREEN, 0.03, 1.4), v(0.3, 0.25 - i * 0.24, 0.21)));
  const core = add(group, llmCore(accent, 0.36), sttAt.clone().add(v(0, 0.1)));

  // The recording (red ball with sound bars) and the words travelling back.
  const recording = add(group, new THREE.Group());
  add(recording, orb(RED, 0.09, 1.2));
  const bars = add(recording, soundBars(RED, 5), v(0, 0.22));
  bars.scale.setScalar(0.6);
  const words = add(group, label('“What is BI?”', { size: 0.18, bg: GREEN, bold: true }));
  const captions = [
    'You click the mic button on the chat page and speak',
    'Flask receives the recording from the website',
    'stt.py turns the sound into words and sends them back',
  ].map((text) => add(group, label(text, { size: 0.14, bold: true }), v(0, -1.55)));
  const low = v(0, -0.15);

  return {
    group,
    update(u, t) {
      const active = [seg(u, 0, 0.2), seg(u, 1.0, 1.3), seg(u, 2.0, 2.3)];
      parts.forEach((part, i) => fade(part, lerp(0.35, 1, active[i])));
      names.forEach((name, i) => fade(name, lerp(0.4, 1, active[i])));
      captions.forEach((caption, i) => fade(caption, seg(u, i, i + 0.2) * (i < 2 ? 1 - seg(u, i + 0.9, i + 1) : 1)));

      // Step 1: the mic turns red while it records.
      tint(mic.userData.head as THREE.Mesh, new THREE.Color(INK).lerp(new THREE.Color(RED), seg(u, 0.2, 0.4) * (1 - seg(u, 0.9, 1.0))));

      // Step 2: the recording travels to Flask, then on to stt.py.
      const toFlask = seg(u, 0.9, 1.5);
      const toStt = seg(u, 1.6, 2.2);
      recording.position.copy(mix(mix(pageAt.clone().add(low), flaskAt.clone().add(low), toFlask), sttAt.clone().add(low), toStt));
      fade(recording, seg(u, 0.4, 0.6) * (1 - seg(u, 2.15, 2.25)));
      playBars(bars, t, 1);
      lights.forEach((light, i) => fade(light, active[1] * (Math.floor(t * 5 + i) % 3 === 0 ? 1 : 0.25)));

      // Step 3: faster-whisper spins, and the words travel back to the chat page.
      core.rotation.set(t * 0.3, t * 0.5 + seg(u, 2.1, 2.5) * 5, 0);
      fade(core, lerp(0.4, 1, active[2]));
      const back = seg(u, 2.5, 3.1);
      words.position.copy(mix(sttAt.clone().add(v(0, -1.0)), pageAt.clone().add(v(0, -1.0)), back));
      fade(words, seg(u, 2.4, 2.55));
    },
  };
}

/** TTS idea: written text goes in, an artificial voice comes out. */
function ttsIdeaScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const textAt = v(-1.6, 0.35);
  const speakerAt = v(1.65, 0.35);

  const page = add(group, paper(1.1, 1.35, 6), textAt);
  const textLabel = add(group, label('written text', { size: 0.15, bold: true }), textAt.clone().add(v(0, -0.95)));
  const sentence = add(group, label('“BI turns data into insights.”', { size: 0.14, bg: '#3d3550' }), v(0, 1.75));
  const box3d = add(group, speaker(accent), speakerAt);
  const voiceLabel = add(group, label('artificial voice', { size: 0.15, bold: true, color: accent }), speakerAt.clone().add(v(0, -0.95)));
  const rings = [0, 1, 2].map(() => add(group, wave(accent), speakerAt.clone().add(v(-0.35, 0))));
  const bars = add(group, soundBars(accent, 11), v(1.65, -1.25));

  // Letters fly from the page into the speaker and become sound.
  const letters = ['B', 'I', 'd', 'a', 't', 'a', 'i', 'n'].map((c) => add(group, label(c, { size: 0.16, bold: true })));
  const from = textAt.clone().add(v(0.6, 0));
  const to = speakerAt.clone().add(v(-0.3, 0));
  const captionText = add(group, label('Step 1: you have written text', { size: 0.15, bold: true }), v(0, -1.95));
  const captionVoice = add(group, label('Step 2: TTS reads it aloud', { size: 0.15, bold: true, color: GREEN }), v(0, -1.95));

  return {
    group,
    update(u, t) {
      // Step 1: the text appears.
      const show = seg(u, 0, 0.3);
      fade(page, show);
      fade(textLabel, show);
      fade(sentence, seg(u, 0.2, 0.5));
      page.rotation.y = Math.sin(t * 0.6) * 0.2;
      fade(captionText, show * (1 - seg(u, 1.0, 1.15)));

      // Step 2: letters stream into the speaker, which pulses and sends out sound.
      const speak = seg(u, 1.1, 1.35);
      fade(box3d, lerp(0.35, 1, speak));
      fade(voiceLabel, lerp(0.35, 1, speak));
      box3d.scale.setScalar(1 + 0.08 * Math.sin(t * 10) * speak);
      letters.forEach((letter, i) => {
        const k = (t * 0.55 + i / letters.length) % 1;
        letter.position.copy(mix(from, to, k));
        letter.position.y += Math.sin(k * Math.PI) * 0.35;
        fade(letter, speak * Math.sin(k * Math.PI));
      });
      rings.forEach((ring, i) => setWave(ring, (t * 0.7 + i / 3) % 1, 0.35, 1.2, speak));
      fade(bars, speak);
      playBars(bars, t, speak);
      fade(captionVoice, seg(u, 1.1, 1.3));
    },
  };
}

/** TTS steps: text input → processing → analysis → speech generation → audio output. */
function ttsStepsScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const xs = [-2.4, -1.2, 0, 1.2, 2.4];
  const at = xs.map((x, i) => v(x, i % 2 === 0 ? 0.55 : -0.05)); // gentle zigzag so labels never touch
  const names = ['1 Text input', '2 Processing', '3 Analysis', '4 Generation', '5 Audio output'];
  const stations = at.map(() => add(group, new THREE.Group()));
  stations.forEach((s, i) => s.position.copy(at[i]));
  const nameLabels = names.map((n, i) => add(group, label(n, { size: 0.14, bold: true, color: accent }), at[i].clone().add(v(0, 0.78))));

  // 1: a page of text.
  add(stations[0], paper(0.55, 0.7, 4));
  // 2: the text split into its parts: words, punctuation, sentence.
  ['#1f9e85', '#d9733f', '#7a5af8'].forEach((c, i) => add(stations[1], box(0.5 - i * 0.08, 0.13, 0.12, c), v(0, 0.2 - i * 0.2)));
  // 3: pronunciation and pauses: bars of different heights with a gap (a pause).
  [0.25, 0.4, 0.18, 0, 0.32, 0.22].forEach((h, i) => {
    if (h) add(stations[2], box(0.07, h, 0.07, accent), v(-0.25 + i * 0.1, 0));
  });
  // 4: the speech synthesis model.
  const core = add(stations[3], llmCore(accent, 0.3));
  // 5: a speaker with sound waves.
  add(stations[4], speaker(accent)).scale.setScalar(0.7);
  const rings = [0, 1, 2].map(() => add(group, wave(accent), at[4].clone().add(v(-0.32, 0))));

  // A glowing dot carries the text from station to station.
  const dot = add(group, orb(GREEN, 0.07, 1.4));
  const links = at.slice(0, 4).map((a, i) => {
    const link = add(group, beam(accent, 0.01, 0.5)) as THREE.Mesh;
    setBeam(link, a, at[i + 1]);
    return link;
  });
  const captions = [
    'The user enters or uploads written text',
    'The text is split into words, punctuation and sentences',
    'Pronunciation, grammar and pauses are worked out',
    'A speech model turns the text into an artificial voice',
    'The voice plays through speakers, or is saved as an audio file',
  ].map((c) => add(group, label(c, { size: 0.16, bold: true }), v(0, -1.45)));

  return {
    group,
    update(u, t) {
      core.rotation.set(t * 0.3, t * 0.5 + seg(u, 3, 3.8) * 5, 0);
      stations.forEach((s, i) => {
        const on = seg(u, i, i + 0.25); // switched on when its step starts
        const now = on * (1 - seg(u, i + 1, i + 1.2)); // the current step is a bit bigger
        fade(s, lerp(0.3, 1, on));
        fade(nameLabels[i], lerp(0.35, 1, on));
        s.scale.setScalar(1.35 * (1 + 0.15 * now)); // 1.35 = bigger on the projector
        s.rotation.y = i === 3 ? 0 : Math.sin(t * 0.8 + i) * 0.25 * now;
      });
      links.forEach((link, i) => fade(link, lerp(0.15, 0.6, seg(u, i + 0.7, i + 1))));
      captions.forEach((c, i) => fade(c, seg(u, i, i + 0.2) * (i < 4 ? 1 - seg(u, i + 0.9, i + 1) : 1)));

      // The dot rests at the current station and moves to the next one at the end of each step.
      const step = Math.min(4, Math.floor(u));
      const move = step < 4 ? seg(u, step + 0.75, step + 1) : 0;
      dot.position.copy(mix(at[step], at[Math.min(4, step + 1)], move).add(v(0, -0.62)));
      fade(dot, u < 4.5 ? 1 : 0);

      // Step 5: the speaker sends out sound waves.
      rings.forEach((ring, i) => setWave(ring, (t * 0.7 + i / 3) % 1, 0.25, 0.9, seg(u, 4, 4.2)));
    },
  };
}

/** Text-to-speech: click Listen → symbols are removed → pyttsx3 speaks → you hear it. */
function ttsScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const cardAt = v(-0.6, 1.75);
  const coreAt = v(1.35, -0.55);
  const barsAt = v(0, -1.45);
  const speakerAt = v(-1.55, -1.45);

  const card = add(group, new THREE.Group(), cardAt);
  add(card, box(2.6, 0.5, 0.04, '#fffaf0', 0.97));
  add(card, box(2.6, 0.04, 0.05, accent), v(0, 0.23, 0.01));
  add(card, label('SmartBot answer', { size: 0.11, color: '#5b5266' }), v(-0.65, 0, 0.05));
  const listen = add(card, label('Listen', { size: 0.12, bg: accent, bold: true }), v(0.8, 0, 0.06));

  // "**BI** = data -> insights": red pieces are symbols the voice must not read.
  const tokens = [
    { text: '**', bad: true },
    { text: 'BI', bad: false },
    { text: '=', bad: true },
    { text: 'data', bad: false },
    { text: '->', bad: true },
    { text: 'insights', bad: false },
  ];
  const rawAt = tokens.map((_, i) => v(-1.9 + i * 0.62, 0.55));
  const cleanAt = [v(-1.05, 0.55), v(-0.62, 0.55), v(-0.03, 0.55)];
  const tokenLabels = tokens.map((tok) => add(group, label(tok.text, { size: 0.15, bold: true, color: tok.bad ? RED : INK })) as THREE.Sprite);
  const cleanLabel = add(group, label('symbols removed', { size: 0.12, color: GREEN, bold: true }), v(-0.55, 1.05));

  const core = add(group, llmCore(accent, 0.45), coreAt);
  const coreLabel = add(group, label('pyttsx3 speaks', { size: 0.13, bold: true, color: accent }), coreAt.clone().add(v(0, 0.7)));
  const bars = add(group, soundBars(accent), barsAt);
  const box3d = add(group, speaker(accent), speakerAt);
  const rings = [0, 1, 2].map(() => add(group, wave(accent), speakerAt.clone().add(v(-0.1, 0))));
  const hearLabel = add(group, label('you hear it', { size: 0.13, bold: true }), speakerAt.clone().add(v(0, -0.55)));

  return {
    group,
    update(u, t) {
      core.rotation.set(t * 0.3, t * 0.5 + seg(u, 2, 2.8) * 5, 0);

      // Step 1: the answer appears and the Listen button is clicked (it bumps).
      fade(card, seg(u, 0, 0.25));
      resize(listen, 1 + 0.25 * Math.sin(Math.PI * seg(u, 0.4, 0.8)));

      // Step 2: red symbols fall away; the real words slide together.
      let good = 0;
      tokens.forEach((tok, i) => {
        const sprite = tokenLabels[i];
        const appear = seg(u, 0.5 + i * 0.06, 0.8 + i * 0.06);
        if (tok.bad) {
          const fall = seg(u, 1.2, 1.7);
          sprite.position.copy(rawAt[i].clone().add(v(0, -fall * 0.9)));
          sprite.material.rotation = fall * 1.2;
          fade(sprite, appear * (1 - fall));
          return;
        }
        const j = good;
        good += 1;
        const close = seg(u, 1.5, 1.9);
        const into = seg(u, 2.0 + j * 0.1, 2.4 + j * 0.1);
        sprite.position.copy(mix(mix(rawAt[i], cleanAt[j], close), coreAt, into));
        resize(sprite, lerp(1, 0.3, into));
        fade(sprite, appear * (1 - seg(u, 2.3 + j * 0.1, 2.4 + j * 0.1)));
      });
      fade(cleanLabel, seg(u, 1.5, 1.8) * (1 - seg(u, 2.0, 2.2)));

      // Step 3: pyttsx3 turns the words into sound.
      fade(coreLabel, lerp(0.35, 1, seg(u, 2.0, 2.3)));
      core.scale.setScalar(1 + 0.07 * Math.sin(t * 7) * (u > 2.2 && u < 3 ? 1 : 0));
      bars.position.copy(mix(coreAt, barsAt, seg(u, 2.6, 3.1)));
      fade(bars, seg(u, 2.6, 2.9));
      playBars(bars, t, 1);

      // Step 4: the speaker plays it.
      const play = seg(u, 3.0, 3.3);
      fade(box3d, lerp(0.4, 1, play));
      box3d.scale.setScalar(1 + 0.05 * Math.sin(t * 12) * play);
      rings.forEach((ring, i) => setWave(ring, (t * 0.7 + i / 3) % 1, 0.35, 1.0, play));
      fade(hearLabel, seg(u, 3.1, 3.4));
    },
  };
}

/** Study Rescue plan: add topics → score each one → share the week's hours out as days. */
function studyPlanScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  // score = importance × 2 + difficulty × 1.5 (planner.py); hours = 10 a week shared by score.
  const topics = [
    { name: 'History', imp: 2, diff: 2, score: 7, hours: '1.5 h', color: '#8a8299' },
    { name: 'Databases', imp: 5, diff: 4, score: 16, hours: '3.4 h', color: RED },
    { name: 'Algebra', imp: 4, diff: 2, score: 11, hours: '2.3 h', color: '#c9971f' },
    { name: 'Networks', imp: 3, diff: 5, score: 13.5, hours: '2.8 h', color: '#d9733f' },
  ];
  const rank = [3, 0, 2, 1]; // place after sorting: Databases, Networks, Algebra, History
  const rowY = [0.95, 0.35, -0.25, -0.85];
  const cardX = -1.85;
  const dayX = 1.45;

  const formula = add(group, label('score = importance × 2 + difficulty × 1.5', { size: 0.13, bold: true, color: accent }), v(0, 1.62));
  const week = add(group, label('10 hours this week', { size: 0.13, bg: accent, bold: true }), v(dayX + 0.2, 1.62));

  const cards = topics.map((tp) => {
    const card = add(group, new THREE.Group());
    add(card, box(1.15, 0.36, 0.05, new THREE.Color(tp.color).lerp(new THREE.Color('#ffffff'), 0.65), 0.97));
    add(card, box(0.06, 0.36, 0.06, tp.color), v(-0.545, 0, 0.01));
    add(card, label(tp.name, { size: 0.12, bold: true }), v(-0.05, 0.06, 0.05));
    add(card, label(`importance ${tp.imp} · difficulty ${tp.diff}`, { size: 0.075, color: '#5b5266' }), v(-0.02, -0.09, 0.05));
    return card;
  });
  const bars = topics.map((tp) => add(group, box(1, 0.16, 0.06, tp.color)));
  const scores = topics.map((tp) => add(group, label(String(tp.score), { size: 0.12, bold: true })));
  const days = rowY.map((y, i) => {
    const day = add(group, frame(1.9, 0.46, accent, 0.05), v(dayX + 0.2, y));
    add(day, label(`Day ${i + 1}`, { size: 0.1, bold: true, color: accent }), v(-0.72, 0, 0.05));
    return day;
  });
  const hours = topics.map((tp) => add(group, label(tp.hours, { size: 0.11, bg: GREEN, bold: true })));
  const captions = [
    'Step 1: the student adds topics, with importance and difficulty',
    'Step 2: every topic gets a priority score, and the list is sorted',
    'Step 3: the hours are shared out by score, one topic per day',
  ].map((c) => add(group, label(c, { size: 0.15, bold: true }), v(0, -1.6)));

  return {
    group,
    update(u, t) {
      const sort = seg(u, 1.55, 1.95);
      const move = seg(u, 2.25, 2.75);
      topics.forEach((tp, i) => {
        // Step 1: cards drop in one after another, in the order they were typed.
        const show = seg(u, i * 0.18, i * 0.18 + 0.3);
        const y = lerp(rowY[i], rowY[rank[i]], sort);
        const home = v(cardX, y + (1 - show) * 0.4);
        cards[i].position.copy(mix(home, v(dayX + 0.35, rowY[rank[i]], 0.02), move));
        cards[i].rotation.y = Math.sin(t * 0.7 + i) * 0.08 * (1 - move);
        fade(cards[i], show);

        // Step 2: a bar grows with the score; then the rows swap into sorted order.
        const grow = seg(u, 1.0 + i * 0.08, 1.4 + i * 0.08) * (1 - seg(u, 2.0, 2.25));
        const len = (tp.score / 16) * 1.55 * Math.max(grow, 0.001);
        bars[i].scale.x = len;
        bars[i].position.set(-1.2 + len / 2, y, 0);
        fade(bars[i], grow);
        scores[i].position.set(-1.05 + len, y, 0.05);
        fade(scores[i], grow);

        // Step 3: each card moves into its day and gets its hours.
        fade(hours[i], seg(u, 2.6 + rank[i] * 0.08, 2.8 + rank[i] * 0.08));
        hours[i].position.set(dayX + 1.0, rowY[rank[i]], 0.08);
      });
      fade(formula, seg(u, 1.0, 1.2) * (1 - seg(u, 2.0, 2.2)));
      days.forEach((d) => fade(d, seg(u, 2.0, 2.3)));
      fade(week, seg(u, 2.0, 2.3));
      captions.forEach((c, i) => fade(c, seg(u, i, i + 0.2) * (i < 2 ? 1 - seg(u, i + 0.9, i + 1) : 1)));
    },
  };
}

/** Study AI: upload notes → the AI reads them → teach, online search, or a graded quiz. */
function studyTutorScene(accent: string): SceneHandle {
  const group = new THREE.Group();
  const coreAt = v(-0.15, 0.15);
  const outAt = [v(1.75, 1.05), v(1.75, 0.05), v(1.75, -0.95)];

  // The notes: a PDF, a photo of handwritten notes and a text file.
  const notes = [
    { name: 'PDF', y: 0.85 },
    { name: 'photo', y: 0.15 },
    { name: 'notes.txt', y: -0.55 },
  ].map((n, i) => {
    const g = add(group, new THREE.Group(), v(-2.2, n.y));
    if (i === 1) {
      add(g, box(0.5, 0.4, 0.04, '#ffffff', 0.97));
      add(g, box(0.4, 0.3, 0.05, '#7fb3d5'), v(0, 0, 0.01));
      add(g, orb('#f5c542', 0.05, 0.6), v(0.1, 0.07, 0.05));
    } else add(g, paper(0.42, 0.52, 4));
    add(g, label(n.name, { size: 0.11, bold: true }), v(0.55, 0, 0.05));
    return g;
  });
  const core = add(group, llmCore(accent, 0.42), coreAt);
  const coreLabel = add(group, label('Study AI', { size: 0.14, bold: true, color: accent }), coreAt.clone().add(v(0, -0.68)));
  const flyers = [0, 1, 2].map(() => add(group, orb(GREEN, 0.06, 1.2)));

  const modes = ['Teach & analyse', 'Online search', 'Quiz from notes'].map((m, i) =>
    add(group, label(m, { size: 0.12, bg: accent, bold: true }), outAt[i].clone().add(v(0, 0.3))),
  );
  const links = outAt.map((o) => {
    const link = add(group, beam(accent, 0.012, 0.6)) as THREE.Mesh;
    setBeam(link, coreAt.clone().add(v(0.45, 0)), o.clone().add(v(-0.75, 0)));
    return link;
  });

  // Teach: a short summary card.
  const teach = add(group, new THREE.Group(), outAt[0].clone().add(v(0, -0.08)));
  add(teach, box(1.45, 0.32, 0.04, '#fffaf0', 0.97));
  add(teach, label('key points + simple explanation', { size: 0.085 }), v(0, 0, 0.05));
  // Online search: a spinning globe.
  const globe = add(group, new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshBasicMaterial({ color: '#2f7fc1', wireframe: true, transparent: true })), outAt[1].clone().add(v(-0.35, -0.08)));
  const web = add(group, label('+ examples from the web', { size: 0.085 }), outAt[1].clone().add(v(0.35, -0.08)));
  // Quiz: five questions, then marked right or wrong.
  const marks = [true, true, false, true, true];
  const qs = marks.map((_, i) => add(group, label(`Q${i + 1}`, { size: 0.09, bold: true, bg: '#6b6478' }), outAt[2].clone().add(v(-0.62 + i * 0.31, -0.08))));
  const ticks = marks.map((ok, i) => add(group, label(ok ? '✓' : '✗', { size: 0.13, bold: true, color: ok ? GREEN : RED }), outAt[2].clone().add(v(-0.62 + i * 0.31, -0.35))));
  const score = add(group, label('4 / 5', { size: 0.11, bg: GREEN, bold: true }), outAt[2].clone().add(v(0.95, -0.35)));

  const captions = [
    'Step 1: upload notes: PDF, photos or text files',
    'Teach: the AI explains and summarises your notes',
    'Online search: it adds useful examples from the web',
    'Quiz: five questions from your notes, then it grades your answers',
  ].map((c) => add(group, label(c, { size: 0.15, bold: true }), v(0, -1.75)));

  return {
    group,
    update(u, t) {
      core.rotation.set(t * 0.3, t * 0.5, 0);
      fade(coreLabel, lerp(0.35, 1, seg(u, 0.6, 0.9)));
      // Step 1: notes appear, then glowing dots carry them into the AI.
      notes.forEach((n, i) => {
        fade(n, seg(u, i * 0.12, i * 0.12 + 0.3));
        n.rotation.y = Math.sin(t * 0.6 + i) * 0.15;
      });
      flyers.forEach((f, i) => {
        const k = (t * 0.5 + i / 3) % 1;
        f.position.copy(mix(notes[i].position.clone().add(v(0.3, 0)), coreAt, k));
        fade(f, seg(u, 0.4, 0.6) * Math.sin(k * Math.PI) * (1 - seg(u, 1.0, 1.2)));
      });

      // Steps 2-4: one mode lights up at a time; earlier ones stay a little faded.
      modes.forEach((m, i) => {
        const on = seg(u, i + 1, i + 1.25);
        const now = on * (1 - seg(u, i + 2, i + 2.2));
        fade(m, lerp(0.3, 1, on));
        resize(m, 1 + 0.12 * now);
        fade(links[i], lerp(0.1, 0.7, now));
      });
      fade(teach, seg(u, 1.2, 1.5));
      fade(globe, seg(u, 2.2, 2.5));
      fade(web, seg(u, 2.3, 2.6));
      globe.rotation.y = t * 0.8;
      qs.forEach((q, i) => fade(q, seg(u, 3.1 + i * 0.06, 3.3 + i * 0.06)));
      ticks.forEach((tk, i) => fade(tk, seg(u, 3.5 + i * 0.06, 3.7 + i * 0.06)));
      fade(score, seg(u, 3.85, 4.0));
      captions.forEach((c, i) => fade(c, seg(u, i, i + 0.2) * (i < 3 ? 1 - seg(u, i + 0.9, i + 1) : 1)));
    },
  };
}

const builders: Record<SceneName, (accent: string) => SceneHandle> = {
  overview: overviewScene,
  upload: uploadScene,
  chunk: chunkScene,
  embeddings: embeddingsScene,
  retrieve: retrieveScene,
  generate: generateScene,
  memory: memoryScene,
  boundaries: boundariesScene,
  ragIdea: ragIdeaScene,
  rag: ragScene,
  stt: sttScene,
  sttIdea: sttIdeaScene,
  sttParts: sttPartsScene,
  tts: ttsScene,
  ttsIdea: ttsIdeaScene,
  ttsSteps: ttsStepsScene,
  studyPlan: studyPlanScene,
  studyTutor: studyTutorScene,
};

export function buildScene(name: SceneName, accent: string): SceneHandle {
  return builders[name](accent);
}

/** Free GPU memory of a scene that is no longer shown. */
export function disposeScene(group: THREE.Object3D) {
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    (Array.isArray(m) ? m : [m]).forEach((mat) => {
      const map = (mat as THREE.SpriteMaterial).map;
      if (map && !map.userData.shared) map.dispose();
      mat.dispose();
    });
  });
}
