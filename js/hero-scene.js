/*
  Hero scene: one factory, drawn and then built in 7 stages.

  Everything is a pure function of two numbers:
    t      0 → 6   scroll position through the stages (stage k is at rest at t = k - 1)
    intro  0 → 1   the layout plan drawing itself on page load

  The factory is a generic steel portal-frame shed (a pre-engineered building:
  four 6 m bays, 12 m span) with a two-storey concrete office block, modelled in
  code. It is an illustration of the process, not one of the company's projects.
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
  murram: 0x9d8466,
  timber: 0x8f7048,
  concreteFresh: 0x7d807b,
  concrete: 0xaeb1ab,
  rebar: 0x5b4636,
  bolt: 0x3a3d3f,
  prop: 0xe0a81c,
  brick: 0xa65b40,
  steel: 0x4f5d66,
  purlin: 0xb7bec0,
  brace: 0x353d42,
  cladding: 0xe3e6e3,
  strip: 0xbfd0da,
  roof: 0x41679c,
  skylight: 0xc9d6de,
  trim: 0x8f999d,
  hood: 0x9aa1a4,
  shutter: 0xb2b8ba,
  louvre: 0x56626a,
  vent: 0xc8ced1,
  dado: 0x5d6970,
  frameWhite: 0xf3f2ed,
  officeWall: 0xd9ddd9,
  accent: 0x2b3840,
  stone: 0x5f645e,
  stepStone: 0x9c9e97,
  glass: 0x50708e,
  windowFrame: 0x27323a,
  tank: 0x222829,
  paving: 0xc9cac3,
  lawn: 0x7f9b60,
  asphalt: 0x737674,
  groundFinal: 0xadb49f,
  leaf: 0x4f7a45,
  leafDark: 0x3d6a3c,
  trunk: 0x86765f,
  hillsFar: 0xc6cfd3,
  hillsNear: 0xadbac0,
  sea: 0xa2b8c7,
  truckCab: 0xe8e6de,
  truckBody: 0x8a959b,
  tyre: 0x23282a,
  transformer: 0x76847f,
  pole: 0x3b444a,
  fence: 0x5d676c,
};

/* ---------- helpers ---------- */
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const linear = (x) => x;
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

/* ---------- the factory ---------- */
// Steel portal frames carry the shed; the office block on its left is a concrete frame.
const GX = [-12, -6, 0, 6, 12]; // portal frames, left → right (grid 3–7)
const ZC = 5.8; // side columns at z = ±ZC (grid A front, C back)
const WIND = 3; // gable wind posts at z = ±WIND on the two end frames
const PL = 0.45; // finished floor level
const BASE = 0.3; // top of pedestals and grade beams; the floor slab is cast from here up to PL
const EH = 6.6; // eave: top of the rafters at the outer face of the columns
const SL = 0.2; // roof slope, 1 in 5
const ZO = 5.95; // outer face of the side columns, z = ±ZO
const ZW = 6.2; // outer face of the side walls
const XW = 12.35; // outer face of the right gable wall
const XL = -12.47; // left end of the shed, against the office
const XR = XW + 0.25; // right end of the roof sheets (gable overhang)
const EAVE_Z = 6.55; // roof sheets overhang the side walls to here
const DADO = 3; // top of the brick dado wall; profiled sheets above
const PUR = 0.2; // purlin depth
const ROOF = (z) => EH + (ZO - Math.abs(z)) * SL; // top of the rafters
const SHEET = (z) => ROOF(z) + PUR; // underside of the roof sheets
const COL = { base: 0.32, top: 0.62 }; // tapered column depth
const RAF = { knee: 0.62, ridge: 0.42 }; // tapered rafter depth
const ZK = ZO - COL.top; // the rafters meet the columns here
const rafterDepth = (z) => lerp(RAF.knee, RAF.ridge, clamp01((ZK - Math.abs(z)) / ZK));
const S1 = { x0: 1, x1: 5, h: 4.5 }; // rolling shutter in the front wall
const S2 = { z0: -2.5, z1: 2.5, h: 5 }; // rolling shutter in the right gable
const FLOOR = { x0: XL, x1: XW - 0.23, z0: -(ZW - 0.23), z1: ZW - 0.23 }; // floor slab, inside the dado
const STRIP = [5.4, 6.15]; // translucent daylight strip along the side walls

// office block: concrete frame, ground + first floor
const OX = [-18.6, -12.6]; // grid 1, 2
const OZ = [-5.8, 0, 5.8]; // grid C, B, A
const OL = [PL, PL + 3.6, PL + 7.2]; // slab tops: 0.45, 4.05, 7.65
const ST = 0.15; // slab thickness
const BD = 0.45; // beam depth
const BW = 0.23; // beam width
const CS = 0.32; // column size
const WT = 0.23; // wall thickness
const IT = 0.115; // partition thickness (plan only)
const HALF = CS / 2;
const OFF = { x0: OX[0] - WT / 2, x1: OX[1] + WT / 2, z0: OZ[0] - WT / 2, z1: OZ[2] + WT / 2 }; // outer wall faces
const OSL = { x0: OFF.x0 - 0.1, x1: OFF.x1, z0: OFF.z0 - 0.1, z1: OFF.z1 + 0.1 }; // slab edges
const DOOR_X = -14.3; // office entrance

const PLOT = { x0: -22, x1: 19, z0: -10, z1: 18 };
const GATE = { x0: 0, x1: 6 }; // in line with the front shutter
const TRUCK_Z = ZW + 2.25; // where the truck parks, its back to the front shutter
const PIT = 1.5; // pit size
const PIT_DEPTH = 1.6;

// every footing: steel columns of the shed, concrete columns of the office
const FOOTINGS = [];
for (const x of GX) for (const s of [-1, 1]) FOOTINGS.push({ x, z: s * ZC, s, steel: true, kind: 'main' });
for (const x of [GX[0], GX[4]]) for (const s of [-1, 1]) FOOTINGS.push({ x, z: s * WIND, s, steel: true, kind: 'wind' });
for (const x of OX) for (const z of OZ) FOOTINGS.push({ x, z, steel: false, kind: 'rcc' });
// one pit per footing; pits that would overlap are dug as one
const PITS = (() => {
  const r = FOOTINGS.map(({ x, z }) => [x - PIT / 2, z - PIT / 2, x + PIT / 2, z + PIT / 2]);
  for (let again = true; again; ) {
    again = false;
    for (let i = 0; i < r.length && !again; i++) {
      for (let j = i + 1; j < r.length && !again; j++) {
        const [a, b] = [r[i], r[j]];
        if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) {
          r[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
          r.splice(j, 1);
          again = true;
        }
      }
    }
  }
  return r;
})();

/* Camera at rest for each stage. w × h: the area (metres) to keep in view. */
const KEYS = [
  { az: 0, el: 89.95, fov: 22, tx: -2.6, ty: 0, tz: 4, w: 50, h: 39.5 },
  { az: 30, el: 20, fov: 30, tx: -1.8, ty: 2.5, tz: 1.1, w: 39, h: 21.5 },
  { az: 24, el: 38, fov: 30, tx: -2.1, ty: -0.5, tz: 1.3, w: 42, h: 23 },
  { az: 28, el: 36, fov: 30, tx: -2.55, ty: -0.8, tz: 0.55, w: 40, h: 22 },
  { az: 36, el: 22, fov: 30, tx: -1.25, ty: 1.7, tz: 0.75, w: 37.2, h: 21 },
  { az: 40, el: 26, fov: 30, tx: -0.95, ty: 2.1, tz: 0.65, w: 37.5, h: 24.2 },
  { az: 30, el: 12, fov: 30, tx: -1.3, ty: 5, tz: 1.8, w: 37.4, h: 26.4 },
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
const merged = (geometries) => mergeGeometries(geometries.map((geometry) => ({ geometry })));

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

/* A flat plate in a Z–Y plane: pts are [z, y] pairs, extruded `thick` along X and centred on x. */
function zyPrism(pts, x, thick) {
  const s = new THREE.Shape();
  pts.forEach(([z, y], i) => (i ? s.lineTo(-z, y) : s.moveTo(-z, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  g.rotateY(Math.PI / 2);
  g.translate(x, 0, 0);
  return g;
}

/* An I-section member in the Z–Y plane at x. e1, e2: outer faces of its two flanges, [[z, y], [z, y]]. */
function iMember(e1, e2, x, { bf = 0.22, tf = 0.025, tw = 0.014 } = {}) {
  const inward = (a, b, other) => {
    let nz = a[1] - b[1];
    let ny = b[0] - a[0];
    const l = Math.hypot(nz, ny);
    nz /= l;
    ny /= l;
    if (nz * (other[0] - a[0]) + ny * (other[1] - a[1]) < 0) {
      nz = -nz;
      ny = -ny;
    }
    return (p, d) => [p[0] + nz * d, p[1] + ny * d];
  };
  const o1 = inward(e1[0], e1[1], e2[0]);
  const o2 = inward(e2[0], e2[1], e1[0]);
  return [
    zyPrism([e1[0], e1[1], o1(e1[1], tf), o1(e1[0], tf)], x, bf),
    zyPrism([e2[0], e2[1], o2(e2[1], tf), o2(e2[0], tf)], x, bf),
    zyPrism([o1(e1[0], tf), o1(e1[1], tf), o2(e2[1], tf), o2(e2[0], tf)], x, tw),
  ];
}

/* Texture coordinates from positions: fn(x, y, z) → [u, v]. Sheets use metres so one texture fits them all. */
function setUV(geo, fn) {
  const p = geo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [u, v] = fn(p.getX(i), p.getY(i), p.getZ(i));
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/* A quad from four corners (in order round the edge), wound to face `up`. */
function quadGeo(pts, up, uvFn) {
  let [a, b, c, d] = pts.map(([x, y, z]) => V3(x, y, z));
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a));
  if (n.dot(up) < 0) [b, d] = [d, b];
  const pos = [a, b, c, a, c, d].flatMap((v) => [v.x, v.y, v.z]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  if (uvFn) setUV(g, uvFn);
  return g;
}

/* A thin straight bar from a to b (bracing rods, goosenecks). */
function rodGeo(a, b, w = 0.04, h = w) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const g = new THREE.BoxGeometry(len, h, w);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

/* A flat outline in the XY plane: pts are [u, v]. */
const shapeGeo = (pts) => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v))));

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
  return new THREE.Mesh(geo, mat);
}

/* ====================================================================== */

