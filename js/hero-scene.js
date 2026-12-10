/*
  Hero scene: one house, drawn and then built in 7 stages.

  Everything is a pure function of two numbers:
    t      0 → 6   scroll position through the stages (stage k is at rest at t = k - 1)
    intro  0 → 1   the floor plan drawing itself on page load

  The house is a generic ground + 2 floor house modelled in code. It is an
  illustration of the process, not one of the company's projects.
*/
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ---------- palette (kept in step with css/styles.css) ---------- */
const C = {
  paper: 0xebedea,
  graph: 0xd2dae4,
  blue: 0x2f5fa7,
  blueFill: 0xcbd7ec,
  lime: 0xf8f8f3,
  nylon: 0xf2b21b,
  soil: 0xa19580,
  pit: 0x6f624f,
  heap: 0x8d7d65,
  timber: 0x8f7048,
  concreteFresh: 0x7d807b,
  concrete: 0xaeb1ab,
  rebar: 0x5b4636,
  prop: 0xe0a81c,
  brick: 0xa65b40,
  frameWhite: 0xf3f2ed,
  wallPaint: 0xcdd1cb,
  accent: 0x2b3840,
  stone: 0x5f645e,
  stepStone: 0x9c9e97,
  glass: 0x50708e,
  windowFrame: 0x27323a,
  teak: 0x7a4e2d,
  tank: 0x222829,
  paving: 0xcacac2,
  lawn: 0x7f9b60,
  asphalt: 0x737674,
  groundFinal: 0xb7baad,
  leaf: 0x4f7a45,
  leafDark: 0x3d6a3c,
  trunk: 0x86765f,
  hillsFar: 0xc6cfd3,
  hillsNear: 0xadbac0,
  sea: 0xa2b8c7,
};

/* ---------- helpers ---------- */
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeOutBack = (x) => {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return x <= 0 ? 0 : 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const TINY = 1e-4;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- the building ---------- */
const GX = [-4.2, -1.4, 1.4, 4.2]; // column grid along X (left → right)
const GZ = [-5.0, -1.7, 1.6, 5.0]; // column grid along Z (back → front)
const PL = 0.6; // plinth top
const FH = 3.0; // floor to floor
const LV = [PL, PL + FH, PL + 2 * FH, PL + 3 * FH]; // slab tops: 0.6, 3.6, 6.6, 9.6
const ST = 0.15; // slab thickness
const BD = 0.45; // beam depth
const BW = 0.23; // beam width
const CS = 0.32; // column size
const WT = 0.23; // outer wall thickness
const IT = 0.115; // inner wall thickness
const HALF = CS / 2;
const X0 = GX[0] - HALF; // outer faces of the frame
const X1 = GX[3] + HALF;
const Z0 = GZ[0] - HALF;
const Z1 = GZ[3] + HALF;
const BAL = { x0: GX[1] - HALF, z1: 6.2 }; // front cantilever (balconies + roof overhang)
const MUMTY = { x0: GX[0], x1: GX[1], z0: GZ[1], z1: GZ[2], top: LV[3] + 2.7, slabT: 0.12 };
const PLOT = { x0: -5.8, x1: 5.8, z0: -6.4, z1: 8.6 };
const PIT = 1.5; // pit size
const PIT_DEPTH = 1.6;

/*
  Openings, per facade → per bay → per floor (ground, first, second).
  kind: win | mainDoor | glassDoor
*/
const W = (w, sill, h) => ({ kind: 'win', w, sill, h });
const FRONT = [
  [W(1.5, 0.9, 1.2), W(1.5, 0.9, 1.2), W(1.5, 0.9, 1.2)],
  [{ kind: 'mainDoor', w: 1.1, sill: 0, h: 2.1 }, { kind: 'glassDoor', w: 1.0, sill: 0, h: 2.1 }, { kind: 'glassDoor', w: 1.0, sill: 0, h: 2.1 }],
  [W(1.8, 0.9, 1.2), W(1.8, 0.6, 1.5), W(1.8, 0.6, 1.5)],
];
const BACK = [
  [W(1.2, 0.9, 1.2), W(1.2, 0.9, 1.2), W(1.2, 0.9, 1.2)],
  [W(0.9, 1.5, 0.6), W(0.9, 1.5, 0.6), W(0.9, 1.5, 0.6)],
  [W(1.2, 0.9, 1.2), W(1.2, 0.9, 1.2), W(1.2, 0.9, 1.2)],
];
const RIGHT = [
  [W(1.2, 0.9, 1.2), W(1.2, 0.9, 1.2), W(1.2, 0.9, 1.2)],
  [W(1.5, 0.9, 1.2), W(1.5, 0.9, 1.2), W(1.5, 0.9, 1.2)],
  [W(1.5, 0.9, 1.2), W(1.5, 0.9, 1.2), W(1.5, 0.9, 1.2)],
];
const LEFT = [
  [W(1.2, 0.9, 1.2), W(1.2, 0.9, 1.2), W(1.2, 0.9, 1.2)],
  [W(0.6, 0.6, 1.5), W(0.6, 0.6, 1.5), W(0.6, 0.6, 1.5)],
  [W(1.5, 0.9, 1.2), W(1.5, 0.9, 1.2), W(1.5, 0.9, 1.2)],
];
// facade descriptors: axis = direction the wall runs, line = grid line, out = outward sign, grid = bay edges
const FACADES = [
  { name: 'front', axis: 'x', line: GZ[3], out: 1, grid: GX, open: FRONT },
  { name: 'back', axis: 'x', line: GZ[0], out: -1, grid: GX, open: BACK },
  { name: 'right', axis: 'z', line: GX[3], out: 1, grid: GZ, open: RIGHT },
  { name: 'left', axis: 'z', line: GX[0], out: -1, grid: GZ, open: LEFT },
];

/* Camera at rest for each stage. w × h: the area (metres) to keep in view. */
const KEYS = [
  { az: 90, el: 89.95, fov: 22, tx: -0.6, ty: 0, tz: 1.05, w: 19.2, h: 15.6 },
  { az: 38, el: 24, fov: 30, tx: 0.3, ty: 5.3, tz: 0.9, w: 18, h: 17.2 },
  { az: 30, el: 40, fov: 30, tx: 0.2, ty: -0.3, tz: 0.8, w: 15.5, h: 11.5 },
  { az: 34, el: 34, fov: 30, tx: 0.2, ty: -0.7, tz: 0.6, w: 14.5, h: 10.5 },
  { az: 40, el: 22, fov: 30, tx: 0.2, ty: 1.9, tz: 0.4, w: 15.5, h: 11.5 },
  { az: 42, el: 16, fov: 30, tx: 0.3, ty: 6.1, tz: 0.6, w: 18.5, h: 17.2 },
  { az: 34, el: 7, fov: 30, tx: 0.5, ty: 6.3, tz: 1.3, w: 19.5, h: 17.6 },
];
export const STAGE_COUNT = 7;
export const MAX_T = 6;

/* ---------- geometry helpers ---------- */
function mergeGeometries(list) {
  // list: [{ geometry, matrix }]  → one non-indexed geometry with position + normal
  let count = 0;
  const parts = list.map(({ geometry, matrix }) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (matrix) g.applyMatrix4(matrix);
    count += g.attributes.position.count;
    return g;
  });
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o);
    nor.set(g.attributes.normal.array, o);
    o += g.attributes.position.array.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

const boxGeo = (w, h, d, ax = 0, ay = 0, az = 0) => new THREE.BoxGeometry(w, h, d).translate(ax, ay, az);

function rectPath(x0, y0, x1, y1, path = new THREE.Path()) {
  path.moveTo(x0, y0);
  path.lineTo(x1, y0);
  path.lineTo(x1, y1);
  path.lineTo(x0, y1);
  path.lineTo(x0, y0);
  return path;
}

/* A wall panel L long, H high, WT thick, centred on its line, with window holes and an optional door notch. */
function wallPanelGeometry(L, H, openings, thickness = WT) {
  const shape = new THREE.Shape();
  const door = openings.find((o) => o.sill <= 0.001);
  if (door) {
    const a = door.u - door.w / 2;
    const b = door.u + door.w / 2;
    shape.moveTo(0, 0);
    shape.lineTo(a, 0);
    shape.lineTo(a, door.h);
    shape.lineTo(b, door.h);
    shape.lineTo(b, 0);
    shape.lineTo(L, 0);
    shape.lineTo(L, H);
    shape.lineTo(0, H);
    shape.lineTo(0, 0);
  } else {
    rectPath(0, 0, L, H, shape);
  }
  for (const o of openings) {
    if (o === door) continue;
    shape.holes.push(rectPath(o.u - o.w / 2, o.sill, o.u + o.w / 2, o.sill + o.h));
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  g.translate(0, 0, -thickness / 2);
  return g;
}

function ringGeometry(w, h, inset, depth) {
  const s = rectPath(-w / 2, -h / 2, w / 2, h / 2, new THREE.Shape());
  s.holes.push(rectPath(-w / 2 + inset, -h / 2 + inset, w / 2 - inset, h / 2 - inset));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

/* Segments helper for fat lines: push(x1,y1,z1,x2,y2,z2) */
class Segs {
  constructor() {
    this.a = [];
  }
  add(x1, y1, z1, x2, y2, z2) {
    this.a.push(x1, y1, z1, x2, y2, z2);
    return this;
  }
  // flat line on the ground plane at height y
  flat(x1, z1, x2, z2, y = 0) {
    return this.add(x1, y, z1, x2, y, z2);
  }
  rect(x0, z0, x1, z1, y = 0) {
    this.flat(x0, z0, x1, z0, y).flat(x1, z0, x1, z1, y).flat(x1, z1, x0, z1, y).flat(x0, z1, x0, z0, y);
    return this;
  }
  circle(cx, cz, r, y = 0, n = 40, a0 = 0, a1 = TAU) {
    for (let i = 0; i < n; i++) {
      const p = a0 + ((a1 - a0) * i) / n;
      const q = a0 + ((a1 - a0) * (i + 1)) / n;
      this.flat(cx + Math.cos(p) * r, cz + Math.sin(p) * r, cx + Math.cos(q) * r, cz + Math.sin(q) * r, y);
    }
    return this;
  }
  get count() {
    return this.a.length / 6;
  }
}

function fatLines(segs, { color, width = 1.2, opacity = 1, dashed = false, dash = 0.6, gap = 0.25, transparent = true }) {
  const geo = new LineSegmentsGeometry();
  geo.setPositions(segs.a instanceof Float32Array ? segs.a : new Float32Array(segs.a));
  const mat = new LineMaterial({
    color,
    linewidth: width,
    transparent,
    opacity,
    dashed,
    dashSize: dash,
    gapSize: gap,
    worldUnits: false,
    toneMapped: false,
  });
  const line = new LineSegments2(geo, mat);
  if (dashed) line.computeLineDistances();
  line.frustumCulled = false;
  line.userData.count = segs.count ?? segs.a.length / 6;
  return line;
}

/* Text drawn on a canvas, laid flat on the ground. */
function flatLabel(text, { height = 0.34, color = '#2f5fa7', weight = 600, font = '"Anek Latin", sans-serif', stretch = '87.5%' } = {}) {
  const px = 96;
  const pad = 10;
  const c = document.createElement('canvas');
  let ctx = c.getContext('2d');
  const fontStr = `${weight} ${px}px ${font}`;
  ctx.font = fontStr;
  try {
    ctx.fontStretch = stretch === '75%' ? 'condensed' : 'semi-condensed';
  } catch (e) {
    /* older browsers */
  }
  const w = Math.ceil(ctx.measureText(text).width) + pad * 2;
  const h = px + pad * 2;
  c.width = w;
  c.height = h;
  ctx = c.getContext('2d');
  ctx.font = fontStr;
  try {
    ctx.fontStretch = stretch === '75%' ? 'condensed' : 'semi-condensed';
  } catch (e) {
    /* older browsers */
  }
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, w / 2, h / 2 + px * 0.06);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const worldH = height * (h / px);
  const geo = new THREE.PlaneGeometry(worldH * (w / h), worldH);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, mat);
  return m;
}

/* ====================================================================== */