export async function createHeroScene(canvas, options = {}) {
  const small = !!options.small;
  // options.views can adjust a stage's resting camera, e.g. { 6: { h: 21 } } for a wide picture
  const keys = KEYS.map((k, i) => ({ ...k, ...(options.views?.[i] || {}) }));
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
  scene.fog = new THREE.Fog(C.paper, 90, 220);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(22, 1, 0.5, 900);

  /* lights */
  const hemi = new THREE.HemisphereLight(0xf1f4f6, 0xa99f8c, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2.15);
  sun.position.set(-25, 46, 33);
  sun.target.position.set(-3, 2, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  const shadowCam = sun.shadow.camera;
  shadowCam.left = -31;
  shadowCam.right = 31;
  shadowCam.top = 29;
  shadowCam.bottom = -29;
  shadowCam.near = 5;
  shadowCam.far = 130;
  shadowCam.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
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
  // move a mesh's origin to (x, y, z) without moving the mesh, so it can grow from there
  const pivotAt = (m, x, y, z) => {
    m.geometry.translate(-x, -y, -z);
    m.position.set(x, y, z);
    return m;
  };

  /* ---------- textures drawn in code ---------- */
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const canvasTex = (w, h, draw, srgb) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const tex = new THREE.CanvasTexture(c);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    return tex;
  };
  // profiled metal sheet: one tile is 1 m wide with four trapezoidal ribs running along v
  const ribPhase = (x) => ((x + 0.5) % 64) / 64;
  const ribMap = canvasTex(
    256,
    4,
    (ctx, w, h) => {
      for (let x = 0; x < w; x++) {
        const p = ribPhase(x);
        const g = p < 0.4 ? 240 : p < 0.5 ? 232 : p < 0.84 ? 252 : 232;
        ctx.fillStyle = `rgb(${g},${g},${g})`;
        ctx.fillRect(x, 0, 1, h);
      }
    },
    true
  );
  const ribNormal = canvasTex(
    256,
    4,
    (ctx, w, h) => {
      for (let x = 0; x < w; x++) {
        const p = ribPhase(x);
        const f = p < 0.4 ? 0 : p < 0.5 ? -0.7 : p < 0.84 ? 0 : 0.7;
        const nz = Math.sqrt(1 - f * f);
        ctx.fillStyle = `rgb(${Math.round((f * 0.5 + 0.5) * 255)},128,${Math.round((nz * 0.5 + 0.5) * 255)})`;
        ctx.fillRect(x, 0, 1, h);
      }
    },
    false
  );
  // rolling shutter and louvre slats: one tile is 0.6 m tall, eight slats
  const slatMap = canvasTex(
    4,
    64,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        const p = (y % 8) / 8;
        const g = p < 0.15 ? 150 : Math.round(246 - p * 40);
        ctx.fillStyle = `rgb(${g},${g},${g})`;
        ctx.fillRect(0, y, w, 1);
      }
    },
    true
  );

  /* ---------- materials ---------- */
  const steelMat = std(C.steel, { roughness: 0.5, metalness: 0.35 });
  const purlinMat = std(C.purlin, { roughness: 0.4, metalness: 0.5 });
  const braceMat = std(C.brace, { roughness: 0.5, metalness: 0.4 });
  const sheetMat = (hex, extra = {}) =>
    std(hex, { roughness: 0.5, metalness: 0.25, map: ribMap, normalMap: ribNormal, side: THREE.DoubleSide, ...extra });
  const claddingMat = sheetMat(C.cladding);
  const stripMat = sheetMat(C.strip, { roughness: 0.35, metalness: 0.1 });
  const roofMat = sheetMat(C.roof);
  const skylightMat = sheetMat(C.skylight, { roughness: 0.3, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const trimMat = std(C.trim, { roughness: 0.5, metalness: 0.4 });
  const hoodMat = std(C.hood, { roughness: 0.5, metalness: 0.4 });
  const shutterMat = std(C.shutter, { roughness: 0.45, metalness: 0.45, map: slatMap, side: THREE.DoubleSide });
  const louvreMat = std(C.louvre, { roughness: 0.6, metalness: 0.3, map: slatMap });
  const ventMat = std(C.vent, { roughness: 0.3, metalness: 0.7 });
  const glassMat = new THREE.MeshStandardMaterial({ color: C.glass, roughness: 0.08, metalness: 0.35, envMapIntensity: 1.4 });
  const frameMat = std(C.windowFrame, { roughness: 0.5, metalness: 0.3 });
  const rebarMat = std(C.rebar, { roughness: 0.6, metalness: 0.4 });
  const boltMat = std(C.bolt, { roughness: 0.45, metalness: 0.6 });
  const poleMat = std(C.pole, { roughness: 0.5, metalness: 0.4 });

  /* ================= PLAN 1: paper, graph grid, layout plan ================= */
  const paper = new THREE.Mesh(
    new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: C.paper, toneMapped: false })
  );
  paper.position.y = -0.03;
  scene.add(paper);

  const graphSegs = new Segs();
  for (let i = -40; i <= 40; i++) {
    graphSegs.flat(i * 2, -80, i * 2, 80, -0.01);
    graphSegs.flat(-80, i * 2, 80, i * 2, -0.01);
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
  const planFades = []; // { mat, a, b } faded in by intro
  const Y = { fill: 0.004, col: 0.006, line: 0.008, label: 0.011 };

  // -- wall runs: drawn as outlines with openings, plus their solid fill
  const fillQuads = new Segs(); // reused as a raw list of quads (x0, z0, x1, z1)
  const wallOutline = new Segs();
  const officeOutline = new Segs();
  const innerOutline = new Segs();
  const openingSymbols = new Segs();
  const doorSwings = new Segs();
  const shutterSegs = new Segs();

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
    const p = (u, n) => toXZ(axis, u, n);
    for (const [a, b, capA, capB] of pieces) {
      if (b - a < 0.01) continue;
      const [x0, z0] = p(a, n0);
      const [x1, z1] = p(b, n1);
      fillQuads.a.push(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1));
      target.flat(...p(a, n0), ...p(b, n0), Y.line);
      target.flat(...p(a, n1), ...p(b, n1), Y.line);
      if (capA) target.flat(...p(a, n0), ...p(a, n1), Y.line);
      if (capB) target.flat(...p(b, n0), ...p(b, n1), Y.line);
    }
    // a door leaf drawn open, hinged at u = hu, opening towards side s (+1 / −1 in n)
    const swing = (hu, dir, w, s) => {
      const hn = s > 0 ? n1 : n0;
      doorSwings.flat(...p(hu, hn), ...p(hu, hn + s * w), Y.line);
      const N = 14;
      for (let i = 0; i < N; i++) {
        const t0 = (i / N) * (Math.PI / 2);
        const t1 = ((i + 1) / N) * (Math.PI / 2);
        doorSwings.flat(
          ...p(hu + dir * w * Math.sin(t0), hn + s * w * Math.cos(t0)),
          ...p(hu + dir * w * Math.sin(t1), hn + s * w * Math.cos(t1)),
          Y.line
        );
      }
    };
    for (const o of ops) {
      const a = o.c - o.w / 2;
      const b = o.c + o.w / 2;
      if (o.type === 'win') {
        openingSymbols.flat(...p(a, n0), ...p(b, n0), Y.line);
        openingSymbols.flat(...p(a, line), ...p(b, line), Y.line);
        openingSymbols.flat(...p(a, n1), ...p(b, n1), Y.line);
      } else if (o.type === 'shutter') {
        shutterSegs.flat(...p(a, line), ...p(b, line), Y.line);
      } else if (o.type === 'door') {
        if (o.hinge === 'b') swing(b, -1, o.w, o.swing);
        else swing(a, 1, o.w, o.swing);
      } else if (o.type === 'door2') {
        swing(a, 1, o.w / 2, o.swing);
        swing(b, -1, o.w / 2, o.swing);
      }
    }
  }

  const win = (c, w) => ({ c, w, type: 'win' });
  const zLine = ZW - WT / 2; // centre lines of the side walls
  const xLine = XW - WT / 2; // centre line of the right gable wall
  // shed: brick dado all round (the office closes the left end)
  planRun({ axis: 'x', line: zLine, from: XL, to: XW, thick: WT, capEnds: true, target: wallOutline,
    openings: [win(-9, 1.8), win(-3, 1.8), { c: (S1.x0 + S1.x1) / 2, w: S1.x1 - S1.x0, type: 'shutter' }, win(9, 1.8)] });
  planRun({ axis: 'x', line: -zLine, from: XL, to: XW, thick: WT, capEnds: true, target: wallOutline,
    openings: [win(-9, 1.8), win(-3, 1.8), win(3, 1.8), win(9, 1.8)] });
  planRun({ axis: 'z', line: xLine, from: -(ZW - WT), to: ZW - WT, thick: WT, target: wallOutline,
    openings: [win(-4.4, 1.4), { c: 0, w: S2.z1 - S2.z0, type: 'shutter' }, win(4.4, 1.4)] });
  // office block
  planRun({ axis: 'x', line: OZ[2], from: OFF.x0, to: OFF.x1, thick: WT, capEnds: true, target: officeOutline,
    openings: [win(-17, 2), { c: DOOR_X, w: 1.8, type: 'door2', swing: -1 }] });
  planRun({ axis: 'x', line: OZ[0], from: OFF.x0, to: OFF.x1, thick: WT, capEnds: true, target: officeOutline,
    openings: [win(-17, 1.8), win(-14.2, 1.8)] });
  planRun({ axis: 'z', line: OX[0], from: OFF.z0 + WT, to: OFF.z1 - WT, thick: WT, target: officeOutline,
    openings: [win(-2.9, 1.8), win(2.9, 1.8)] });
  planRun({ axis: 'z', line: OX[1], from: OFF.z0 + WT, to: OFF.z1 - WT, thick: WT, target: officeOutline });
  // office partitions: reception in front, an office room and the stair behind
  planRun({ axis: 'x', line: 0, from: OFF.x0 + WT, to: -15.4 - IT / 2, thick: IT, target: innerOutline,
    openings: [{ c: -17, w: 0.9, type: 'door', hinge: 'a', swing: -1 }] });
  planRun({ axis: 'z', line: -15.4, from: OFF.z0 + WT, to: IT / 2, thick: IT, target: innerOutline });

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
  // columns: steel I-sections (their base), wind posts, concrete squares
  {
    const pos = [];
    const quad = (x0, z0, x1, z1) => pos.push(x0, Y.col, z0, x0, Y.col, z1, x1, Y.col, z1, x0, Y.col, z0, x1, Y.col, z1, x1, Y.col, z0);
    for (const f of FOOTINGS) {
      if (f.kind === 'rcc') quad(f.x - HALF, f.z - HALF, f.x + HALF, f.z + HALF);
      else if (f.kind === 'main') {
        const zc = f.s * (ZO - COL.base / 2);
        quad(f.x - 0.11, zc - COL.base / 2, f.x + 0.11, zc + COL.base / 2);
      } else quad(f.x - 0.15, f.z - 0.1, f.x + 0.15, f.z + 0.1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.MeshBasicMaterial({ color: C.blue, transparent: true, opacity: 0, toneMapped: false, side: THREE.DoubleSide, depthWrite: false });
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = 2;
    plan.add(m);
    planFades.push({ mat, a: 0.24, b: 0.36 });
  }

  // plot boundary (chain line), open at the gate
  const plotSegs = new Segs()
    .flat(PLOT.x0, PLOT.z1, GATE.x0, PLOT.z1, Y.line)
    .flat(GATE.x1, PLOT.z1, PLOT.x1, PLOT.z1, Y.line)
    .flat(PLOT.x1, PLOT.z1, PLOT.x1, PLOT.z0, Y.line)
    .flat(PLOT.x1, PLOT.z0, PLOT.x0, PLOT.z0, Y.line)
    .flat(PLOT.x0, PLOT.z0, PLOT.x0, PLOT.z1, Y.line);
  // grid axes with bubbles: shed lines on top, office lines below, lettered lines on the left
  const axisSegs = new Segs();
  const bubbleSegs = new Segs();
  const R = 0.75; // bubble radius
  const BUB = { top: PLOT.z0 - 1.7, bottom: PLOT.z1 + 1.7, left: PLOT.x0 - 1.7 };
  const xLines = [OX[0], OX[1], ...GX];
  for (const x of GX) {
    axisSegs.flat(x, BUB.top + R, x, 11.6, Y.line);
    bubbleSegs.circle(x, BUB.top, R, Y.line, 30);
  }
  for (const x of OX) {
    axisSegs.flat(x, BUB.bottom - R, x, -8, Y.line);
    bubbleSegs.circle(x, BUB.bottom, R, Y.line, 30);
  }
  for (const z of OZ) {
    axisSegs.flat(BUB.left + R, z, 14.6, z, Y.line);
    bubbleSegs.circle(BUB.left, z, R, Y.line, 30);
  }

  // stair in the office: dog-legged, landing at the back
  const stairSegs = new Segs();
  {
    const xa = -15.4 + IT / 2;
    const xb = OFF.x1 - WT;
    const xm = (xa + xb) / 2;
    const za = OFF.z0 + WT;
    const zb = -0.5;
    const landing = za + 1.3;
    stairSegs.flat(xa, landing, xb, landing, Y.line);
    for (let z = landing + 0.28; z < zb - 0.05; z += 0.28) stairSegs.flat(xa, z, xb, z, Y.line);
    stairSegs.flat(xm - 0.06, landing, xm - 0.06, zb, Y.line).flat(xm + 0.06, landing, xm + 0.06, zb, Y.line);
    // walking line with arrow
    const wl = (xa + xm) / 2;
    const wr = (xm + xb) / 2;
    stairSegs.flat(wl, zb - 0.3, wl, landing - 0.6, Y.line);
    stairSegs.flat(wl, landing - 0.6, wr, landing - 0.6, Y.line);
    stairSegs.flat(wr, landing - 0.6, wr, zb - 0.7, Y.line);
    stairSegs.flat(wr, zb - 0.7, wr - 0.16, zb - 0.98, Y.line).flat(wr, zb - 0.7, wr + 0.16, zb - 0.98, Y.line);
  }

  // site: security cabin, ramps, entrance steps, the sliding gate (open), transformer
  const siteSegs = new Segs();
  siteSegs.rect(7.6, 14.4, 10, 16.8, Y.line);
  siteSegs.rect(S1.x0 - 0.4, ZW, S1.x1 + 0.4, ZW + 2.1, Y.line);
  siteSegs.rect(XW, S2.z0 - 0.2, XW + 2.05, S2.z1 + 0.2, Y.line);
  siteSegs.rect(DOOR_X - 1.3, OFF.z1, DOOR_X + 1.3, OFF.z1 + 0.96, Y.line);
  for (const d of [0.32, 0.64]) siteSegs.flat(DOOR_X - 1.3, OFF.z1 + d, DOOR_X + 1.3, OFF.z1 + d, Y.line);
  siteSegs.flat(GATE.x0 - 6.65, PLOT.z1 - 0.3, GATE.x0 - 0.45, PLOT.z1 - 0.3, Y.line);
  siteSegs.rect(15.65, -7.7, 17.15, -6.7, Y.line);
  const fenceSegs = new Segs().rect(14.4, -9.3, 18.4, -5.1, Y.line);

  // dimension lines: along X in front of the building, along Z on the left of the office
  const dimSegs = new Segs();
  const tick = (x, z) => dimSegs.flat(x - 0.3, z + 0.3, x + 0.3, z - 0.3, Y.line);
  const DX = { from: 6.8, chain: 9.4, overall: 10.9 };
  for (const x of xLines) {
    dimSegs.flat(x, DX.from, x, DX.chain + 0.35, Y.line);
    tick(x, DX.chain);
  }
  dimSegs.flat(OX[0] - 0.35, DX.chain, GX[4] + 0.35, DX.chain, Y.line);
  for (const x of [OX[0], GX[4]]) {
    dimSegs.flat(x, DX.chain + 0.35, x, DX.overall + 0.35, Y.line);
    tick(x, DX.overall);
  }
  dimSegs.flat(OX[0] - 0.35, DX.overall, GX[4] + 0.35, DX.overall, Y.line);
  const DZ = { from: OFF.x0 - 0.45, chain: -20.1, overall: -21.2 };
  for (const z of OZ) {
    dimSegs.flat(DZ.from, z, DZ.chain - 0.35, z, Y.line);
    tick(DZ.chain, z);
  }
  dimSegs.flat(DZ.chain, OZ[0] - 0.35, DZ.chain, OZ[2] + 0.35, Y.line);
  for (const z of [OZ[0], OZ[2]]) {
    dimSegs.flat(DZ.chain - 0.35, z, DZ.overall - 0.35, z, Y.line);
    tick(DZ.overall, z);
  }
  dimSegs.flat(DZ.overall, OZ[0] - 0.35, DZ.overall, OZ[2] + 0.35, Y.line);

  // north arrow (in the empty front corner of the plot; north is up)
  const NA = { x: 16.6, z: 15.2 };
  const northSegs = new Segs();
  northSegs.circle(NA.x, NA.z, 0.95, Y.line, 36);
  northSegs.flat(NA.x, NA.z + 0.8, NA.x, NA.z - 1.3, Y.line);
  northSegs.flat(NA.x, NA.z - 1.3, NA.x - 0.32, NA.z - 0.7, Y.line).flat(NA.x, NA.z - 1.3, NA.x + 0.32, NA.z - 0.7, Y.line);

  const addPlanLines = (segs, a, b, style) => {
    const obj = fatLines(segs, style);
    obj.renderOrder = 3;
    plan.add(obj);
    planLines.push({ obj, a, b, n: obj.userData.count });
    return obj;
  };
  addPlanLines(plotSegs, 0.0, 0.12, { color: C.blue, width: 1.0, dashed: true, dash: 1.8, gap: 0.6 });
  addPlanLines(axisSegs, 0.06, 0.26, { color: C.blue, width: 0.9, dashed: true, dash: 1.4, gap: 0.45 });
  addPlanLines(bubbleSegs, 0.18, 0.3, { color: C.blue, width: 1.1 });
  addPlanLines(wallOutline, 0.28, 0.5, { color: C.blue, width: 1.7 });
  addPlanLines(officeOutline, 0.4, 0.58, { color: C.blue, width: 1.7 });
  addPlanLines(innerOutline, 0.5, 0.64, { color: C.blue, width: 1.2 });
  addPlanLines(openingSymbols, 0.56, 0.72, { color: C.blue, width: 1.0 });
  addPlanLines(shutterSegs, 0.6, 0.7, { color: C.blue, width: 1.2, dashed: true, dash: 0.5, gap: 0.3 });
  addPlanLines(doorSwings, 0.62, 0.78, { color: C.blue, width: 1.0 });
  addPlanLines(stairSegs, 0.66, 0.82, { color: C.blue, width: 1.0 });
  addPlanLines(siteSegs, 0.7, 0.86, { color: C.blue, width: 1.0 });
  addPlanLines(fenceSegs, 0.72, 0.86, { color: C.blue, width: 1.0, dashed: true, dash: 0.5, gap: 0.3 });
  addPlanLines(dimSegs, 0.76, 0.93, { color: C.blue, width: 0.9 });
  addPlanLines(northSegs, 0.84, 0.95, { color: C.blue, width: 1.1 });

  // labels: laid flat, reading upright in the plan view (north up); vertical ones read bottom → top
  const labelGroup = new THREE.Group();
  plan.add(labelGroup);
  const addLabel = (text, x, z, opts) => {
    const m = flatLabel(text, { font: fontFamily, ...opts });
    m.rotation.y = opts?.vertical ? Math.PI / 2 : 0;
    m.position.set(x, Y.label, z);
    m.renderOrder = 4;
    labelGroup.add(m);
    planFades.push({ mat: m.material, a: opts?.a ?? 0.84, b: opts?.b ?? 1.0 });
    return m;
  };
  xLines.forEach((x, i) => addLabel(String(i + 1), x, i < 2 ? BUB.bottom : BUB.top, { height: 0.85, a: 0.3, b: 0.42 }));
  ['C', 'B', 'A'].forEach((n, i) => addLabel(n, BUB.left, OZ[i], { height: 0.85, a: 0.3, b: 0.42 }));
  addLabel('N', NA.x, NA.z - 2.0, { height: 0.75, a: 0.9, b: 1 });
  addLabel('Production hall', 0, -1, { height: 1.05, weight: 650 });
  addLabel('24.0 m × 12.0 m', 0, 0.75, { height: 0.62, weight: 500 });
  addLabel('Reception', -15.6, 3.1, { height: 0.62, weight: 650 });
  addLabel('Office', -17, -2.9, { height: 0.62, weight: 650 });
  addLabel('Shutter', (S1.x0 + S1.x1) / 2, ZW + 1.15, { height: 0.5, weight: 550 });
  addLabel('Shutter', XW + 1.05, 0, { height: 0.5, weight: 550, vertical: true });
  addLabel('Gate', (GATE.x0 + GATE.x1) / 2, PLOT.z1 - 1.3, { height: 0.62, weight: 650 });
  addLabel('Security', 8.8, 15.6, { height: 0.48, weight: 600 });
  addLabel('Transformer', 16.4, -5.85, { height: 0.48, weight: 600 });
  // dimension figures (mm): horizontal ones sit above their line; vertical ones read bottom → top
  const dimTxt = (text, x, z, vertical = false) => addLabel(text, x, z, { height: 0.55, weight: 550, a: 0.86, b: 1, vertical });
  dimTxt('6000', (OX[0] + OX[1]) / 2, DX.chain - 0.5);
  for (let i = 0; i < 4; i++) dimTxt('6000', (GX[i] + GX[i + 1]) / 2, DX.chain - 0.5);
  dimTxt('30600', (OX[0] + GX[4]) / 2, DX.overall - 0.5);
  dimTxt('5800', DZ.chain - 0.5, (OZ[0] + OZ[1]) / 2, true);
  dimTxt('5800', DZ.chain - 0.5, (OZ[1] + OZ[2]) / 2, true);
  dimTxt('11600', DZ.overall - 0.5, 0, true);

  /* ================= BUILDING MESHES (final positions) ================= */
  const ghostSources = []; // meshes whose outlines make the Plan 2 line drawing
  const ghostExtra = new Segs(); // more lines for that drawing: sheet joints
  const building = new THREE.Group();
  scene.add(building);
  const put = (m, ghost = false, parent = building) => {
    parent.add(m);
    if (ghost) ghostSources.push(m);
    return m;
  };

  // ---- concrete pour groups: fresh (dark) → cured (light) → painted in Plan 7
  const pours = [];
  const pourGroup = (end, paintHex, curedHex = C.concrete) => {
    const p = { mat: std(C.concreteFresh), end, cured: color(curedHex), paint: color(paintHex) };
    pours.push(p);
    return p;
  };
  const fresh = color(C.concreteFresh);

  // ---- foundations: footings, pedestals, anchor bolts (steel) or starter bars (concrete)
  const pFoot = pourGroup(2.6, C.concrete);
  const pPed = pourGroup(2.8, C.concrete);
  const boltGeo = merged([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => boxGeo(0.035, 0.16, 0.035, sx * 0.09, 0.08, sz * 0.17)));
  const stubsGeo = (() => {
    const o = HALF - 0.05;
    return merged([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => boxGeo(0.028, 0.7, 0.028, sx * o, 0.35, sz * o)));
  })();
  FOOTINGS.forEach((f, i) => {
    const fs = f.steel ? 1.3 : 1.2;
    const ft = put(shadowy(new THREE.Mesh(boxGeo(fs, 0.4, fs, 0, 0.2, 0), pFoot.mat)));
    ft.position.set(f.x, -PIT_DEPTH + 0.05, f.z);
    const top = f.steel ? BASE : PL;
    const y0 = -PIT_DEPTH + 0.45;
    const h = top - y0;
    const [pw, pd] = f.kind === 'main' ? [0.55, 0.7] : f.kind === 'wind' ? [0.7, 0.55] : [CS, CS];
    const ped = put(shadowy(new THREE.Mesh(boxGeo(pw, h, pd, 0, h / 2, 0), pPed.mat)));
    ped.position.set(f.x, y0, f.kind === 'main' ? f.s * (ZO - COL.base / 2) : f.z);
    const tops = put(new THREE.Mesh(f.steel ? boltGeo : stubsGeo, f.steel ? boltMat : rebarMat));
    tops.castShadow = true;
    tops.position.set(ped.position.x, top, ped.position.z);
    if (f.kind === 'wind') tops.rotation.y = Math.PI / 2;
    const s = i * 0.004;
    anim(2.44 + s, 2.56 + s, (v) => setScaleY(ft, v));
    anim(2.6 + s, 2.74 + s, (v) => setScaleY(ped, v), easeInOut);
    anim(2.74 + s, 2.82 + s, (v) => setScaleY(tops, v));
  });

  // ---- grade beams round the shed and compacted fill inside them
  const pGB = pourGroup(3.22, C.stone);
  const gradeBeams = [];
  const gbX = (x0, x1, z) => {
    const L = x1 - x0;
    const m = put(shadowy(new THREE.Mesh(boxGeo(L, 0.7, 0.3, L / 2, -0.35, 0), pGB.mat)));
    m.position.set(x0, BASE, z);
    m.userData.axis = 'x';
    gradeBeams.push(m);
  };
  const gbZ = (z0, z1, x) => {
    const L = z1 - z0;
    const m = put(shadowy(new THREE.Mesh(boxGeo(0.3, 0.7, L, 0, -0.35, L / 2), pGB.mat)));
    m.position.set(x, BASE, z0);
    m.userData.axis = 'z';
    gradeBeams.push(m);
  };
  gbX(XL, XW, ZW - 0.15);
  gbX(XL, XW, -(ZW - 0.15));
  gbZ(-(ZW - 0.3), ZW - 0.3, XW - 0.15);
  gbZ(-(ZW - 0.3), ZW - 0.3, XL + 0.15);
  const growBeams = (beams, a, step, dur) =>
    beams.forEach((m, j) =>
      anim(a + j * step, a + j * step + dur, (v) => (m.userData.axis === 'x' ? setScaleX(m, v) : setScaleZ(m, v)))
    );
  growBeams(gradeBeams, 3.1, 0.015, 0.08);
  const fillMat = std(C.murram, { roughness: 1 });
  const fillW = XW - XL - 0.6;
  const fillD = 2 * (ZW - 0.3);
  const shedFill = put(shadowy(new THREE.Mesh(boxGeo(fillW, BASE, fillD, fillW / 2, BASE / 2, fillD / 2), fillMat), false));
  shedFill.position.set(XL + 0.3, 0, -(ZW - 0.3));
  anim(3.2, 3.32, (v) => setScaleY(shedFill, v), easeInOut);

  // ---- office: plinth beams and plinth
  const pPB = pourGroup(3.22, C.stone);
  const pPlinth = pourGroup(3.34, C.stone);
  const officeBeamsAt = (yTop, mat) => {
    const out = [];
    for (const z of OZ) {
      const L = OX[1] - OX[0];
      const m = put(shadowy(new THREE.Mesh(boxGeo(L, BD, BW, L / 2, -BD / 2, 0), mat)));
      m.position.set(OX[0], yTop, z);
      m.userData.axis = 'x';
      out.push(m);
    }
    for (const x of OX) {
      const L = OZ[2] - OZ[0];
      const m = put(shadowy(new THREE.Mesh(boxGeo(BW, BD, L, 0, -BD / 2, L / 2), mat)));
      m.position.set(x, yTop, OZ[0]);
      m.userData.axis = 'z';
      out.push(m);
    }
    return out;
  };
  growBeams(officeBeamsAt(PL, pPB.mat), 3.1, 0.012, 0.07);
  const plinthW = OFF.x1 - OFF.x0;
  const plinthD = OFF.z1 - OFF.z0;
  const officePlinth = put(shadowy(new THREE.Mesh(boxGeo(plinthW, PL, plinthD, plinthW / 2, PL / 2, plinthD / 2), pPlinth.mat)), true);
  officePlinth.position.set(OFF.x0, 0, OFF.z0);
  anim(3.22, 3.34, (v) => setScaleY(officePlinth, v), easeInOut);

  // ---- steel frames: tapered columns and rafters, wind posts on the gables
  const steelCols = [];
  const windPosts = [];
  for (const f of FOOTINGS) {
    if (f.kind === 'main') {
      const s = f.s;
      const parts = iMember([[s * ZO, BASE], [s * ZO, EH]], [[s * (ZO - COL.base), BASE], [s * ZK, ROOF(ZK)]], f.x);
      parts.push(boxGeo(0.36, 0.03, 0.52, f.x, BASE + 0.015, s * (ZO - COL.base / 2))); // base plate
      const g = merged(parts);
      g.translate(0, -BASE, 0);
      const m = put(shadowy(new THREE.Mesh(g, steelMat)));
      m.position.y = BASE;
      steelCols.push(m);
    } else if (f.kind === 'wind') {
      const h = ROOF(WIND) - rafterDepth(WIND) - BASE;
      const g = merged([
        boxGeo(0.025, h, 0.2, -0.14, h / 2, 0),
        boxGeo(0.025, h, 0.2, 0.14, h / 2, 0),
        boxGeo(0.255, h, 0.014, 0, h / 2, 0),
        boxGeo(0.46, 0.03, 0.34, 0, 0.015, 0),
      ]);
      const m = put(shadowy(new THREE.Mesh(g, steelMat)));
      m.position.set(f.x, BASE, f.z);
      windPosts.push(m);
    }
  }
  const rafters = GX.map((x) => {
    const parts = [];
    for (const s of [-1, 1]) {
      parts.push(...iMember([[s * ZK, ROOF(ZK)], [0, ROOF(0)]], [[s * ZK, ROOF(ZK) - RAF.knee], [0, ROOF(0) - RAF.ridge]], x));
    }
    return put(shadowy(new THREE.Mesh(merged(parts), steelMat)));
  });
  steelCols.forEach((m, i) => anim(3.3 + i * 0.018, 3.42 + i * 0.018, (v) => setScaleY(m, v), easeInOut));
  rafters.forEach((m, i) =>
    anim(3.54 + i * 0.07, 3.68 + i * 0.07, (v) => {
      m.visible = v > 0.001;
      m.position.y = (1 - v) * 3.2;
    })
  );
  windPosts.forEach((m, i) => anim(3.86 + i * 0.015, 3.94 + i * 0.015, (v) => setScaleY(m, v), easeInOut));

  // ---- secondary steel: eave struts, purlins, girts, bracing
  const theta = Math.atan(SL);
  const eaveStruts = [-1, 1].map((s) => {
    const L = XR - 0.1 - XL;
    const m = put(shadowy(new THREE.Mesh(boxGeo(L, 0.2, 0.15, L / 2, -0.1, 0), purlinMat)));
    m.position.set(XL, ROOF(ZO - 0.1), s * (ZO - 0.1));
    return m;
  });
  const purlins = [];
  for (const s of [1, -1]) {
    for (const pz of [5.8, 4.45, 3.1, 1.75, 0.35]) {
      const L = XR - 0.1 - XL;
      const m = put(shadowy(new THREE.Mesh(boxGeo(L, PUR, 0.07, L / 2, PUR / 2, 0), purlinMat)));
      m.position.set(XL, ROOF(pz), s * pz);
      m.rotation.x = s * theta;
      purlins.push(m);
    }
  }
  const GIRT_Y = [DADO + 0.12, 4.65, 6.1];
  const girts = [];
  const girtX = (x0, x1, y, z) => {
    const L = x1 - x0;
    const m = put(shadowy(new THREE.Mesh(boxGeo(L, 0.07, 0.2, L / 2, 0, 0), purlinMat)));
    m.position.set(x0, y, z);
    m.userData.axis = 'x';
    girts.push(m);
  };
  const girtZ = (z0, z1, y, x) => {
    const L = z1 - z0;
    const m = put(shadowy(new THREE.Mesh(boxGeo(0.2, 0.07, L, 0, 0, L / 2), purlinMat)));
    m.position.set(x, y, z0);
    m.userData.axis = 'z';
    girts.push(m);
  };
  for (const s of [-1, 1]) {
    for (const y of GIRT_Y) {
      const z = s * (ZO + 0.1);
      if (s > 0 && y < PL + S1.h) {
        girtX(XL, S1.x0 - 0.12, y, z);
        girtX(S1.x1 + 0.12, XW - 0.05, y, z);
      } else girtX(XL, XW - 0.05, y, z);
    }
  }
  for (const y of GIRT_Y) {
    const x = GX[4] + 0.21;
    if (y < PL + S2.h) {
      girtZ(-ZO, S2.z0 - 0.12, y, x);
      girtZ(S2.z1 + 0.12, ZO, y, x);
    } else girtZ(-ZO, ZO, y, x);
  }
  const roofBrace = [];
  const wallBrace = [];
  for (const [x0, x1] of [[GX[0], GX[1]], [GX[3], GX[4]]]) {
    for (const s of [-1, 1]) {
      const zs = [5.2, 2.75, 0.3];
      for (let k = 0; k < 2; k++) {
        const za = zs[k];
        const zb = zs[k + 1];
        const P = (x, z) => V3(x, ROOF(z) + 0.03, s * z);
        roofBrace.push(rodGeo(P(x0, za), P(x1, zb)), rodGeo(P(x1, za), P(x0, zb)));
      }
      const z = s * (ZO - 0.16);
      const ya = BASE + 0.5;
      const yb = EH - 0.45;
      wallBrace.push(rodGeo(V3(x0, ya, z), V3(x1, yb, z)), rodGeo(V3(x1, ya, z), V3(x0, yb, z)));
    }
  }
  const roofBracing = pivotAt(put(shadowy(new THREE.Mesh(merged(roofBrace), braceMat))), XL, 0, 0);
  const wallBracing = put(shadowy(new THREE.Mesh(merged(wallBrace), braceMat)));

  anim(4.04, 4.1, (v) => eaveStruts.forEach((m) => setScaleX(m, v)), easeInOut);
  purlins.forEach((m, i) => anim(4.06 + (i % 5) * 0.03 + (i >= 5 ? 0.012 : 0), 4.14 + (i % 5) * 0.03 + (i >= 5 ? 0.012 : 0), (v) => setScaleX(m, v), easeInOut));
  anim(4.1, 4.16, (v) => setScaleY(wallBracing, v), easeInOut);
  anim(4.2, 4.3, (v) => setScaleX(roofBracing, v), easeInOut);
  girts.forEach((m, i) =>
    anim(4.28 + (i % 6) * 0.014, 4.36 + (i % 6) * 0.014, (v) => (m.userData.axis === 'x' ? setScaleX(m, v) : setScaleZ(m, v)), easeInOut)
  );

  // ---- shed floor: cast in eight panels, chequerboard order (each a slightly different shade once cured)
  const floorPanels = [];
  {
    const xs = [FLOOR.x0, GX[1], GX[2], GX[3], FLOOR.x1];
    const zs = [FLOOR.z0, 0, FLOOR.z1];
    let ka = 0;
    let kb = 0;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 2; j++) {
        const first = (i + j) % 2 === 0;
        const a = first ? 4.5 + ka++ * 0.045 : 4.76 + kb++ * 0.045;
        const cured = color(C.concrete).multiplyScalar(1 + (((i * 3 + j * 5) % 5) - 2) * 0.012);
        const p = { mat: std(C.concreteFresh), end: a + 0.12, cured, paint: cured.clone() }; // floors stay wet a little longer
        pours.push(p);
        const w = xs[i + 1] - xs[i];
        const d = zs[j + 1] - zs[j];
        const m = put(shadowy(new THREE.Mesh(boxGeo(w, PL - BASE, d, w / 2, (PL - BASE) / 2, d / 2), p.mat), false));
        m.position.set(xs[i], BASE, zs[j]);
        floorPanels.push(m);
        anim(a, a + 0.07, (v) => setScaleX(m, v), easeInOut);
      }
    }
  }

  // ---- office frame: columns, beams, slabs on props
  const pColGF = pourGroup(3.48, C.frameWhite);
  const pBeamFF = pourGroup(3.72, C.frameWhite);
  const pSlabFF = pourGroup(4.14, C.frameWhite);
  const pColFF = pourGroup(4.26, C.frameWhite);
  const pBeamRF = pourGroup(4.36, C.frameWhite);
  const pSlabRF = pourGroup(4.46, C.frameWhite);
  const officeColsAt = (y0, y1, mat) => {
    const out = [];
    for (const x of OX) {
      for (const z of OZ) {
        const h = y1 - y0;
        const m = put(shadowy(new THREE.Mesh(boxGeo(CS, h, CS, 0, h / 2, 0), mat)), true);
        m.position.set(x, y0, z);
        out.push(m);
      }
    }
    return out;
  };
  const colsGF = officeColsAt(OL[0], OL[1] - ST, pColGF.mat);
  const colsFF = officeColsAt(OL[1], OL[2] - ST, pColFF.mat);
  const stubsOn = (cols, yTop) =>
    cols.map((c) => {
      const m = put(new THREE.Mesh(stubsGeo, rebarMat));
      m.castShadow = true;
      m.position.set(c.position.x, yTop, c.position.z);
      return m;
    });
  const stubsGF = stubsOn(colsGF, OL[1] - ST);
  const stubsFF = stubsOn(colsFF, OL[2] - ST); // stick out of the roof until the parapet goes up
  const riseColumns = (cols, stubs, a, step, dur) =>
    cols.forEach((c, i) => {
      const s = a + i * step;
      anim(s, s + dur, (v) => setScaleY(c, v), easeInOut);
      if (stubs) anim(s + dur * 0.8, s + dur * 1.2, (v) => setScaleY(stubs[i], v));
    });
  riseColumns(colsGF, stubsGF, 3.32, 0.014, 0.1);
  const beamsFF = officeBeamsAt(OL[1] - ST, pBeamFF.mat);
  growBeams(beamsFF, 3.58, 0.02, 0.07);
  riseColumns(colsFF, null, 4.14, 0.012, 0.08);
  const beamsRF = officeBeamsAt(OL[2] - ST, pBeamRF.mat);
  growBeams(beamsRF, 4.26, 0.012, 0.06);
  [...beamsFF, ...beamsRF].forEach((m) => ghostSources.push(m));
  const slabW = OSL.x1 - OSL.x0;
  const slabD = OSL.z1 - OSL.z0;
  const slabGeo = boxGeo(slabW, ST, slabD, slabW / 2, -ST / 2, slabD / 2);
  const officeSlab = (yTop, mat) => {
    const m = put(shadowy(new THREE.Mesh(slabGeo, mat)), true);
    m.position.set(OSL.x0, yTop, OSL.z0);
    return m;
  };
  const slabFF = officeSlab(OL[1], pSlabFF.mat);
  const slabRF = officeSlab(OL[2], pSlabRF.mat);
  anim(4.02, 4.14, (v) => setScaleX(slabFF, v), easeInOut);
  anim(4.34, 4.46, (v) => setScaleX(slabRF, v), easeInOut);

  // props (steel, painted yellow) under the slab being cast
  const propGeo = boxGeo(0.07, 1, 0.07, 0, 0.5, 0);
  const propMat = std(C.prop, { roughness: 0.6 });
  const propsAt = (y0, y1, win4) => {
    const pts = [];
    for (let x = OFF.x0 + 0.55; x < OFF.x1 - 0.3; x += 1.2) {
      for (let z = OFF.z0 + 0.55; z < OFF.z1 - 0.3; z += 1.2) {
        let near = false;
        for (const gx of OX) for (const gz of OZ) if (Math.abs(gx - x) < 0.45 && Math.abs(gz - z) < 0.45) near = true;
        if (!near) pts.push([x, z]);
      }
    }
    const im = new THREE.InstancedMesh(propGeo, propMat, pts.length);
    const mtx = new THREE.Matrix4();
    pts.forEach(([x, z], i) => {
      mtx.makeScale(1, y1 - y0, 1).setPosition(x, 0, z);
      im.setMatrixAt(i, mtx);
    });
    im.castShadow = true;
    im.position.y = y0;
    im.userData.win = win4;
    return put(im);
  };
  const propsAll = [propsAt(OL[0], OL[1] - ST, [3.5, 3.58, 4.6, 4.66]), propsAt(OL[1], OL[2] - ST, [4.22, 4.3, 5.0, 5.06])];

  // ---- walls, openings, sheets, roof
  const dadoMat = std(C.brick, { roughness: 0.95 });
  const officeWallMat = std(C.brick, { roughness: 0.95 });
  const parapetMat = std(C.brick, { roughness: 0.95 });
  const chajjaMat = std(C.frameWhite);
  const openingGroups = [];
  const chajjas = [];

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
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(o.w - 0.1, o.h - 0.1), glassMat);
    glass.position.z = zf - 0.01;
    g.add(glass);
    // mullions; steel windows also get a glazing bar across the middle
    const n = Math.max(1, Math.round(o.w / (o.kind === 'steel' ? 0.6 : 1.1)));
    for (let i = 1; i < n; i++) {
      const mul = new THREE.Mesh(boxGeo(0.045, o.h - 0.1, 0.06), frameMat);
      mul.position.set(-o.w / 2 + (i * o.w) / n, 0, zf);
      g.add(mul);
      ghostSources.push(mul);
    }
    if (o.kind === 'steel') {
      const bar = new THREE.Mesh(boxGeo(o.w - 0.1, 0.045, 0.06), frameMat);
      bar.position.z = zf;
      g.add(bar);
      ghostSources.push(bar);
    }
    if (withChajja) {
      const cd = 0.5;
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

  // brick dado round the shed, with steel windows
  const dadoWalls = [];
  const SWIN = (c, w = 1.8) => ({ kind: 'steel', c, w, sill: PL + 0.9 - BASE, h: 1.2 });
  const dadoRun = (axis, line, out, from, to, ops) => {
    const geo = wallPanelGeometry(to - from, DADO - BASE, ops.map((o) => ({ u: o.c - from, w: o.w, sill: o.sill, h: o.h })));
    const m = put(shadowy(new THREE.Mesh(geo, dadoMat)), true);
    if (axis === 'x') m.position.set(from, BASE, line);
    else {
      m.rotation.y = -Math.PI / 2;
      m.position.set(line, BASE, from);
    }
    dadoWalls.push(m);
    for (const o of ops) makeOpening(o, axis, line, out, o.c, BASE + o.sill + o.h / 2, false);
  };
  dadoRun('x', zLine, 1, XL, S1.x0, [SWIN(-9), SWIN(-3)]);
  dadoRun('x', zLine, 1, S1.x1, XW, [SWIN(9)]);
  dadoRun('x', -zLine, -1, XL, XW, [SWIN(-9), SWIN(-3), SWIN(3), SWIN(9)]);
  dadoRun('z', xLine, 1, -(ZW - WT), S2.z0, [SWIN(-4.4, 1.4)]);
  dadoRun('z', xLine, 1, S2.z1, ZW - WT, [SWIN(4.4, 1.4)]);

  // profiled sheets on the side walls: lower band, daylight strip, top band
  const cladding = [];
  const band = (y0, y1, notch, mat, z) => {
    const pts = notch
      ? [[XL, y0], [S1.x0, y0], [S1.x0, notch], [S1.x1, notch], [S1.x1, y0], [XW, y0], [XW, y1], [XL, y1]]
      : [[XL, y0], [XW, y0], [XW, y1], [XL, y1]];
    const g = shapeGeo(pts);
    g.translate(0, 0, z);
    setUV(g, (x, y) => [x, y]);
    cladding.push(pivotAt(put(shadowy(new THREE.Mesh(g, mat)), true), XL, 0, 0));
  };
  for (const z of [ZW + 0.004, -(ZW + 0.004)]) {
    band(DADO, STRIP[0], z > 0 ? PL + S1.h : 0, claddingMat, z);
    band(STRIP[0], STRIP[1], 0, stripMat, z);
    band(STRIP[1], SHEET(ZW) - 0.03, 0, claddingMat, z);
  }
  // right gable: sheets up to the roof line, cut round the shutter
  const gableSheets = (() => {
    const top = (z) => SHEET(z) - 0.03;
    const g = shapeGeo([
      [-ZW, DADO], [S2.z0, DADO], [S2.z0, PL + S2.h], [S2.z1, PL + S2.h], [S2.z1, DADO], [ZW, DADO],
      [ZW, top(ZW)], [0, top(0)], [-ZW, top(ZW)],
    ]);
    g.rotateY(-Math.PI / 2); // shape u → world z
    g.translate(XW + 0.004, 0, 0);
    setUV(g, (x, y, z) => [z, y]);
    return pivotAt(put(shadowy(new THREE.Mesh(g, claddingMat)), true), 0, DADO, 0);
  })();
  const louvre = (() => {
    const g = boxGeo(0.06, 0.9, 2.4, 0, 0.45, 0);
    setUV(g, (x, y, z) => [z / 0.6, y / 0.6]);
    const m = put(shadowy(new THREE.Mesh(g, louvreMat)), true);
    m.position.set(XW + 0.03, 6.45, 0);
    return m;
  })();

  // roof: profiled sheets, translucent skylight sheets, ridge cap, trims, gutters, downpipes
  const roofSheets = [-1, 1].map((s) => {
    const y = (z) => SHEET(z) + 0.01;
    const g = quadGeo(
      [[XL, y(0), 0], [XR, y(0), 0], [XR, y(EAVE_Z), s * EAVE_Z], [XL, y(EAVE_Z), s * EAVE_Z]],
      V3(0, 1, 0),
      (x, yy, z) => [x, z]
    );
    return pivotAt(put(shadowy(new THREE.Mesh(g, roofMat)), true), XL, 0, 0);
  });
  const skylights = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const xc = (GX[i] + GX[i + 1]) / 2;
      const y = (z) => SHEET(z) + 0.025;
      const g = quadGeo(
        [[xc - 0.5, y(1.3), s * 1.3], [xc + 0.5, y(1.3), s * 1.3], [xc + 0.5, y(4.9), s * 4.9], [xc - 0.5, y(4.9), s * 4.9]],
        V3(0, 1, 0),
        (x, yy, z) => [x, z]
      );
      const m = pivotAt(put(new THREE.Mesh(g, skylightMat), true), xc, 0, 0);
      m.receiveShadow = true;
      skylights.push(m);
    }
  }
  const ridgeCap = put(shadowy(new THREE.Mesh(boxGeo(XR - XL, 0.06, 0.62, (XR - XL) / 2, 0.03, 0), trimMat)), true);
  ridgeCap.position.set(XL, SHEET(0) + 0.005, 0);
  const barges = [-1, 1].map((s) => {
    const e = EAVE_Z + 0.05;
    const g = zyPrism([[0, SHEET(0) + 0.1], [s * e, SHEET(e) + 0.1], [s * e, SHEET(e) - 0.14], [0, SHEET(0) - 0.14]], XR - 0.03, 0.06);
    return pivotAt(put(shadowy(new THREE.Mesh(g, trimMat)), true), XR - 0.03, SHEET(0), 0);
  });
  const gutters = [-1, 1].map((s) => {
    const L = XR - XL;
    const m = put(shadowy(new THREE.Mesh(boxGeo(L, 0.18, 0.2, L / 2, 0, 0), trimMat)), true);
    m.position.set(XL, SHEET(EAVE_Z) - 0.1, s * (EAVE_Z + 0.08));
    return m;
  });
  const pipeH = SHEET(EAVE_Z) - 0.3;
  const pipeGeo = merged([
    new THREE.CylinderGeometry(0.055, 0.055, pipeH, 8).translate(0, pipeH / 2, 0),
    rodGeo(V3(0, pipeH - 0.03, 0), V3(0, pipeH + 0.1, 0.32), 0.1),
  ]);
  const downpipes = [-11.95, -6.3, -0.35, 6.3, 11.95].map((x) => {
    const m = put(shadowy(new THREE.Mesh(pipeGeo, trimMat)));
    m.position.set(x, 0.04, ZW + 0.1);
    return m;
  });
  // turbo ventilators along the ridge
  const ventGeo = (() => {
    const flashing = new THREE.ConeGeometry(0.5, 0.22, 4).rotateY(Math.PI / 4).translate(0, 0.07, 0);
    const neck = new THREE.CylinderGeometry(0.19, 0.22, 0.34, 16).translate(0, 0.3, 0);
    let head = new THREE.LatheGeometry(
      [[0.1, 0], [0.27, 0.05], [0.34, 0.17], [0.33, 0.3], [0.25, 0.42], [0.1, 0.49], [0.001, 0.5]].map(([r, y]) => new THREE.Vector2(r, y)),
      18
    ).translate(0, 0.46, 0);
    head = head.toNonIndexed();
    head.deleteAttribute('normal');
    head.computeVertexNormals(); // faceted, so the vanes catch the light
    return merged([flashing, neck, head]);
  })();
  const vents = [-10, -6, -2, 2, 6, 10].map((x) => {
    const m = put(shadowy(new THREE.Mesh(ventGeo, ventMat)), true);
    m.position.set(x, SHEET(0) + 0.02, 0);
    return m;
  });

  // rolling shutters: the curtain rolls down out of its hood
  const curtainGeo = (w, h) => {
    const g = new THREE.PlaneGeometry(w, h);
    setUV(g, (x, y) => [x / 0.6, y / 0.6]);
    g.translate(0, -h / 2, 0); // origin at the top
    return g;
  };
  const curtains = [];
  const shutterFixings = [];
  {
    const w = S1.x1 - S1.x0;
    const xc = (S1.x0 + S1.x1) / 2;
    const c = put(shadowy(new THREE.Mesh(curtainGeo(w, S1.h), shutterMat)), true);
    c.position.set(xc, PL + S1.h, ZW - 0.09);
    curtains.push(c);
    const hood = put(shadowy(new THREE.Mesh(boxGeo(w + 0.4, 0.5, 0.45, 0, 0.25, 0.225), hoodMat)), true);
    hood.position.set(xc, PL + S1.h, ZW);
    shutterFixings.push(hood);
    for (const [x, dx] of [[S1.x0, -0.05], [S1.x1, 0.05]]) {
      const r = put(shadowy(new THREE.Mesh(boxGeo(0.1, S1.h, 0.12, 0, S1.h / 2, 0.06), hoodMat)));
      r.position.set(x + dx, PL, ZW);
      shutterFixings.push(r);
    }
  }
  {
    const w = S2.z1 - S2.z0;
    const c = put(shadowy(new THREE.Mesh(curtainGeo(w, S2.h), shutterMat)), true);
    c.rotation.y = Math.PI / 2;
    c.position.set(XW - 0.09, PL + S2.h, 0);
    curtains.push(c);
    const hood = put(shadowy(new THREE.Mesh(boxGeo(0.45, 0.5, w + 0.4, 0.225, 0.25, 0), hoodMat)), true);
    hood.position.set(XW, PL + S2.h, 0);
    shutterFixings.push(hood);
    for (const [z, dz] of [[S2.z0, -0.05], [S2.z1, 0.05]]) {
      const r = put(shadowy(new THREE.Mesh(boxGeo(0.12, S2.h, 0.1, 0.06, S2.h / 2, 0), hoodMat)));
      r.position.set(XW, PL, z + dz);
      shutterFixings.push(r);
    }
  }
  // ramps up to the shutters
  const rampMat = std(C.concrete, { roughness: 0.95 });
  const ramps = [];
  {
    const g = zyPrism([[ZW, 0], [ZW + 2.1, 0], [ZW, PL]], (S1.x0 + S1.x1) / 2, S1.x1 - S1.x0 + 0.8);
    ramps.push(put(shadowy(new THREE.Mesh(g, rampMat)), true));
    const g2 = zyPrism([[0, 0], [2.05, 0], [0, PL]], 0, S2.z1 - S2.z0 + 0.4);
    g2.rotateY(Math.PI / 2);
    g2.translate(XW, 0, 0);
    ramps.push(put(shadowy(new THREE.Mesh(g2, rampMat)), true));
  }

  // office walls: brick infill between the columns, two floors
  const officeWalls = [[], []];
  const OWIN = (c, w = 1.8) => ({ kind: 'win', c, w, sill: 0.9, h: 1.5 });
  const OFFICE_WALLS = [
    { axis: 'x', line: OZ[2], out: 1, grid: OX, open: [[{ kind: 'door2', c: DOOR_X, w: 1.8, sill: 0, h: 2.4 }, OWIN(-17, 2)], [OWIN(-15.6, 4.4)]] },
    { axis: 'x', line: OZ[0], out: -1, grid: OX, open: [[OWIN(-17), OWIN(-14.2)], [OWIN(-17), OWIN(-14.2)]] },
    { axis: 'z', line: OX[0], out: -1, grid: OZ, open: [[OWIN(-2.9), OWIN(2.9)], [OWIN(-2.9), OWIN(2.9)]] },
    { axis: 'z', line: OX[1], out: 1, grid: OZ, open: [[], []] },
  ];
  for (const f of OFFICE_WALLS) {
    for (let bay = 0; bay < f.grid.length - 1; bay++) {
      for (let fl = 0; fl < 2; fl++) {
        const a0 = f.grid[bay] + HALF;
        const a1 = f.grid[bay + 1] - HALF;
        const y0 = OL[fl];
        const H = OL[fl + 1] - ST - BD - y0;
        const ops = f.open[fl].filter((o) => o.c > a0 && o.c < a1);
        const geo = wallPanelGeometry(a1 - a0, H, ops.map((o) => ({ u: o.c - a0, w: o.w, sill: o.sill, h: o.h })));
        const m = put(shadowy(new THREE.Mesh(geo, officeWallMat)), true);
        if (f.axis === 'x') m.position.set(a0, y0, f.line);
        else {
          m.rotation.y = -Math.PI / 2;
          m.position.set(f.line, y0, a0);
        }
        officeWalls[fl].push(m);
        for (const o of ops) makeOpening(o, f.axis, f.line, f.out, o.c, y0 + o.sill + o.h / 2, o.kind === 'win');
      }
    }
  }
  // office parapet, entrance canopy and steps, water tank
  const parapets = [];
  {
    const path = [[OSL.x0, OSL.z0], [OSL.x1, OSL.z0], [OSL.x1, OSL.z1], [OSL.x0, OSL.z1], [OSL.x0, OSL.z0]];
    const cx = (OSL.x0 + OSL.x1) / 2;
    const cz = (OSL.z0 + OSL.z1) / 2;
    const t = 0.15;
    const h = 1.0;
    for (let i = 0; i < 4; i++) {
      const [ax, az] = path[i];
      const [bx, bz] = path[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const ang = Math.atan2(bz - az, bx - ax);
      const nx = -Math.sin(ang);
      const nz = Math.cos(ang);
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      const sign = nx * (cx - mx) + nz * (cz - mz) > 0 ? 1 : -1; // inward, so the outer face is flush with the slab
      const m = put(shadowy(new THREE.Mesh(boxGeo(len + t, h, t, 0, h / 2, 0), parapetMat)), true);
      m.position.set(mx + sign * nx * (t / 2), OL[2], mz + sign * nz * (t / 2));
      m.rotation.y = -ang;
      parapets.push(m);
    }
  }
  const canopy = put(shadowy(new THREE.Mesh(boxGeo(2.8, 0.12, 1.5, 0, 0, 0.75), chajjaMat)), true);
  canopy.position.set(DOOR_X, PL + 2.72, OFF.z1);
  const stepMat = std(C.stepStone);
  const steps = [];
  for (let i = 0; i < 3; i++) {
    const d = 0.32 * (3 - i);
    const m = put(shadowy(new THREE.Mesh(boxGeo(2.6, 0.15, d, 0, 0.075, d / 2), stepMat)), true);
    m.position.set(DOOR_X, i * 0.15, OFF.z1);
    steps.push(m);
  }
  const tank = new THREE.Group();
  {
    const tMat = std(C.tank, { roughness: 0.55 });
    tank.add(shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.2, 28).translate(0, 0.6, 0), tMat)));
    tank.add(shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 18).translate(0, 1.25, 0), tMat)));
    tank.position.set(-17.2, OL[2], -3.4);
    building.add(tank);
  }

  /* ================= SITE ================= */
  const site = new THREE.Group();
  scene.add(site);
  const compoundMat = std(C.brick, { roughness: 0.95 });
  const cabinMat = std(C.brick, { roughness: 0.95 });
  const pillarMat = std(C.frameWhite);
  const compound = [];
  const cwH = 2;
  const cwSeg = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az);
    const m = put(shadowy(new THREE.Mesh(boxGeo(len, cwH, 0.23, 0, cwH / 2, 0), compoundMat)), true, site);
    m.position.set((ax + bx) / 2, 0, (az + bz) / 2);
    m.rotation.y = -Math.atan2(bz - az, bx - ax);
    compound.push(m);
  };
  cwSeg(PLOT.x0, PLOT.z1, GATE.x0 - 0.3, PLOT.z1);
  cwSeg(GATE.x1 + 0.3, PLOT.z1, PLOT.x1, PLOT.z1);
  cwSeg(PLOT.x1, PLOT.z1, PLOT.x1, PLOT.z0);
  cwSeg(PLOT.x1, PLOT.z0, PLOT.x0, PLOT.z0);
  cwSeg(PLOT.x0, PLOT.z0, PLOT.x0, PLOT.z1);
  const pillars = [GATE.x0 - 0.3, GATE.x1 + 0.3].map((x) => {
    const m = put(shadowy(new THREE.Mesh(boxGeo(0.55, 2.5, 0.55, 0, 1.25, 0), pillarMat)), true, site);
    m.position.set(x, 0, PLOT.z1);
    return m;
  });
  // sliding gate, slid open behind the wall
  const gate = (() => {
    const L = 6.2;
    const parts = [boxGeo(L, 0.07, 0.06, L / 2, 1.85, 0), boxGeo(L, 0.07, 0.06, L / 2, 0.15, 0)];
    parts.push(boxGeo(0.07, 1.8, 0.06, 0.035, 1, 0), boxGeo(0.07, 1.8, 0.06, L - 0.035, 1, 0));
    for (let b = 1; b < 40; b++) parts.push(boxGeo(0.03, 1.7, 0.03, (b * L) / 40, 1, 0));
    const m = put(shadowy(new THREE.Mesh(merged(parts), frameMat)), false, site);
    m.position.set(GATE.x0 - 0.45 - L, 0, PLOT.z1 - 0.3);
    return m;
  })();
  // security cabin by the gate
  const cabin = new THREE.Group();
  {
    const body = shadowy(new THREE.Mesh(boxGeo(2.4, 2.6, 2.4, 0, 1.3, 0), cabinMat));
    const roof = shadowy(new THREE.Mesh(boxGeo(3, 0.14, 3, 0, 2.67, 0), chajjaMat));
    const w1 = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), glassMat);
    w1.position.set(0, 1.55, 1.205);
    const w2 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), glassMat);
    w2.rotation.y = -Math.PI / 2;
    w2.position.set(-1.205, 1.55, 0);
    cabin.add(body, roof, w1, w2);
    cabin.position.set(8.8, 0, 15.6);
    site.add(cabin);
    ghostSources.push(body, roof);
  }
  // transformer yard: plinth, transformer, fence
  const tyard = new THREE.Group();
  {
    const unit = new THREE.Group();
    const tMat = std(C.transformer, { roughness: 0.55, metalness: 0.25 });
    const plinth = shadowy(new THREE.Mesh(boxGeo(2.6, 0.3, 2.2, 0, 0.15, 0), rampMat));
    const body = shadowy(new THREE.Mesh(boxGeo(1.5, 1.5, 1, 0, 1.05, 0), tMat));
    const parts = [];
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) parts.push(boxGeo(0.05, 1.1, 0.32, -0.6 + i * 0.2, 1, s * 0.66));
    parts.push(new THREE.CylinderGeometry(0.17, 0.17, 1, 14).rotateZ(Math.PI / 2).translate(0, 2.05, -0.3));
    for (const x of [-0.45, 0, 0.45]) parts.push(new THREE.CylinderGeometry(0.05, 0.07, 0.45, 10).translate(x, 2.02, 0.2));
    unit.add(plinth, body, shadowy(new THREE.Mesh(merged(parts), tMat)));
    unit.position.set(16.4, 0, -7.2);
    tyard.add(unit);
    ghostSources.push(plinth, body);
    const [fx0, fx1, fz0, fz1] = [14.4, 18.4, -9.3, -5.1];
    const fparts = [];
    for (let i = 0; i <= 3; i++) {
      const x = lerp(fx0, fx1, i / 3);
      const z = lerp(fz0, fz1, i / 3);
      fparts.push(boxGeo(0.06, 2.1, 0.06, x, 1.05, fz0), boxGeo(0.06, 2.1, 0.06, x, 1.05, fz1));
      if (i > 0 && i < 3) fparts.push(boxGeo(0.06, 2.1, 0.06, fx0, 1.05, z), boxGeo(0.06, 2.1, 0.06, fx1, 1.05, z));
    }
    for (const y of [0.12, 2.06]) {
      fparts.push(boxGeo(fx1 - fx0, 0.05, 0.05, (fx0 + fx1) / 2, y, fz0), boxGeo(fx1 - fx0, 0.05, 0.05, (fx0 + fx1) / 2, y, fz1));
      fparts.push(boxGeo(0.05, 0.05, fz1 - fz0, fx0, y, (fz0 + fz1) / 2), boxGeo(0.05, 0.05, fz1 - fz0, fx1, y, (fz0 + fz1) / 2));
    }
    tyard.add(shadowy(new THREE.Mesh(merged(fparts), poleMat)));
    const meshMat = new THREE.MeshStandardMaterial({ color: C.fence, transparent: true, opacity: 0.28, roughness: 0.8, side: THREE.DoubleSide, depthWrite: false });
    const panel = (w, cx, cz, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.95).translate(0, 1.1, 0), meshMat);
      m.position.set(cx, 0, cz);
      m.rotation.y = ry;
      tyard.add(m);
    };
    panel(fx1 - fx0, (fx0 + fx1) / 2, fz0, 0);
    panel(fx1 - fx0, (fx0 + fx1) / 2, fz1, 0);
    panel(fz1 - fz0, fx0, (fz0 + fz1) / 2, Math.PI / 2);
    panel(fz1 - fz0, fx1, (fz0 + fz1) / 2, Math.PI / 2);
    site.add(tyard);
  }
  // street lights along the yard
  const lampGeo = merged([
    new THREE.CylinderGeometry(0.06, 0.09, 7, 8).translate(0, 3.5, 0),
    boxGeo(1.3, 0.07, 0.07, 0.62, 6.92, 0),
    boxGeo(0.55, 0.12, 0.26, 1.15, 6.85, 0),
  ]);
  const lamps = [[-7, 9.6, 0], [11.2, 9.6, Math.PI], [15.6, 2.6, Math.PI]].map(([x, z, ry]) => {
    const m = put(shadowy(new THREE.Mesh(lampGeo, poleMat)), false, site);
    m.position.set(x, 0, z);
    m.rotation.y = ry;
    return m;
  });

  // ground: soil with holes for the pits
  const soilTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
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
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 200, 0, TAU, false);
    // shape space (x, y) maps to world (x, −y) after rotateX(−90°)
    for (const [x0, z0, x1, z1] of PITS) shape.holes.push(rectPath(x0, -z1, x1, -z0));
    const g = new THREE.ShapeGeometry(shape, 64);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, groundMat);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  })();
  const pitMat = std(C.soil, { roughness: 1, side: THREE.BackSide, transparent: true, opacity: 0 });
  const pits = PITS.map(([x0, z0, x1, z1]) => {
    const m = new THREE.Mesh(boxGeo(x1 - x0, 1, z1 - z0, 0, -0.5, 0), pitMat);
    m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    m.receiveShadow = true;
    m.scale.y = TINY;
    scene.add(m);
    return m;
  });
  const heapMat = std(C.heap, { roughness: 1, flatShading: true });
  const heapGeo = new THREE.ConeGeometry(0.8, 0.6, 9).translate(0, 0.3, 0);
  const heaps = PITS.map(([x0, z0, x1, z1], i) => {
    // dug earth is heaped beside each pit, along its column line (inwards at the right-hand end)
    const dir = (x0 + x1) / 2 > 11 ? -1 : 1;
    const m = shadowy(new THREE.Mesh(heapGeo, heapMat));
    m.position.set((x0 + x1) / 2 + dir * ((x1 - x0) / 2 + 0.85), 0, (z0 + z1) / 2);
    m.rotation.y = i * 1.7;
    scene.add(m);
    return m;
  });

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
    [PLOT.x0 + 0.12, PLOT.z0 + 0.12, -19.6, PLOT.z1 - 0.12],
    [-19.6, 7.4, -15.9, PLOT.z1 - 0.12],
    [10.7, 12.6, PLOT.x1 - 0.12, PLOT.z1 - 0.12],
    [-19.6, PLOT.z0 + 0.12, 14.1, -8.3],
  ].map(([x0, z0, x1, z1]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), lawnMat);
    m.position.set((x0 + x1) / 2, 0.02, (z0 + z1) / 2);
    m.receiveShadow = true;
    site.add(m);
    return m;
  });
  const roadMat = std(C.asphalt, { roughness: 1 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(260, 7).rotateX(-Math.PI / 2), roadMat);
  road.position.set(0, 0.01, PLOT.z1 + 0.6 + 3.5);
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
  const palm = (x, z, s = 1, turn = 0) => {
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0.12, 2.6, 0.06), V3(0.5, 5.6, 0.18), V3(1.05, 8.3, 0.35)]);
    g.add(shadowy(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.17, 8, false), trunkMat)));
    const crown = new THREE.Group();
    crown.position.copy(curve.getPoint(1));
    for (let i = 0; i < 12; i++) {
      const f = shadowy(new THREE.Mesh(frondGeometry, leafMat));
      f.rotation.y = (i / 12) * TAU + (i % 3) * 0.17;
      f.rotation.z = 0.25 - (i % 4) * 0.08;
      crown.add(f);
    }
    g.add(crown);
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    g.scale.setScalar(s);
    site.add(g);
    return g;
  };
  const roundTree = (x, z, s = 1) => {
    const g = new THREE.Group();
    g.add(shadowy(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 2.6, 7).translate(0, 1.3, 0), trunkMat)));
    for (const [bx, by, bz, r] of [[0, 3.4, 0, 1.55], [0.9, 3, 0.4, 1.15], [-0.8, 3.1, -0.3, 1.2], [0.2, 4.2, -0.4, 1.1]]) {
      const b = shadowy(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafDarkMat));
      b.position.set(bx, by, bz);
      g.add(b);
    }
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    site.add(g);
    return g;
  };
  const trees = [
    palm(-20.9, 15.4, 1, 0.4),
    palm(-20.8, 8.8, 0.92, 2.2),
    roundTree(-20.3, -7.6, 1.15),
    roundTree(-8.5, -9, 1.05),
    roundTree(4.5, -9, 1.1),
    roundTree(17.6, 12.9, 0.85),
    roundTree(17.6, -2.6, 0.95),
  ];
  trees.forEach((tr) => (tr.userData.s = tr.scale.x));
  const shrubs = [];
  for (const [x, z] of [[-19.2, 7.0], [-18.4, 7.05], [-17.6, 7.0], [-16.8, 7.05], [11.3, 13.1], [12.1, 13.15], [12.9, 13.1]]) {
    const m = shadowy(new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), leafMat));
    m.position.set(x, 0.3, z);
    site.add(m);
    shrubs.push(m);
  }

  // a truck that backs up to the front shutter once the factory is finished
  const truck = new THREE.Group();
  {
    const cabMat = std(C.truckCab, { roughness: 0.5, metalness: 0.1 });
    const bodyMat = std(C.truckBody, { roughness: 0.6, metalness: 0.2 });
    const tyreMat = std(C.tyre, { roughness: 0.9 });
    const part = (g, mat) => truck.add(shadowy(new THREE.Mesh(g, mat)));
    part(boxGeo(0.95, 0.24, 6.9, 0, 0.78, 3.55), frameMat); // chassis
    part(boxGeo(2.35, 2.45, 5.1, 0, 2.3, 2.55), bodyMat); // body
    part(boxGeo(2.15, 2.1, 1.75, 0, 1.85, 6.125), cabMat); // cab
    part(boxGeo(2.2, 0.28, 0.14, 0, 0.6, 7.05), frameMat); // bumper
    const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.85), glassMat);
    ws.position.set(0, 2.32, 7.006);
    truck.add(ws);
    for (const s of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.6), glassMat);
      sw.rotation.y = (s * Math.PI) / 2;
      sw.position.set(s * 1.076, 2.35, 6.45);
      truck.add(sw);
    }
    const wheel = new THREE.CylinderGeometry(0.47, 0.47, 0.34, 18).rotateZ(Math.PI / 2);
    for (const z of [1.55, 6.15]) {
      for (const s of [-1, 1]) {
        const w = shadowy(new THREE.Mesh(wheel, tyreMat));
        w.position.set(s * 0.98, 0.47, z);
        truck.add(w);
      }
    }
    truck.position.set((S1.x0 + S1.x1) / 2, 0, TRUCK_Z);
    site.add(truck);
  }

  // Visakhapatnam backdrop: hills behind, a strip of sea in front of them
  const backdrop = new THREE.Group();
  scene.add(backdrop);
  const viewAz = keys[6].az * DEG;
  const hillMats = [];
  const hillLayer = (dist, hex, seed, amp, base) => {
    const s = new THREE.Shape();
    const W2 = 600;
    s.moveTo(-W2, -2);
    for (let i = 0; i <= 140; i++) {
      const x = -W2 + (i / 140) * W2 * 2;
      const u = x / 80;
      const y =
        base +
        amp * (0.55 * Math.max(0, Math.sin(u * 0.9 + seed)) + 0.3 * Math.sin(u * 2.3 + seed * 2) + 0.15 * Math.sin(u * 5.1 + seed * 3)) -
        Math.max(0, x / 45) * 1.8; // hills fall away to the right, towards the sea
      s.lineTo(x, Math.max(1.6, y));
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
  hillLayer(470, C.hillsFar, 1.3, 22, 16);
  hillLayer(400, C.hillsNear, 4.1, 14, 9);
  const seaMat = new THREE.MeshBasicMaterial({ color: C.sea, transparent: true, opacity: 0, fog: false, toneMapped: false });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1000, 210).rotateX(-Math.PI / 2), seaMat);
  sea.position.set(-Math.sin(viewAz) * 300, 0.06, -Math.cos(viewAz) * 300);
  sea.rotation.y = viewAz;
  sea.renderOrder = -1;
  backdrop.add(sea);

  /* ================= PLAN 2: the line drawing (hidden lines removed) ================= */
  // sheet joints every metre on the roof and the walls
  for (let x = Math.ceil(XL); x <= XR - 0.3; x += 1) {
    for (const s of [-1, 1]) ghostExtra.add(x, SHEET(0) + 0.02, 0, x, SHEET(EAVE_Z) + 0.02, s * EAVE_Z);
  }
  for (let x = Math.ceil(XL); x < XW - 0.2; x += 1) {
    for (const s of [-1, 1]) {
      const y0 = s > 0 && x > S1.x0 && x < S1.x1 ? PL + S1.h : DADO;
      ghostExtra.add(x, y0, s * (ZW + 0.01), x, SHEET(ZW) - 0.03, s * (ZW + 0.01));
    }
  }
  for (let z = -6; z <= 6; z += 1) {
    const y0 = z > S2.z0 && z < S2.z1 ? PL + S2.h + 0.5 : DADO;
    ghostExtra.add(XW + 0.01, y0, z, XW + 0.01, SHEET(z) - 0.03, z);
  }
  scene.updateMatrixWorld(true);
  const ghostPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const ghost = new THREE.Group();
  scene.add(ghost);
  {
    const segsArr = [...ghostExtra.a];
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
      new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 3, clippingPlanes: [ghostPlane] })
    );
    occluder.renderOrder = 10;
    ghost.add(occluder);
    ghost.userData.lines = lines;
  }

  /* ================= PLAN 3: site layout (lime lines, pegs, string) ================= */
  const LY = 0.014;
  const limeAxes = new Segs();
  for (const x of GX) limeAxes.flat(x, -8, x, 8, LY);
  for (const x of OX) limeAxes.flat(x, -7.6, x, 7.6, LY);
  for (const z of [-ZC, ZC]) limeAxes.flat(-20.6, z, 14.4, z, LY);
  limeAxes.flat(-20.6, 0, -11, 0, LY);
  for (const s of [-1, 1]) {
    limeAxes.flat(10.4, s * WIND, 14.4, s * WIND, LY);
    limeAxes.flat(-13.6, s * WIND, -10.4, s * WIND, LY);
  }
  const limeOutline = new Segs().rect(XL, -ZW, XW, ZW, LY).rect(OFF.x0, OFF.z0, OFF.x1, OFF.z1, LY);
  const limePits = new Segs();
  for (const [x0, z0, x1, z1] of PITS) limePits.rect(x0, z0, x1, z1, LY);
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
  const pegGeo = boxGeo(0.08, 0.6, 0.08, 0, 0.3, 0);
  const tipGeo = boxGeo(0.085, 0.1, 0.085, 0, 0.55, 0);
  const stringPairs = [];
  for (const x of GX) stringPairs.push([[x, -8], [x, 8]]);
  for (const x of OX) stringPairs.push([[x, -7.6], [x, 7.6]]);
  for (const z of [-ZC, ZC]) stringPairs.push([[-20.6, z], [14.4, z]]);
  stringPairs.push([[-20.6, 0], [-11, 0]]);
  const stringSegs = new Segs();
  for (const [[ax, az], [bx, bz]] of stringPairs) {
    stringSegs.add(ax, 0.46, az, bx, 0.46, bz);
    for (const [x, z] of [[ax, az], [bx, bz]]) {
      const g = new THREE.Group();
      g.add(shadowy(new THREE.Mesh(pegGeo, pegMat)), shadowy(new THREE.Mesh(tipGeo, pegTipMat)));
      g.position.set(x, 0, z);
      scene.add(g);
      pegs.push(g);
    }
  }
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

  // Plan 7: walls go up in brick, sheets and roof go on, then everything is painted and fitted out
  dadoWalls.forEach((m, i) => anim(5.02 + i * 0.012, 5.14 + i * 0.012, (v) => setScaleY(m, v), easeInOut));
  officeWalls.forEach((walls, fl) =>
    walls.forEach((m, i) => {
      const a = 5.03 + fl * 0.06 + (i % 4) * 0.008;
      anim(a, a + 0.1, (v) => setScaleY(m, v), easeInOut);
    })
  );
  parapets.forEach((m) => anim(5.18, 5.26, (v) => setScaleY(m, v), easeInOut));
  cladding.forEach((m, i) => anim(5.12 + (i % 3) * 0.04, 5.24 + (i % 3) * 0.04, (v) => setScaleX(m, v), easeInOut));
  anim(5.16, 5.28, (v) => setScaleY(gableSheets, v), easeInOut);
  anim(5.3, 5.36, (v) => setScale(louvre, v), easeOutBack);
  roofSheets.forEach((m) => anim(5.24, 5.38, (v) => setScaleX(m, v), linear));
  skylights.forEach((m) => {
    const a = 5.24 + 0.14 * ((m.position.x - XL) / (XR - XL));
    anim(a - 0.01, a + 0.02, (v) => setScaleX(m, v));
  });
  anim(5.36, 5.4, (v) => setScaleX(ridgeCap, v));
  barges.forEach((m) => anim(5.36, 5.4, (v) => setScale(m, v)));
  gutters.forEach((m) => anim(5.38, 5.44, (v) => setScaleX(m, v), easeInOut));
  downpipes.forEach((m, i) => anim(5.42 + i * 0.008, 5.48 + i * 0.008, (v) => setScaleY(m, v)));
  vents.forEach((m, i) => anim(5.42 + i * 0.012, 5.5 + i * 0.012, (v) => setScale(m, v), easeOutBack));
  shutterFixings.forEach((m) => anim(5.42, 5.46, (v) => setScaleY(m, v)));
  curtains.forEach((m) => anim(5.46, 5.54, (v) => setScaleY(m, v), easeInOut));
  openingGroups.forEach((g, i) => {
    const kids = g.children.filter((c) => !chajjas.includes(c));
    const s = 5.46 + (i % 30) * 0.003;
    anim(s, s + 0.1, (v) => kids.forEach((c) => setScale(c, v)), easeOut);
  });
  chajjas.forEach((m, i) => anim(5.5 + i * 0.002, 5.58 + i * 0.002, (v) => setScaleZ(m, v)));
  anim(5.52, 5.58, (v) => setScaleZ(canopy, v));
  steps.forEach((m, i) => anim(5.5 + i * 0.02, 5.56 + i * 0.02, (v) => setScaleY(m, v)));
  ramps.forEach((m) => anim(5.5, 5.58, (v) => setScaleY(m, v)));
  anim(5.6, 5.68, (v) => setScale(tank, v), easeOutBack);
  compound.forEach((m) => anim(5.6, 5.74, (v) => setScaleY(m, v), easeInOut));
  pillars.forEach((m) => anim(5.66, 5.76, (v) => setScaleY(m, v), easeInOut));
  anim(5.72, 5.8, (v) => setScaleY(gate, v));
  anim(5.62, 5.72, (v) => setScaleY(cabin, v), easeInOut);
  anim(5.66, 5.78, (v) => setScaleY(tyard, v), easeInOut);
  lamps.forEach((m, i) => anim(5.68 + i * 0.02, 5.78 + i * 0.02, (v) => setScaleY(m, v)));
  shrubs.forEach((m, i) => anim(5.74 + i * 0.01, 5.84 + i * 0.01, (v) => setScale(m, v), easeOutBack));
  trees.forEach((tr, i) => anim(5.72 + i * 0.03, 5.9 + i * 0.03, (v) => setScale(tr, v * tr.userData.s), easeOutBack));
  lawns.forEach((m) => anim(5.62, 5.78, (v) => setScaleX(m, v), easeInOut));

  const paintPhase = (t) => easeInOut(seg(t, 5.4, 5.6));
  const brick = color(C.brick);
  const finishColors = [
    [dadoMat, color(C.dado)],
    [officeWallMat, color(C.officeWall)],
    [parapetMat, color(C.accent)],
    [compoundMat, color(C.officeWall)],
    [cabinMat, color(C.officeWall)],
  ];

  const soilC = color(C.soil);
  const pitC = color(C.pit);
  const groundFinalC = color(C.groundFinal);
  const pavingC = color(C.paving);
  const asphaltC = color(C.asphalt);

  /* camera */
  const camState = { az: 0, el: 0, fov: 30, tx: 0, ty: 0, tz: 0, w: 10, h: 10 };
  let aspect = 1;
  const lens = { x: 0, y: 0 }; // shifts the picture so the target sits at this point of the canvas
  function updateCamera(t) {
    const i = Math.min(keys.length - 2, Math.max(0, Math.floor(t)));
    const u = easeInOut(seg(t, i + 0.02, i + 0.98));
    const A = keys[i];
    const B = keys[i + 1];
    for (const key of Object.keys(camState)) camState[key] = lerp(A[key], B[key], u);
    if (t >= keys.length - 1) Object.assign(camState, keys[keys.length - 1]);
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
    camera.far = d + 700;
    camera.updateProjectionMatrix();
    if (lens.x || lens.y) {
      // lens shift: the picture moves right / up by lens.x / lens.y of the half width / height
      camera.projectionMatrix.elements[8] -= lens.x;
      camera.projectionMatrix.elements[9] -= lens.y;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    scene.fog.near = d + 20;
    scene.fog.far = d + 170;
  }

  function update() {
    const { t, intro } = state;
    updateCamera(t);

    // Plan 1: the layout plan (intro), fading out in Plan 3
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
    ghostPlane.constant = lerp(-0.2, 9.6, reveal);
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
    pegs.forEach((p, i) => setScaleY(p, easeOutBack(seg(t, 1.62 + i * 0.006, 1.74 + i * 0.006)) * pegOut));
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

    // starter bars left sticking out of the office roof until the parapet goes up
    const roofStubs = easeOut(seg(t, 4.2, 4.3)) * (1 - seg(t, 5.16, 5.22));
    stubsFF.forEach((m) => setScaleY(m, roofStubs));

    // props: up before the pour, out after the next slab
    for (const im of propsAll) {
      const [a, b, c, d] = im.userData.win;
      setScaleY(im, easeOut(seg(t, a, b)) * (1 - seg(t, c, d)));
    }

    // concrete: fresh (dark) → cured (light) → painted in Plan 7
    const paint = paintPhase(t);
    for (const p of pours) {
      const cure = seg(t, p.end, p.end + 0.22);
      p.mat.color.lerpColors(fresh, p.cured, cure).lerp(p.paint, paint);
    }
    for (const [mat, target] of finishColors) mat.color.copy(brick).lerp(target, paint);

    // site finishes
    const fin = easeInOut(seg(t, 5.56, 5.76));
    plotFloor.visible = t > 5.5;
    plotMat.color.lerpColors(soilC, pavingC, fin);
    road.visible = t > 5.5;
    roadMat.color.lerpColors(soilC, asphaltC, fin);
    groundMat.color.lerpColors(soilC, groundFinalC, fin);

    // the truck backs in through the gate
    const drive = easeOut(seg(t, 5.76, 5.98));
    truck.visible = drive > 0.001;
    truck.position.z = TRUCK_Z + 22 * (1 - drive);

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
    // the page fades the canvas edges unevenly; it says where the clear middle is
    const css = getComputedStyle(canvas);
    lens.x = parseFloat(css.getPropertyValue('--scene-centre-x')) || 0;
    lens.y = parseFloat(css.getPropertyValue('--scene-centre-y')) || 0;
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