export async function createHeroScene(canvas, options = {}) {
  const small = !!options.small;
  const fontFamily = options.fontFamily || '"Anek Latin", sans-serif';

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: !!options.preserveDrawingBuffer,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.maxPixelRatio || (small ? 1.75 : 2)));
  // transparent on the page (the CSS background shows through); opaque when exporting pictures
  if (options.opaqueBackground) renderer.setClearColor(C.paper, 1);
  else renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.paper, 60, 160);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(22, 1, 0.5, 500);

  /* lights */
  const hemi = new THREE.HemisphereLight(0xf1f4f6, 0xa99f8c, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.15);
  sun.position.set(-9, 22, 16);
  sun.target.position.set(0, 3, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  sun.shadow.camera.left = -17;
  sun.shadow.camera.right = 17;
  sun.shadow.camera.top = 17;
  sun.shadow.camera.bottom = -17;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 70;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const sunNeutral = new THREE.Color(0xffffff);
  const sunWarm = new THREE.Color(0xffead0);

  if (document.fonts && document.fonts.load) {
    try {
      await document.fonts.load(`600 96px ${fontFamily}`);
    } catch (e) {
      /* fall back to system font in labels */
    }
  }

  const anims = []; // driven by t
  const anim = (a, b, fn, ease = easeOut) => anims.push({ a, b, fn, ease, last: -1 });
  const color = (hex) => new THREE.Color(hex);
  const std = (hex, extra = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9, metalness: 0, ...extra });

  const shadowy = (m, cast = true) => {
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  };

  /* ================= PLAN 1: paper, graph grid, floor plan ================= */
  const paper = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: C.paper, toneMapped: false })
  );
  paper.position.y = -0.03;
  scene.add(paper);

  const graphSegs = new Segs();
  for (let i = -40; i <= 40; i++) {
    graphSegs.flat(i, -40, i, 40, -0.01);
    graphSegs.flat(-40, i, 40, i, -0.01);
  }
  const graphGeo = new THREE.BufferGeometry();
  graphGeo.setAttribute('position', new THREE.Float32BufferAttribute(graphSegs.a, 3));
  const graph = new THREE.LineSegments(
    graphGeo,
    new THREE.LineBasicMaterial({ color: C.graph, transparent: true, opacity: 1, toneMapped: false })
  );
  scene.add(graph);

  const plan = new THREE.Group();
  scene.add(plan);
  const planLines = []; // { obj, a, b } drawn progressively by intro
  const planFades = []; // { mat, a, b, base } faded in by intro
  const Y = { fill: 0.004, col: 0.006, line: 0.008, label: 0.011 };

  // -- wall runs: returns solid pieces and draws them
  const fillQuads = new Segs(); // reuse as raw float list of quads (x0,z0,x1,z1)
  const wallOutline = new Segs();
  const innerOutline = new Segs();
  const openingSymbols = new Segs();
  const doorSwings = new Segs();

  const toXZ = (axis, u, n) => (axis === 'x' ? [u, n] : [n, u]);
  function planRun({ axis, line, from, to, thick, openings = [], capEnds = false, target }) {
    const ops = [...openings].sort((p, q) => p.c - q.c);
    const pieces = [];
    let cur = from;
    let capCur = capEnds;
    for (const o of ops) {
      pieces.push([cur, o.c - o.w / 2, capCur, true]);
      cur = o.c + o.w / 2;
      capCur = true;
    }
    pieces.push([cur, to, capCur, capEnds]);
    const n0 = line - thick / 2;
    const n1 = line + thick / 2;
    for (const [a, b, capA, capB] of pieces) {
      if (b - a < 0.01) continue;
      const [x0, z0] = toXZ(axis, a, n0);
      const [x1, z1] = toXZ(axis, b, n1);
      fillQuads.a.push(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1));
      const p = (u, n) => toXZ(axis, u, n);
      target.flat(...p(a, n0), ...p(b, n0), Y.line);
      target.flat(...p(a, n1), ...p(b, n1), Y.line);
      if (capA) target.flat(...p(a, n0), ...p(a, n1), Y.line);
      if (capB) target.flat(...p(b, n0), ...p(b, n1), Y.line);
    }
    for (const o of ops) {
      const a = o.c - o.w / 2;
      const b = o.c + o.w / 2;
      const p = (u, n) => toXZ(axis, u, n);
      if (o.type === 'win') {
        openingSymbols.flat(...p(a, n0), ...p(b, n0), Y.line);
        openingSymbols.flat(...p(a, line), ...p(b, line), Y.line);
        openingSymbols.flat(...p(a, n1), ...p(b, n1), Y.line);
      } else if (o.type === 'door') {
        // hinge at a (dir +1) or b (dir -1); swing to side s (+1 / -1 in n)
        const dir = o.hinge === 'b' ? -1 : 1;
        const hu = o.hinge === 'b' ? b : a;
        const s = o.swing;
        const hn = s > 0 ? n1 : n0;
        doorSwings.flat(...p(hu, hn), ...p(hu, hn + s * o.w), Y.line);
        const N = 14;
        for (let i = 0; i < N; i++) {
          const t0 = (i / N) * (Math.PI / 2);
          const t1 = ((i + 1) / N) * (Math.PI / 2);
          doorSwings.flat(
            ...p(hu + dir * o.w * Math.sin(t0), hn + s * o.w * Math.cos(t0)),
            ...p(hu + dir * o.w * Math.sin(t1), hn + s * o.w * Math.cos(t1)),
            Y.line
          );
        }
      }
    }
  }

  // exterior walls (ground floor)
  const win = (c, w) => ({ c, w, type: 'win' });
  planRun({ axis: 'x', line: GZ[3], from: GX[0] - WT / 2, to: GX[3] + WT / 2, thick: WT, capEnds: true, target: wallOutline,
    openings: [win(-2.8, 1.5), { c: 0, w: 1.1, type: 'door', hinge: 'a', swing: -1 }, win(2.8, 1.8)] });
  planRun({ axis: 'x', line: GZ[0], from: GX[0] - WT / 2, to: GX[3] + WT / 2, thick: WT, capEnds: true, target: wallOutline,
    openings: [win(-2.8, 1.2), win(0, 0.9), win(2.8, 1.2)] });
  planRun({ axis: 'z', line: GX[3], from: GZ[0] + WT / 2, to: GZ[3] - WT / 2, thick: WT, target: wallOutline,
    openings: [win(-3.35, 1.2), win(-0.05, 1.5), win(3.3, 1.5)] });
  planRun({ axis: 'z', line: GX[0], from: GZ[0] + WT / 2, to: GZ[3] - WT / 2, thick: WT, target: wallOutline,
    openings: [win(-3.35, 1.2), win(-0.05, 0.6), win(3.3, 1.5)] });
  // interior walls
  planRun({ axis: 'z', line: GX[1], from: GZ[0] + WT / 2, to: GZ[3] - WT / 2, thick: IT, target: innerOutline,
    openings: [{ c: 3.75, w: 0.9, type: 'door', hinge: 'b', swing: -1 }, { c: -0.05, w: 1.1, type: 'open' }, { c: -2.65, w: 0.9, type: 'door', hinge: 'a', swing: -1 }] });
  planRun({ axis: 'x', line: GZ[1], from: GX[1] + IT / 2, to: GX[3] - WT / 2, thick: IT, target: innerOutline,
    openings: [{ c: 0, w: 1.7, type: 'open' }] });
  planRun({ axis: 'z', line: GX[2], from: GZ[0] + WT / 2, to: GZ[1] - IT / 2, thick: IT, target: innerOutline,
    openings: [{ c: -2.9, w: 0.9, type: 'door', hinge: 'a', swing: 1 }] });
  planRun({ axis: 'x', line: GZ[2], from: GX[0] + WT / 2, to: GX[1] - IT / 2, thick: IT, target: innerOutline });
  planRun({ axis: 'x', line: GZ[1], from: GX[0] + WT / 2, to: GX[1] - IT / 2, thick: IT, target: innerOutline });

  // wall poché
  {
    const q = fillQuads.a;
    const pos = [];
    for (let i = 0; i < q.length; i += 4) {
      const [x0, z0, x1, z1] = [q[i], q[i + 1], q[i + 2], q[i + 3]];
      pos.push(x0, Y.fill, z0, x0, Y.fill, z1, x1, Y.fill, z1, x0, Y.fill, z0, x1, Y.fill, z1, x1, Y.fill, z0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.MeshBasicMaterial({ color: C.blueFill, transparent: true, opacity: 0, toneMapped: false, side: THREE.DoubleSide, depthWrite: false });
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = 1;
    plan.add(m);
    planFades.push({ mat, a: 0.42, b: 0.62 });
  }
  // column squares
  {
    const pos = [];
    for (const x of GX) for (const z of GZ) {
      const [x0, z0, x1, z1] = [x - HALF, z - HALF, x + HALF, z + HALF];
      pos.push(x0, Y.col, z0, x0, Y.col, z1, x1, Y.col, z1, x0, Y.col, z0, x1, Y.col, z1, x1, Y.col, z0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.MeshBasicMaterial({ color: C.blue, transparent: true, opacity: 0, toneMapped: false, side: THREE.DoubleSide, depthWrite: false });
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = 2;
    plan.add(m);
    planFades.push({ mat, a: 0.24, b: 0.36 });
  }

  // plot boundary (chain line)
  const plotSegs = new Segs().rect(PLOT.x0, PLOT.z0, PLOT.x1, PLOT.z1, Y.line);
  // grid axes with bubbles
  const axisSegs = new Segs();
  const bubbleSegs = new Segs();
  const bubbleR = 0.42;
  const zBubbleX = -7.05; // bubbles for lines of constant z, on the −X side (top of screen in plan view)
  const xBubbleZ = -7.65; // bubbles for lines of constant x, on the −Z side (right of screen)
  for (const x of GX) {
    axisSegs.flat(x, xBubbleZ + bubbleR, x, 7.0, Y.line);
    bubbleSegs.circle(x, xBubbleZ, bubbleR, Y.line, 28);
  }
  for (const z of GZ) {
    axisSegs.flat(zBubbleX + bubbleR, z, 6.95, z, Y.line);
    bubbleSegs.circle(zBubbleX, z, bubbleR, Y.line, 28);
  }

  // stairs: dog-legged, inside the stair bay
  const stairSegs = new Segs();
  {
    const xa = GX[0] + WT / 2;
    const xb = GX[1] - IT / 2;
    const xm = (xa + xb) / 2;
    const za = GZ[1] + IT / 2; // back
    const zb = GZ[2] - IT / 2; // front
    const landing = za + 1.15;
    stairSegs.flat(xa, landing, xb, landing, Y.line);
    for (let z = landing + 0.26; z < zb - 0.05; z += 0.26) stairSegs.flat(xa, z, xb, z, Y.line);
    stairSegs.flat(xm - 0.05, landing, xm - 0.05, zb, Y.line).flat(xm + 0.05, landing, xm + 0.05, zb, Y.line);
    // walking line with arrow
    const wl = (xa + xm) / 2;
    const wr = (xm + xb) / 2;
    stairSegs.flat(wl, zb - 0.25, wl, landing - 0.55, Y.line);
    stairSegs.flat(wl, landing - 0.55, wr, landing - 0.55, Y.line);
    stairSegs.flat(wr, landing - 0.55, wr, zb - 0.6, Y.line);
    stairSegs.flat(wr, zb - 0.6, wr - 0.14, zb - 0.84, Y.line).flat(wr, zb - 0.6, wr + 0.14, zb - 0.84, Y.line);
  }

  // dimension lines: along Z on the +X side, along X on the +Z side
  const dimSegs = new Segs();
  const tick = (x, z) => dimSegs.flat(x - 0.14, z - 0.14, x + 0.14, z + 0.14, Y.line);
  const DZX = [5.75, 6.5]; // chain, overall
  for (const z of GZ) {
    dimSegs.flat(X1 + 0.2, z, DZX[0] + 0.15, z, Y.line);
    tick(DZX[0], z);
  }
  dimSegs.flat(DZX[0], GZ[0], DZX[0], GZ[3], Y.line);
  dimSegs.flat(X1 + 0.2, GZ[0] - 0.0001, DZX[1] + 0.15, GZ[0], Y.line);
  dimSegs.flat(X1 + 0.2, GZ[3] + 0.0001, DZX[1] + 0.15, GZ[3], Y.line);
  dimSegs.flat(DZX[1], GZ[0], DZX[1], GZ[3], Y.line);
  tick(DZX[1], GZ[0]);
  tick(DZX[1], GZ[3]);
  const DXZ = [9.25, 10.0];
  for (const x of GX) {
    dimSegs.flat(x, PLOT.z1 + 0.2, x, DXZ[0] + 0.15, Y.line);
    tick(x, DXZ[0]);
  }
  dimSegs.flat(GX[0], DXZ[0], GX[3], DXZ[0], Y.line);
  dimSegs.flat(GX[0], DXZ[0] + 0.15, GX[0], DXZ[1] + 0.15, Y.line);
  dimSegs.flat(GX[3], DXZ[0] + 0.15, GX[3], DXZ[1] + 0.15, Y.line);
  dimSegs.flat(GX[0], DXZ[1], GX[3], DXZ[1], Y.line);
  tick(GX[0], DXZ[1]);
  tick(GX[3], DXZ[1]);

  // north arrow (top-right of the sheet)
  const NA = { x: -6.75, z: -7.45 };
  const northSegs = new Segs();
  northSegs.circle(NA.x, NA.z, 0.5, Y.line, 32);
  northSegs.flat(NA.x + 0.42, NA.z, NA.x - 0.62, NA.z, Y.line);
  northSegs.flat(NA.x - 0.62, NA.z, NA.x - 0.3, NA.z - 0.17, Y.line).flat(NA.x - 0.62, NA.z, NA.x - 0.3, NA.z + 0.17, Y.line);

  const addPlanLines = (segs, a, b, style) => {
    const obj = fatLines(segs, style);
    obj.renderOrder = 3;
    plan.add(obj);
    planLines.push({ obj, a, b, n: obj.userData.count });
    return obj;
  };
  addPlanLines(plotSegs, 0.0, 0.12, { color: C.blue, width: 1.0, dashed: true, dash: 0.9, gap: 0.3 });
  addPlanLines(axisSegs, 0.06, 0.26, { color: C.blue, width: 0.9, dashed: true, dash: 0.7, gap: 0.22 });
  addPlanLines(bubbleSegs, 0.18, 0.3, { color: C.blue, width: 1.1 });
  addPlanLines(wallOutline, 0.28, 0.55, { color: C.blue, width: 1.7 });
  addPlanLines(innerOutline, 0.46, 0.66, { color: C.blue, width: 1.3 });
  addPlanLines(openingSymbols, 0.58, 0.74, { color: C.blue, width: 1.0 });
  addPlanLines(doorSwings, 0.62, 0.8, { color: C.blue, width: 1.0 });
  addPlanLines(stairSegs, 0.7, 0.86, { color: C.blue, width: 1.0 });
  addPlanLines(dimSegs, 0.76, 0.93, { color: C.blue, width: 0.9 });
  addPlanLines(northSegs, 0.84, 0.95, { color: C.blue, width: 1.1 });

  // labels: laid flat, rotated so they read upright in the plan view (screen up = −X)
  const labelGroup = new THREE.Group();
  plan.add(labelGroup);
  const addLabel = (text, x, z, opts) => {
    const m = flatLabel(text, { font: fontFamily, ...opts });
    m.rotation.y = opts?.vertical ? Math.PI : Math.PI / 2; // geometry lies flat; turn so text "up" points −X (or +Z for vertical dims)
    m.position.set(x, Y.label, z);
    m.renderOrder = 4;
    labelGroup.add(m);
    planFades.push({ mat: m.material, a: opts?.a ?? 0.84, b: opts?.b ?? 1.0 });
    return m;
  };
  const letters = ['A', 'B', 'C', 'D'];
  GX.forEach((x, i) => addLabel(letters[i], x, xBubbleZ, { height: 0.42, a: 0.3, b: 0.42 }));
  GZ.forEach((z, i) => addLabel(String(GZ.length - i), zBubbleX, z, { height: 0.42, a: 0.3, b: 0.42 }));
  addLabel('N', NA.x - 0.95, NA.z, { height: 0.36, a: 0.9, b: 1 });
  const room = (name, size, x, z) => {
    addLabel(name, x - 0.27, z, { height: 0.36, weight: 650 });
    if (size) addLabel(size, x + 0.3, z, { height: 0.26, weight: 500 });
  };
  room('Living', `18'-4" x 22'-0"`, 0.1, 2.75);
  room('Bedroom', `9'-2" x 11'-2"`, -2.8, 3.3);
  room('Bedroom', `9'-2" x 10'-10"`, -2.8, -3.35);
  room('Dining', `9'-2" x 10'-10"`, 0, -3.35);
  room('Kitchen', `9'-2" x 10'-10"`, 2.8, -3.35);
  // dimension figures: along the horizontal dims sit above the line; vertical dims read bottom → top
  const dimTxt = (text, x, z, vertical = false) =>
    addLabel(text, x, z, { height: 0.26, weight: 550, a: 0.86, b: 1, vertical });
  dimTxt(`10'-10"`, DZX[0] - 0.24, (GZ[0] + GZ[1]) / 2);
  dimTxt(`10'-10"`, DZX[0] - 0.24, (GZ[1] + GZ[2]) / 2);
  dimTxt(`11'-2"`, DZX[0] - 0.24, (GZ[2] + GZ[3]) / 2);
  dimTxt(`32'-10"`, DZX[1] - 0.24, 0);
  dimTxt(`9'-2"`, (GX[0] + GX[1]) / 2, DXZ[0] + 0.24, true);
  dimTxt(`9'-2"`, (GX[1] + GX[2]) / 2, DXZ[0] + 0.24, true);
  dimTxt(`9'-2"`, (GX[2] + GX[3]) / 2, DXZ[0] + 0.24, true);
  dimTxt(`27'-7"`, 0, DXZ[1] + 0.24, true);

  /* ================= BUILDING MESHES (final positions) ================= */
  const ghostSources = []; // meshes whose outlines make the Plan 2 line drawing
  const building = new THREE.Group();
  scene.add(building);

  // ---- concrete pour groups
  const pours = [];
  const pourGroup = (name, end, paintHex) => {
    const mat = std(C.concreteFresh);
    const p = { name, mat, end, paint: color(paintHex) };
    pours.push(p);
    return p;
  };
  const fresh = color(C.concreteFresh);
  const cured = color(C.concrete);

  // footings, pedestals, plinth beams, plinth fill
  const pFoot = pourGroup('footings', 2.6, C.concrete);
  const pPed = pourGroup('pedestals', 2.8, C.stone);
  const pPB = pourGroup('plinthBeams', 3.22, C.stone);
  const pPlinth = pourGroup('plinth', 3.32, C.stone);
  const footings = [];
  const pedestals = [];
  let k = 0;
  for (const x of GX) for (const z of GZ) {
    const f = shadowy(new THREE.Mesh(boxGeo(1.2, 0.35, 1.2, 0, 0.175, 0), pFoot.mat));
    f.position.set(x, -PIT_DEPTH + 0.05, z);
    building.add(f);
    footings.push(f);
    const pd = shadowy(new THREE.Mesh(boxGeo(CS, PL + PIT_DEPTH - 0.4, CS, 0, (PL + PIT_DEPTH - 0.4) / 2, 0), pPed.mat));
    pd.position.set(x, -PIT_DEPTH + 0.4, z);
    building.add(pd);
    pedestals.push(pd);
    const s = k * 0.004;
    anim(2.44 + s, 2.56 + s, (v) => setScaleY(f, v));
    anim(2.6 + s, 2.74 + s, (v) => setScaleY(pd, v), easeInOut);
    k++;
  }

  // beams along each grid line at a given top level; returns meshes
  const beamsAt = (yTop, mat, depth = BD, width = BW) => {
    const out = [];
    for (const z of GZ) {
      const len = GX[3] - GX[0];
      const m = shadowy(new THREE.Mesh(boxGeo(len, depth, width, len / 2, -depth / 2, 0), mat));
      m.position.set(GX[0], yTop, z);
      m.userData.axis = 'x';
      out.push(m);
    }
    for (const x of GX) {
      const len = GZ[3] - GZ[0];
      const m = shadowy(new THREE.Mesh(boxGeo(width, depth, len, 0, -depth / 2, len / 2), mat));
      m.position.set(x, yTop, GZ[0]);
      m.userData.axis = 'z';
      out.push(m);
    }
    out.forEach((m) => building.add(m));
    return out;
  };
  const growBeams = (beams, a, step, dur) =>
    beams.forEach((m, j) =>
      anim(a + j * step, a + j * step + dur, (v) => (m.userData.axis === 'x' ? setScaleX(m, v) : setScaleZ(m, v)))
    );

  const plinthBeams = beamsAt(PL, pPB.mat);
  growBeams(plinthBeams, 3.1, 0.01, 0.06);

  const plinth = shadowy(new THREE.Mesh(boxGeo(X1 - X0, PL, Z1 - Z0, (X1 - X0) / 2, PL / 2, (Z1 - Z0) / 2), pPlinth.mat));
  plinth.position.set(X0, 0, Z0);
  building.add(plinth);
  ghostSources.push(plinth);
  anim(3.2, 3.32, (v) => setScaleY(plinth, v), easeInOut);

  // columns per level
  const colMats = [];
  const columnsAt = (y0, y1, mat, onlyGrid) => {
    const out = [];
    for (const x of GX) for (const z of GZ) {
      if (onlyGrid && !onlyGrid(x, z)) continue;
      const h = y1 - y0;
      const m = shadowy(new THREE.Mesh(boxGeo(CS, h, CS, 0, h / 2, 0), mat));
      m.position.set(x, y0, z);
      building.add(m);
      out.push(m);
    }
    return out;
  };
  const stubsGeo = (() => {
    const list = [];
    const o = HALF - 0.05;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      list.push({ geometry: boxGeo(0.028, 0.7, 0.028, sx * o, 0.35, sz * o) });
    }
    return mergeGeometries(list);
  })();
  const rebarMat = std(C.rebar, { roughness: 0.6, metalness: 0.4 });
  const stubsOn = (cols, yTop) =>
    cols.map((c) => {
      const m = new THREE.Mesh(stubsGeo, rebarMat);
      m.castShadow = true;
      m.position.set(c.position.x, yTop, c.position.z);
      building.add(m);
      return m;
    });
  const riseColumns = (cols, stubs, a, step, dur) =>
    cols.forEach((c, i) => {
      const s = a + i * step;
      anim(s, s + dur, (v) => setScaleY(c, v), easeInOut);
      if (stubs) anim(s + dur * 0.8, s + dur * 1.2, (v) => setScaleY(stubs[i], v));
    });

  // levels
  const pColGF = pourGroup('colsGF', 3.6, C.frameWhite);
  const pBeamFF = pourGroup('beamsFF', 3.84, C.frameWhite);
  const pSlabFF = pourGroup('slabFF', 4.16, C.frameWhite);
  const pColFF = pourGroup('colsFF', 4.3, C.frameWhite);
  const pBeamSF = pourGroup('beamsSF', 4.42, C.frameWhite);
  const pSlabSF = pourGroup('slabSF', 4.54, C.frameWhite);
  const pColSF = pourGroup('colsSF', 4.66, C.frameWhite);
  const pBeamRF = pourGroup('beamsRF', 4.74, C.frameWhite);
  const pSlabRF = pourGroup('slabRF', 4.86, C.frameWhite);
  const pColMT = pourGroup('colsMT', 4.93, C.frameWhite);
  const pSlabMT = pourGroup('slabMT', 4.99, C.frameWhite);

  const colsGF = columnsAt(LV[0], LV[1] - ST, pColGF.mat);
  const colsFF = columnsAt(LV[1], LV[2] - ST, pColFF.mat);
  const colsSF = columnsAt(LV[2], LV[3] - ST, pColSF.mat);
  const inMumty = (x, z) => x >= MUMTY.x0 - 0.01 && x <= MUMTY.x1 + 0.01 && z >= MUMTY.z0 - 0.01 && z <= MUMTY.z1 + 0.01;
  const colsMT = columnsAt(LV[3], MUMTY.top - MUMTY.slabT, pColMT.mat, inMumty);
  [...colsGF, ...colsFF, ...colsSF, ...colsMT].forEach((m) => ghostSources.push(m));

  const stubsGF = stubsOn(colsGF, LV[1] - ST);
  const stubsFF = stubsOn(colsFF, LV[2] - ST);
  const stubsSF = stubsOn(colsSF, LV[3] - ST);
  const roofStubCols = colsSF.filter((c) => !inMumty(c.position.x, c.position.z));
  const stubsRF = roofStubCols.map((c) => {
    const m = new THREE.Mesh(stubsGeo, rebarMat);
    m.castShadow = true;
    m.position.set(c.position.x, LV[3], c.position.z);
    building.add(m);
    return m;
  });

  riseColumns(colsGF, stubsGF, 3.32, 0.011, 0.12);
  const beamsFF = beamsAt(LV[1] - ST, pBeamFF.mat);
  growBeams(beamsFF, 3.6, 0.026, 0.09);
  riseColumns(colsFF, stubsFF, 4.16, 0.005, 0.07);
  const beamsSF = beamsAt(LV[2] - ST, pBeamSF.mat);
  growBeams(beamsSF, 4.3, 0.008, 0.05);
  riseColumns(colsSF, stubsSF, 4.54, 0.005, 0.07);
  const beamsRF = beamsAt(LV[3] - ST, pBeamRF.mat);
  growBeams(beamsRF, 4.64, 0.007, 0.05);
  riseColumns(colsMT, null, 4.86, 0.012, 0.04);
  [...beamsFF, ...beamsSF, ...beamsRF].forEach((m) => ghostSources.push(m));
  // slabs (+ front cantilever) poured left → right
  const slabGeo = (() => {
    const w = X1 - X0;
    const d = Z1 - Z0;
    const main = boxGeo(w, ST, d, w / 2, -ST / 2, d / 2);
    const cw = X1 - BAL.x0;
    const cd = BAL.z1 - Z1;
    const cant = boxGeo(cw, ST, cd, BAL.x0 - X0 + cw / 2, -ST / 2, Z1 - Z0 + cd / 2);
    return mergeGeometries([{ geometry: main }, { geometry: cant }]);
  })();
  const slab = (yTop, mat) => {
    const m = shadowy(new THREE.Mesh(slabGeo, mat));
    m.position.set(X0, yTop, Z0);
    building.add(m);
    ghostSources.push(m);
    return m;
  };
  const slabFF = slab(LV[1], pSlabFF.mat);
  const slabSF = slab(LV[2], pSlabSF.mat);
  const slabRF = slab(LV[3], pSlabRF.mat);
  anim(4.0, 4.16, (v) => setScaleX(slabFF, v), easeInOut);
  anim(4.42, 4.54, (v) => setScaleX(slabSF, v), easeInOut);
  anim(4.74, 4.86, (v) => setScaleX(slabRF, v), easeInOut);
  const mumtySlab = (() => {
    const ox = 0.3;
    const w = MUMTY.x1 - MUMTY.x0 + CS + 2 * ox;
    const d = MUMTY.z1 - MUMTY.z0 + CS + 2 * ox;
    const m = shadowy(new THREE.Mesh(boxGeo(w, MUMTY.slabT, d, w / 2, -MUMTY.slabT / 2, d / 2), pSlabMT.mat));
    m.position.set(MUMTY.x0 - HALF - ox, MUMTY.top, MUMTY.z0 - HALF - ox);
    building.add(m);
    ghostSources.push(m);
    return m;
  })();
  anim(4.93, 4.99, (v) => setScaleX(mumtySlab, v), easeInOut);

  // props (steel, painted yellow) under the slab being cast
  const propGeo = boxGeo(0.07, 1, 0.07, 0, 0.5, 0);
  const propMat = std(C.prop, { roughness: 0.6 });
  const propsAt = (y0, y1) => {
    const pts = [];
    for (let x = X0 + 0.7; x < X1 - 0.4; x += 1.25) {
      for (let z = Z0 + 0.7; z < Z1 - 0.4; z += 1.25) {
        let near = false;
        for (const gx of GX) for (const gz of GZ) if (Math.abs(gx - x) < 0.45 && Math.abs(gz - z) < 0.45) near = true;
        if (!near) pts.push([x, z]);
      }
    }
    for (let x = BAL.x0 + 0.5; x < X1 - 0.2; x += 1.25) pts.push([x, (Z1 + BAL.z1) / 2]);
    const im = new THREE.InstancedMesh(propGeo, propMat, pts.length);
    const mtx = new THREE.Matrix4();
    pts.forEach(([x, z], i) => {
      mtx.makeScale(1, y1 - y0, 1).setPosition(x, 0, z);
      im.setMatrixAt(i, mtx);
    });
    im.castShadow = true;
    im.position.y = y0;
    building.add(im);
    return im;
  };
  const propsFF = propsAt(LV[0], LV[1] - ST);
  const propsSF = propsAt(LV[1], LV[2] - ST);
  const propsRF = propsAt(LV[2], LV[3] - ST);
  const propWindow = (im, a, b, c, d) => {
    im.userData.win = [a, b, c, d];
  };
  propWindow(propsFF, 3.76, 3.92, 4.48, 4.54);
  propWindow(propsSF, 4.33, 4.42, 4.8, 4.85);
  propWindow(propsRF, 4.64, 4.74, 5.0, 5.08);
  const propsAll = [propsFF, propsSF, propsRF];

  // ---- finishing: walls with openings, windows, chajjas, parapets
  const wallMat = std(C.brick, { roughness: 0.95 });
  const parapetMat = std(C.brick, { roughness: 0.95 });
  const balconyMat = std(C.brick, { roughness: 0.9 });
  const mumtyWallMat = std(C.brick, { roughness: 0.95 });
  const glassMat = new THREE.MeshStandardMaterial({ color: C.glass, roughness: 0.08, metalness: 0.35, envMapIntensity: 1.4 });
  const frameMat = std(C.windowFrame, { roughness: 0.5, metalness: 0.3 });
  const teakMat = std(C.teak, { roughness: 0.7 });
  const chajjaMat = std(C.frameWhite);
  const openingGroups = [];
  const chajjas = [];
  const wallsByFloor = [[], [], []];

  function makeOpening(o, axis, line, out, uc, yc, withChajja) {
    const g = new THREE.Group();
    if (axis === 'x') {
      g.position.set(uc, yc, line);
      g.rotation.y = out > 0 ? 0 : Math.PI;
    } else {
      g.position.set(line, yc, uc);
      g.rotation.y = out > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    const zf = WT / 2 - 0.06;
    const frame = new THREE.Mesh(ringGeometry(o.w, o.h, 0.055, 0.07), frameMat);
    frame.position.z = zf;
    frame.castShadow = true;
    g.add(frame);
    ghostSources.push(frame);
    if (o.kind === 'mainDoor') {
      const leaf = new THREE.Mesh(boxGeo(o.w - 0.11, o.h - 0.06, 0.05), teakMat);
      leaf.position.set(0, -0.025, zf - 0.02);
      g.add(leaf);
    } else {
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(o.w - 0.1, o.h - 0.1), glassMat);
      glass.position.z = zf - 0.01;
      g.add(glass);
      if (o.w >= 1.15) {
        const mul = new THREE.Mesh(boxGeo(0.05, o.h - 0.1, 0.06), frameMat);
        mul.position.z = zf;
        g.add(mul);
        ghostSources.push(mul);
      }
    }
    if (withChajja) {
      const cd = 0.55;
      const ch = shadowy(new THREE.Mesh(boxGeo(o.w + 0.36, 0.08, cd, 0, 0, cd / 2), chajjaMat));
      ch.position.set(0, o.h / 2 + 0.14, WT / 2);
      g.add(ch);
      chajjas.push(ch);
      ghostSources.push(ch);
    }
    building.add(g);
    openingGroups.push(g);
    return g;
  }

  for (const f of FACADES) {
    for (let bay = 0; bay < 3; bay++) {
      for (let fl = 0; fl < 3; fl++) {
        const o = f.open[bay][fl];
        const a0 = f.grid[bay] + HALF;
        const a1 = f.grid[bay + 1] - HALF;
        const L = a1 - a0;
        const y0 = LV[fl];
        const H = LV[fl + 1] - ST - BD - y0;
        const uc = (f.grid[bay] + f.grid[bay + 1]) / 2;
        const geo = wallPanelGeometry(L, H, [{ u: uc - a0, w: o.w, sill: o.sill, h: o.h }]);
        const m = shadowy(new THREE.Mesh(geo, wallMat));
        if (f.axis === 'x') {
          m.position.set(a0, y0, f.line);
        } else {
          m.rotation.y = -Math.PI / 2;
          m.position.set(f.line, y0, a0);
        }
        m.userData.base = y0;
        building.add(m);
        ghostSources.push(m);
        wallsByFloor[fl].push(m);
        const underCantilever = f.name === 'front' && bay >= 1;
        makeOpening(o, f.axis, f.line, f.out, uc, y0 + o.sill + o.h / 2, !underCantilever && o.kind === 'win');
      }
    }
  }

  // mumty (stair room on the roof)
  const mumtyWalls = [];
  {
    const y0 = LV[3];
    const H = MUMTY.top - MUMTY.slabT - y0;
    const sides = [
      { axis: 'x', line: MUMTY.z1, out: 1, a: MUMTY.x0, b: MUMTY.x1, o: { kind: 'win', w: 0.7, sill: 1.3, h: 0.6 } },
      { axis: 'x', line: MUMTY.z0, out: -1, a: MUMTY.x0, b: MUMTY.x1, o: null },
      { axis: 'z', line: MUMTY.x1, out: 1, a: MUMTY.z0, b: MUMTY.z1, o: { kind: 'mainDoor', w: 0.9, sill: 0, h: 2.1 } },
      { axis: 'z', line: MUMTY.x0, out: -1, a: MUMTY.z0, b: MUMTY.z1, o: null },
    ];
    for (const s of sides) {
      const a0 = s.a + HALF;
      const L = s.b - HALF - a0;
      const uc = (s.a + s.b) / 2;
      const geo = wallPanelGeometry(L, H, s.o ? [{ u: uc - a0, w: s.o.w, sill: s.o.sill, h: s.o.h }] : []);
      const m = shadowy(new THREE.Mesh(geo, mumtyWallMat));
      if (s.axis === 'x') m.position.set(a0, y0, s.line);
      else {
        m.rotation.y = -Math.PI / 2;
        m.position.set(s.line, y0, a0);
      }
      building.add(m);
      ghostSources.push(m);
      mumtyWalls.push(m);
      if (s.o) makeOpening(s.o, s.axis, s.line, s.out, uc, y0 + s.o.sill + s.o.h / 2, s.o.kind === 'win');
    }
  }

  // parapets: roof (white) and balconies (dark)
  const parapetPath = [
    [X0, Z0], [X1, Z0], [X1, BAL.z1], [BAL.x0, BAL.z1], [BAL.x0, Z1], [X0, Z1], [X0, Z0],
  ];
  const parapetSegs = (path, yBase, h, t, mat, list) => {
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, az] = path[i];
      const [bx, bz] = path[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const m = shadowy(new THREE.Mesh(boxGeo(len + t, h, t, 0, h / 2, 0), mat));
      const ang = Math.atan2(bz - az, bx - ax);
      // inset the wall by half its thickness so the outer face is flush with the slab edge
      const nx = -Math.sin(ang);
      const nz = Math.cos(ang);
      const cx = (ax + bx) / 2;
      const cz = (az + bz) / 2;
      // pick the inward normal (towards the building centre)
      const sign = nx * (0 - cx) + nz * (0.5 - cz) > 0 ? 1 : -1;
      m.position.set(cx + sign * nx * (t / 2), yBase, cz + sign * nz * (t / 2));
      m.rotation.y = -ang;
      building.add(m);
      ghostSources.push(m);
      list.push(m);
    }
  };
  const roofParapets = [];
  parapetSegs(parapetPath, LV[3], 1.0, 0.15, parapetMat, roofParapets);
  const balconyParapets = [];
  for (const yb of [LV[1], LV[2]]) {
    parapetSegs([[BAL.x0, Z1], [BAL.x0, BAL.z1], [X1, BAL.z1], [X1, Z1]], yb, 1.0, 0.12, balconyMat, balconyParapets);
  }

  // steps at the main door
  const stepMat = std(C.stepStone);
  const steps = [];
  for (let i = 0; i < 3; i++) {
    const d = 0.35 * (3 - i);
    const m = shadowy(new THREE.Mesh(boxGeo(1.7, 0.2, d, 0, 0.1, d / 2), stepMat));
    m.position.set(0, i * 0.2, Z1);
    building.add(m);
    ghostSources.push(m);
    steps.push(m);
  }

  // water tank on the stair room
  const tank = new THREE.Group();
  {
    const tMat = std(C.tank, { roughness: 0.55 });
    const body = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.05, 28).translate(0, 0.525, 0), tMat));
    const lid = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 18).translate(0, 1.1, 0), tMat));
    tank.add(body, lid);
    tank.position.set((MUMTY.x0 + MUMTY.x1) / 2 + 0.2, MUMTY.top, (MUMTY.z0 + MUMTY.z1) / 2 - 0.5);
    building.add(tank);
  }

  // ---- site: compound wall, gate, ground finishes, trees
  const site = new THREE.Group();
  scene.add(site);
  const compoundMat = std(C.brick, { roughness: 0.95 });
  const pillarMat = std(C.frameWhite);
  const compound = [];
  const GATE = { x0: 0.5, x1: 3.9 };
  const cwH = 1.3;
  const cwT = 0.2;
  const cwSeg = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az);
    const m = shadowy(new THREE.Mesh(boxGeo(len, cwH, cwT, 0, cwH / 2, 0), compoundMat));
    m.position.set((ax + bx) / 2, 0, (az + bz) / 2);
    m.rotation.y = -Math.atan2(bz - az, bx - ax);
    site.add(m);
    ghostSources.push(m);
    compound.push(m);
  };
  cwSeg(PLOT.x0, PLOT.z1, GATE.x0 - 0.2, PLOT.z1);
  cwSeg(GATE.x1 + 0.2, PLOT.z1, PLOT.x1, PLOT.z1);
  cwSeg(PLOT.x1, PLOT.z1, PLOT.x1, PLOT.z0);
  cwSeg(PLOT.x1, PLOT.z0, PLOT.x0, PLOT.z0);
  cwSeg(PLOT.x0, PLOT.z0, PLOT.x0, PLOT.z1);
  const pillars = [GATE.x0 - 0.2, GATE.x1 + 0.2].map((x) => {
    const m = shadowy(new THREE.Mesh(boxGeo(0.42, 1.7, 0.42, 0, 0.85, 0), pillarMat));
    m.position.set(x, 0, PLOT.z1);
    site.add(m);
    ghostSources.push(m);
    return m;
  });
  const gate = (() => {
    const parts = [];
    const w = (GATE.x1 - GATE.x0) / 2;
    for (let leaf = 0; leaf < 2; leaf++) {
      const x0 = GATE.x0 + leaf * w;
      parts.push({ geometry: boxGeo(w - 0.04, 0.06, 0.05, x0 + w / 2, 1.42, 0) });
      parts.push({ geometry: boxGeo(w - 0.04, 0.06, 0.05, x0 + w / 2, 0.12, 0) });
      parts.push({ geometry: boxGeo(0.06, 1.36, 0.05, x0 + 0.05, 0.77, 0) });
      parts.push({ geometry: boxGeo(0.06, 1.36, 0.05, x0 + w - 0.07, 0.77, 0) });
      for (let b = 1; b < 10; b++) parts.push({ geometry: boxGeo(0.025, 1.3, 0.025, x0 + (b * w) / 10, 0.77, 0) });
    }
    const m = shadowy(new THREE.Mesh(mergeGeometries(parts), frameMat));
    m.position.z = PLOT.z1;
    site.add(m);
    return m;
  })();

  // ground: soil with holes for the pits
  const soilTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2600; i++) {
      const v = 214 + Math.floor(rnd() * 41);
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
      const r = 0.6 + rnd() * 1.8;
      ctx.beginPath();
      ctx.arc(rnd() * 256, rnd() * 256, r, 0, TAU);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.4, 0.4);
    tex.anisotropy = 4;
    return tex;
  })();
  const groundMat = std(C.soil, { roughness: 1, transparent: true, opacity: 0, map: soilTex });
  const ground = (() => {
    const R = 160;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, R, 0, TAU, false);
    for (const x of GX) for (const z of GZ) {
      // shape space (x, y) maps to world (x, −y) after rotateX(−90°)
      shape.holes.push(rectPath(x - PIT / 2, -z - PIT / 2, x + PIT / 2, -z + PIT / 2));
    }
    const g = new THREE.ShapeGeometry(shape, 48);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, groundMat);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  })();
  const pitMat = std(C.soil, { roughness: 1, side: THREE.BackSide, transparent: true, opacity: 0 });
  const pits = [];
  for (const x of GX) for (const z of GZ) {
    const m = new THREE.Mesh(boxGeo(PIT, 1, PIT, 0, -0.5, 0), pitMat);
    m.position.set(x, 0, z);
    m.receiveShadow = true;
    m.scale.y = TINY;
    scene.add(m);
    pits.push(m);
  }
  const heapMat = std(C.heap, { roughness: 1, flatShading: true });
  const heaps = [];
  for (const x of GX) for (const z of GZ) {
    const edge = x === GX[0] || x === GX[3] || z === GZ[0] || z === GZ[3];
    if (!edge) continue;
    const len = Math.hypot(x, z - 0.2);
    const m = shadowy(new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.55, 9), heapMat), true);
    m.geometry.translate(0, 0.275, 0);
    m.position.set(x + (x / len) * 1.45, 0, z + ((z - 0.2) / len) * 1.45);
    m.rotation.y = (x * 7 + z * 3) % TAU;
    scene.add(m);
    heaps.push(m);
  }

  // final ground finishes (shown in Plan 7)
  const plotMat = std(C.paving, { roughness: 0.95 });
  const plotFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(PLOT.x1 - PLOT.x0 - 0.2, PLOT.z1 - PLOT.z0 - 0.2).rotateX(-Math.PI / 2),
    plotMat
  );
  plotFloor.position.set((PLOT.x0 + PLOT.x1) / 2, 0.012, (PLOT.z0 + PLOT.z1) / 2);
  plotFloor.receiveShadow = true;
  site.add(plotFloor);
  const lawnMat = std(C.lawn, { roughness: 1 });
  const lawns = [
    [PLOT.x0 + 0.1, 6.0, PLOT.x0 + 1.25, PLOT.z1 - 0.1],
    [PLOT.x0 + 0.1, PLOT.z0 + 0.1, PLOT.x0 + 1.2, 5.6],
    [GATE.x1 + 0.4, 6.6, PLOT.x1 - 0.1, PLOT.z1 - 0.1],
  ].map(([x0, z0, x1, z1]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), lawnMat);
    m.position.set((x0 + x1) / 2, 0.02, (z0 + z1) / 2);
    m.receiveShadow = true;
    site.add(m);
    return m;
  });
  const roadMat = std(C.asphalt, { roughness: 1 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(140, 6.5).rotateX(-Math.PI / 2), roadMat);
  road.position.set(0, 0.01, PLOT.z1 + 0.6 + 3.25);
  road.receiveShadow = true;
  site.add(road);

  // trees
  const trunkMat = std(C.trunk, { roughness: 1 });
  const leafMat = std(C.leaf, { roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
  const leafDarkMat = std(C.leafDark, { roughness: 0.9, flatShading: true });
  const frondGeometry = (() => {
    const L = 3.3;
    const n = 10;
    const pos = [];
    const idx = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const x = s * L;
      const y = 0.75 * s - 2.1 * s * s;
      const w = 0.46 * Math.sin(Math.PI * Math.min(1, s * 1.08)) + 0.02;
      pos.push(x, y, -w, x, y - 0.05, 0, x, y, w);
      if (i < n) {
        const a = i * 3;
        const b = (i + 1) * 3;
        idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  })();
  const palm = (() => {
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0.12, 2.6, 0.06), V3(0.5, 5.6, 0.18), V3(1.05, 8.3, 0.35)]);
    const trunk = shadowy(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.17, 8, false), trunkMat));
    g.add(trunk);
    const crown = new THREE.Group();
    crown.position.copy(curve.getPoint(1));
    for (let i = 0; i < 12; i++) {
      const f = shadowy(new THREE.Mesh(frondGeometry, leafMat));
      f.rotation.y = (i / 12) * TAU + (i % 3) * 0.17;
      f.rotation.z = 0.25 - (i % 4) * 0.08;
      crown.add(f);
    }
    g.add(crown);
    g.position.set(PLOT.x0 + 0.75, 0, PLOT.z1 - 1.15);
    site.add(g);
    return g;
  })();
  const roundTree = (x, z, s = 1) => {
    const g = new THREE.Group();
    const trunk = shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 2.6, 7).translate(0, 1.3, 0), trunkMat));
    g.add(trunk);
    const blobs = [
      [0, 3.4, 0, 1.55],
      [0.9, 3.0, 0.4, 1.15],
      [-0.8, 3.1, -0.3, 1.2],
      [0.2, 4.2, -0.4, 1.1],
    ];
    for (const [bx, by, bz, r] of blobs) {
      const b = shadowy(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafDarkMat));
      b.position.set(bx, by, bz);
      g.add(b);
    }
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    site.add(g);
    return g;
  };
  const trees = [palm, roundTree(-4.6, -7.9, 1.05), roundTree(8.6, -2.5, 0.9)];
  trees.forEach((tr) => (tr.userData.s = tr.scale.x));
  const shrubs = [];
  for (const [x, z] of [[-4.7, 8.05], [-3.9, 8.1], [-3.1, 8.05], [-2.3, 8.1], [4.6, 8.05], [5.3, 8.1], [5.25, 7.2]]) {
    const m = shadowy(new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), leafMat));
    m.position.set(x, 0.3, z);
    site.add(m);
    shrubs.push(m);
  }

  // Visakhapatnam backdrop: hills behind, a strip of sea in front of them
  const backdrop = new THREE.Group();
  scene.add(backdrop);
  const viewAz = KEYS[6].az * DEG;
  const hillMats = [];
  const hillLayer = (dist, hex, seed, amp, base) => {
    const s = new THREE.Shape();
    const W2 = 260;
    s.moveTo(-W2, -2);
    for (let i = 0; i <= 120; i++) {
      const x = -W2 + (i / 120) * W2 * 2;
      const u = x / 40;
      const y =
        base +
        amp * (0.55 * Math.max(0, Math.sin(u * 0.9 + seed)) + 0.3 * Math.sin(u * 2.3 + seed * 2) + 0.15 * Math.sin(u * 5.1 + seed * 3)) -
        Math.max(0, x / 22) * 0.9; // hills fall away to the right, towards the sea
      s.lineTo(x, Math.max(1.2, y));
    }
    s.lineTo(W2, -2);
    s.lineTo(-W2, -2);
    const mat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0, fog: false, toneMapped: false });
    hillMats.push(mat);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 4), mat);
    m.position.set(-Math.sin(viewAz) * dist, 0, -Math.cos(viewAz) * dist);
    m.rotation.y = viewAz;
    m.renderOrder = -2;
    backdrop.add(m);
  };
  hillLayer(150, C.hillsFar, 1.3, 15, 9);
  hillLayer(120, C.hillsNear, 4.1, 9, 5);
  const seaMat = new THREE.MeshBasicMaterial({ color: C.sea, transparent: true, opacity: 0, fog: false, toneMapped: false });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(520, 70).rotateX(-Math.PI / 2), seaMat);
  sea.position.set(-Math.sin(viewAz) * 85, 0.06, -Math.cos(viewAz) * 85);
  sea.rotation.y = viewAz;
  sea.renderOrder = -1;
  backdrop.add(sea);

  /* ================= PLAN 2: the line drawing (hidden lines removed) ================= */
  scene.updateMatrixWorld(true);
  const ghostPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const ghost = new THREE.Group();
  scene.add(ghost);
  {
    const segsArr = [];
    const occ = [];
    for (const m of ghostSources) {
      const e = new THREE.EdgesGeometry(m.geometry, 25);
      e.applyMatrix4(m.matrixWorld);
      const a = e.attributes.position.array;
      for (let i = 0; i < a.length; i++) segsArr.push(a[i]);
      e.dispose();
      occ.push({ geometry: m.geometry, matrix: m.matrixWorld });
    }
    const lines = fatLines({ a: new Float32Array(segsArr), count: segsArr.length / 6 }, { color: C.blue, width: 1.15 });
    lines.material.clippingPlanes = [ghostPlane];
    lines.renderOrder = 11;
    ghost.add(lines);
    const occluder = new THREE.Mesh(
      mergeGeometries(occ),
      new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 3, clippingPlanes: [ghostPlane] })
    );
    occluder.renderOrder = 10;
    ghost.add(occluder);
    ghost.userData.lines = lines;
  }

  /* ================= PLAN 3: site layout (lime lines, pegs, string) ================= */
  const limeAxes = new Segs();
  for (const x of GX) limeAxes.flat(x, -6.6, x, 6.6, 0.014);
  for (const z of GZ) limeAxes.flat(-5.6, z, 5.6, z, 0.014);
  const limeOutline = new Segs().rect(GX[0] - WT / 2, GZ[0] - WT / 2, GX[3] + WT / 2, GZ[3] + WT / 2, 0.014);
  const limePits = new Segs();
  for (const x of GX) for (const z of GZ) limePits.rect(x - PIT / 2, z - PIT / 2, x + PIT / 2, z + PIT / 2, 0.014);
  const lime = [
    { obj: fatLines(limeAxes, { color: C.lime, width: 2.2 }), a: 1.5, b: 1.72 },
    { obj: fatLines(limeOutline, { color: C.lime, width: 2.6 }), a: 1.62, b: 1.8 },
    { obj: fatLines(limePits, { color: C.lime, width: 2.2 }), a: 1.7, b: 1.9 },
  ];
  lime.forEach((l) => {
    l.obj.renderOrder = 5;
    scene.add(l.obj);
  });
  const pegs = [];
  const pegMat = std(C.timber, { roughness: 0.9 });
  const pegTipMat = std(C.nylon, { roughness: 0.6 });
  const pegGeo = mergeGeometries([{ geometry: boxGeo(0.07, 0.55, 0.07, 0, 0.275, 0) }]);
  const tipGeo = boxGeo(0.075, 0.09, 0.075, 0, 0.5, 0);
  const pegPoints = [];
  for (const x of GX) pegPoints.push([x, -6.6], [x, 6.6]);
  for (const z of GZ) pegPoints.push([-5.6, z], [5.6, z]);
  pegPoints.forEach(([x, z]) => {
    const g = new THREE.Group();
    g.add(shadowy(new THREE.Mesh(pegGeo, pegMat)), shadowy(new THREE.Mesh(tipGeo, pegTipMat)));
    g.position.set(x, 0, z);
    scene.add(g);
    pegs.push(g);
  });
  const stringSegs = new Segs();
  for (const x of GX) stringSegs.add(x, 0.42, -6.6, x, 0.42, 6.6);
  for (const z of GZ) stringSegs.add(-5.6, 0.42, z, 5.6, 0.42, z);
  const strings = fatLines(stringSegs, { color: C.nylon, width: 1.1 });
  strings.renderOrder = 6;
  scene.add(strings);

  /* ================= state → scene ================= */
  const state = { t: 0, intro: 1 };

  function setScaleY(m, v) {
    m.visible = v > 0.001;
    m.scale.y = Math.max(v, TINY);
  }
  function setScaleX(m, v) {
    m.visible = v > 0.001;
    m.scale.x = Math.max(v, TINY);
  }
  function setScaleZ(m, v) {
    m.visible = v > 0.001;
    m.scale.z = Math.max(v, TINY);
  }
  function setScale(m, v) {
    m.visible = v > 0.001;
    m.scale.setScalar(Math.max(v, TINY));
  }

  // walls rise floor by floor (brick), then everything is painted
  wallsByFloor.forEach((walls, fl) => {
    const a = 5.04 + fl * 0.08;
    walls.forEach((m, i) => anim(a + (i % 4) * 0.008, a + 0.12 + (i % 4) * 0.008, (v) => setScaleY(m, v), easeInOut));
  });
  mumtyWalls.forEach((m) => anim(5.26, 5.36, (v) => setScaleY(m, v), easeInOut));
  roofParapets.forEach((m) => anim(5.28, 5.38, (v) => setScaleY(m, v), easeInOut));
  balconyParapets.forEach((m, i) => anim(5.2 + (i > 2 ? 0.08 : 0), 5.3 + (i > 2 ? 0.08 : 0), (v) => setScaleY(m, v), easeInOut));
  openingGroups.forEach((g, i) => {
    const kids = g.children.filter((c) => !chajjas.includes(c));
    const s = 5.46 + (i % 40) * 0.003;
    anim(s, s + 0.1, (v) => kids.forEach((c) => setScale(c, v)), easeOut);
  });
  chajjas.forEach((m, i) => anim(5.5 + i * 0.002, 5.58 + i * 0.002, (v) => setScaleZ(m, v)));
  steps.forEach((m, i) => anim(5.5 + i * 0.02, 5.56 + i * 0.02, (v) => setScaleY(m, v)));
  anim(5.6, 5.68, (v) => setScale(tank, v), easeOutBack);
  compound.forEach((m) => anim(5.6, 5.74, (v) => setScaleY(m, v), easeInOut));
  pillars.forEach((m) => anim(5.66, 5.76, (v) => setScaleY(m, v), easeInOut));
  anim(5.72, 5.82, (v) => setScaleY(gate, v));
  shrubs.forEach((m, i) => anim(5.74 + i * 0.01, 5.84 + i * 0.01, (v) => setScale(m, v), easeOutBack));
  trees.forEach((tr, i) => anim(5.72 + i * 0.04, 5.9 + i * 0.04, (v) => setScale(tr, v * tr.userData.s), easeOutBack));
  lawns.forEach((m) => anim(5.62, 5.78, (v) => setScaleX(m, v), easeInOut));

  const paintPhase = (t) => easeInOut(seg(t, 5.4, 5.6));
  const brick = color(C.brick);
  const tmpC = new THREE.Color();
  const finishColors = [
    [wallMat, color(C.wallPaint)],
    [mumtyWallMat, color(C.wallPaint)],
    [parapetMat, color(C.frameWhite)],
    [balconyMat, color(C.accent)],
    [compoundMat, color(C.wallPaint)],
  ];

  const soilC = color(C.soil);
  const pitC = color(C.pit);
  const groundFinalC = color(C.groundFinal);
  const pavingC = color(C.paving);
  const asphaltC = color(C.asphalt);

  /* camera */
  const camState = { az: 0, el: 0, fov: 30, tx: 0, ty: 0, tz: 0, w: 10, h: 10 };
  let aspect = 1;
  function updateCamera(t) {
    const i = Math.min(KEYS.length - 2, Math.max(0, Math.floor(t)));
    const u = easeInOut(seg(t, i + 0.02, i + 0.98));
    const A = KEYS[i];
    const B = KEYS[i + 1];
    for (const key of Object.keys(camState)) camState[key] = lerp(A[key], B[key], u);
    if (t >= KEYS.length - 1) Object.assign(camState, KEYS[KEYS.length - 1]);
    const vfov = camState.fov * DEG;
    const tv = Math.tan(vfov / 2);
    const d = Math.max(camState.h / 2 / tv, camState.w / 2 / (tv * aspect));
    const az = camState.az * DEG;
    const el = Math.min(89.95, camState.el) * DEG;
    const target = V3(camState.tx, camState.ty, camState.tz);
    camera.fov = camState.fov;
    camera.aspect = aspect;
    camera.position.set(
      target.x + d * Math.cos(el) * Math.sin(az),
      target.y + d * Math.sin(el),
      target.z + d * Math.cos(el) * Math.cos(az)
    );
    camera.up.set(-Math.sin(el) * Math.sin(az), Math.cos(el), -Math.sin(el) * Math.cos(az));
    camera.lookAt(target);
    camera.near = Math.max(0.3, d * 0.04);
    camera.far = d + 420;
    camera.updateProjectionMatrix();
    scene.fog.near = d + 8;
    scene.fog.far = d + 120;
  }

  function update() {
    const { t, intro } = state;
    updateCamera(t);

    // Plan 1: the floor plan (intro) fading out in Plan 3
    const planOut = easeInOut(seg(t, 1.22, 1.55));
    const planKeep = 1 - planOut;
    for (const l of planLines) {
      const x = seg(intro, l.a, l.b);
      const n = Math.round(l.n * x);
      l.obj.geometry.instanceCount = n;
      l.obj.material.opacity = planKeep;
      l.obj.visible = n > 0 && planKeep > 0.002;
    }
    for (const f of planFades) {
      f.mat.opacity = easeOut(seg(intro, f.a, f.b)) * planKeep;
    }
    plan.visible = planKeep > 0.002;
    graph.material.opacity = planKeep * 0.9;
    graph.visible = planKeep > 0.002;

    // Plan 2: the line drawing rises from the ground, then fades for Plan 3
    const reveal = easeInOut(seg(t, 0.3, 1.0));
    ghostPlane.constant = lerp(-0.2, 13.6, reveal);
    const ghostOp = 1 - easeInOut(seg(t, 1.0, 1.3));
    ghost.userData.lines.material.opacity = ghostOp;
    ghost.visible = reveal > 0.001 && ghostOp > 0.002;

    // Plan 3: soil, lime lines, pegs and string
    const soilOp = easeInOut(seg(t, 1.3, 1.62));
    groundMat.opacity = soilOp;
    ground.visible = soilOp > 0.002;
    paper.visible = soilOp < 0.999;
    pitMat.opacity = soilOp;
    const limeOut = 1 - seg(t, 2.1, 2.3);
    for (const l of lime) {
      const x = seg(t, l.a, l.b);
      const n = Math.round(l.obj.userData.count * x);
      l.obj.geometry.instanceCount = n;
      l.obj.material.opacity = limeOut;
      l.obj.visible = n > 0 && limeOut > 0.002;
    }
    const pegOut = 1 - easeInOut(seg(t, 2.02, 2.12));
    pegs.forEach((p, i) => setScaleY(p, easeOutBack(seg(t, 1.62 + i * 0.01, 1.74 + i * 0.01)) * pegOut));
    const stringIn = seg(t, 1.78, 1.96);
    strings.geometry.instanceCount = Math.round(strings.userData.count * stringIn);
    strings.visible = stringIn > 0 && pegOut > 0.01;

    // Plan 4: dig, cast footings, backfill
    const dig = easeInOut(seg(t, 2.1, 2.42)) - easeInOut(seg(t, 3.02, 3.14));
    pits.forEach((p) => {
      p.scale.y = Math.max(TINY, dig * PIT_DEPTH);
      p.visible = soilOp > 0.002;
    });
    pitMat.color.lerpColors(soilC, pitC, clamp01(dig * 1.4));
    const heapV = easeOut(seg(t, 2.15, 2.42)) * (1 - easeInOut(seg(t, 3.02, 3.14)));
    heaps.forEach((h) => setScale(h, heapV));

    // everything else on its own clock
    for (const a of anims) {
      const x = a.ease(seg(t, a.a, a.b));
      if (x !== a.last) {
        a.fn(x);
        a.last = x;
      }
    }

    // starter bars left sticking out of the roof until the parapet goes up
    const roofStubs = easeOut(seg(t, 4.84, 4.9)) * (1 - seg(t, 5.02, 5.08));
    stubsRF.forEach((m) => setScaleY(m, roofStubs));

    // props: up before the pour, out after the next slab
    for (const im of propsAll) {
      const [a, b, c, d] = im.userData.win;
      const v = easeOut(seg(t, a, b)) * (1 - seg(t, c, d));
      setScaleY(im, v);
    }

    // concrete: fresh (dark) → cured (light) → painted in Plan 7
    const paint = paintPhase(t);
    for (const p of pours) {
      const cure = seg(t, p.end, p.end + 0.22);
      p.mat.color.lerpColors(fresh, cured, cure).lerp(p.paint, paint);
    }
    for (const [mat, target] of finishColors) mat.color.copy(brick).lerp(target, paint);

    // site finishes
    const fin = easeInOut(seg(t, 5.56, 5.76));
    plotFloor.visible = t > 5.5;
    plotMat.color.lerpColors(soilC, pavingC, fin);
    road.visible = t > 5.5;
    roadMat.color.lerpColors(soilC, asphaltC, fin);
    groundMat.color.lerpColors(soilC, groundFinalC, fin);

    const back = easeInOut(seg(t, 5.72, 6.0));
    hillMats.forEach((m) => (m.opacity = back));
    seaMat.opacity = back;
    backdrop.visible = back > 0.002;

    sun.color.lerpColors(sunNeutral, sunWarm, easeInOut(seg(t, 5.6, 6.0)));
    hemi.intensity = lerp(0.9, 1.0, back);
  }

  /* sizing + rendering on demand */
  let dirty = true;
  let raf = 0;
  function frame() {
    raf = 0;
    if (!dirty) return;
    dirty = false;
    update();
    renderer.render(scene, camera);
  }
  function requestRender() {
    dirty = true;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function resize() {
    const w = canvas.clientWidth || canvas.width;
    const h = canvas.clientHeight || canvas.height;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    aspect = w / h;
    requestRender();
  }

  // start: nothing built yet
  update();
  resize();

  return {
    setProgress(t) {
      const v = Math.min(MAX_T + 0.5, Math.max(0, t));
      if (v !== state.t) {
        state.t = v;
        requestRender();
      }
    },
    setIntro(p) {
      const v = clamp01(p);
      if (v !== state.intro) {
        state.intro = v;
        requestRender();
      }
    },
    get progress() {
      return state.t;
    },
    resize,
    renderNow() {
      dirty = false;
      update();
      renderer.render(scene, camera);
    },
    renderer,
    dispose() {
      cancelAnimationFrame(raf);
      renderer.dispose();
    },
  };
}
