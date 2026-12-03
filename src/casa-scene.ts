import {
  AmbientLight, Box3, Box3Helper, BoxGeometry, Color, DirectionalLight, Group, HemisphereLight,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, OrthographicCamera, PointLight, Raycaster,
  Scene, Vector2, Vector3, WebGLRenderer,
} from "three";
import { CASA_OBJECTS, type CasaObjectId } from "./casa-objects";
import { createPcScreen, type PcScreenData } from "./pc-screen";
import type { Mood } from "./vida";
import type { HeroLook } from "./avatar";
import { createHero, type HeroState } from "./hero";

// Cena da casa: um cômodo de blocos, um personagem de caixas e móveis clicáveis.
// Tudo aqui é visual. Nenhum estado de progresso do jogo passa por este arquivo.

const W = 12; // tiles em x
const D = 10; // tiles em z
const WALL_H = 4;
const SPEED = 4; // tiles por segundo
const USE_TIME = 1.2; // segundos com os braços à frente ao chegar num móvel
const IDLE_STEP = 1 / 15; // parado, o personagem anima a ~15 fps

type Tile = { x: number; z: number };
type Footprint = { x: number; z: number; w: number; d: number };

type ObjectLayout = { footprint: Footprint; stand: Tile; build: (box: BoxFn) => void };
type BoxFn = (w: number, h: number, d: number, x: number, y: number, z: number, color: number, emissive?: number) => Mesh;

export type CasaSceneOptions = {
  reducedMotion: boolean;
  look: HeroLook;
  onArrive: (id: CasaObjectId) => void;
  onHover: (id: CasaObjectId | null) => void;
  onContextLost: () => void;
  // Dados da tela do monitor; sem eles, a tela fica só com a cor.
  pcScreen?: PcScreenData;
};

export type CasaScene = {
  walkTo: (id: CasaObjectId) => void;
  setMood: (mood: Mood) => void;
  setLook: (look: HeroLook) => void;
  playUse: () => void;
  dispose: () => void;
};

export function isWebGLAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(window.WebGL2RenderingContext && canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

// Coordenadas em tiles; (0,0) é o canto encostado nas duas paredes.
const LAYOUT: Record<CasaObjectId, ObjectLayout> = {
  pc: {
    footprint: { x: 1, z: 0, w: 3, d: 1 },
    stand: { x: 2, z: 1 },
    build: (box) => {
      box(3, 0.12, 0.9, 2.5, 0.9, 0.5, 0x8a5a33); // tampo
      for (const [px, pz] of [[1.15, 0.15], [3.85, 0.15], [1.15, 0.85], [3.85, 0.85]]) box(0.14, 0.9, 0.14, px, 0.45, pz, 0x6b4426);
      box(1.7, 1.0, 0.1, 2.4, 1.62, 0.25, 0x1b1f27); // moldura do monitor
      box(1.56, 0.88, 0.02, 2.4, 1.62, 0.31, 0x3fb6a8, 0x2a8f84).name = "tela"; // 16:9, como o canvas
      box(0.14, 0.3, 0.14, 2.4, 1.06, 0.22, 0x1b1f27); // pé
      box(0.9, 0.05, 0.3, 2.4, 0.99, 0.65, 0xd9dde3); // teclado
      box(0.4, 0.55, 0.4, 3.6, 1.24, 0.35, 0x2b2f38); // gabinete
      box(0.06, 0.06, 0.02, 3.6, 1.4, 0.56, 0x7dffb0, 0x7dffb0); // led
      box(0.16, 0.18, 0.16, 1.5, 1.05, 0.6, 0xf2efe6); // caneca
    },
  },
  cafeteira: {
    footprint: { x: 7, z: 0, w: 3, d: 1 },
    stand: { x: 8, z: 1 },
    build: (box) => {
      box(3, 1, 0.9, 8.5, 0.5, 0.45, 0xe9e4d8); // balcão
      box(3.04, 0.1, 0.94, 8.5, 1.05, 0.45, 0x5c6b73); // pedra
      box(0.5, 0.7, 0.45, 7.8, 1.45, 0.4, 0x2f3438); // cafeteira
      box(0.3, 0.2, 0.05, 7.8, 1.5, 0.64, 0xc0392b, 0x6e1f17);
      box(0.6, 0.35, 0.5, 9.2, 1.28, 0.4, 0x4f8a5b); // vaso de ervas
      box(0.5, 0.25, 0.4, 9.2, 1.55, 0.4, 0x6fbf73);
    },
  },
  cama: {
    footprint: { x: 0, z: 5, w: 2, d: 3 },
    stand: { x: 2, z: 6 },
    build: (box) => {
      box(2, 0.45, 3, 1, 0.225, 6.5, 0x7a4b2a); // estrutura
      box(1.9, 0.25, 2.9, 1, 0.57, 6.5, 0xf4f1ea); // colchão
      box(1.92, 0.12, 1.9, 1, 0.74, 7, 0x2e6fa3); // coberta
      box(1.4, 0.2, 0.6, 1, 0.8, 5.4, 0xffffff); // travesseiro
      box(0.2, 1.1, 3, 0.1, 0.55, 6.5, 0x5e3a20); // cabeceira lateral
    },
  },
  estante: {
    footprint: { x: 0, z: 2, w: 1, d: 2 },
    stand: { x: 1, z: 3 },
    build: (box) => {
      box(0.15, 2.6, 2, 0.075, 1.3, 3, 0x7d5330); // fundo
      box(0.8, 2.6, 0.1, 0.4, 1.3, 2.05, 0x9c6b3f); // laterais
      box(0.8, 2.6, 0.1, 0.4, 1.3, 3.95, 0x9c6b3f);
      box(0.8, 0.1, 2, 0.4, 2.55, 3, 0x9c6b3f); // topo
      const colors = [0xd35400, 0x2980b9, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xc0392b, 0x16a085];
      for (let shelf = 0; shelf < 3; shelf += 1) {
        box(0.72, 0.06, 1.9, 0.42, 0.4 + shelf * 0.8, 3, 0x6e4a2b);
        let z = 2.15;
        for (let book = 0; book < 6; book += 1) {
          const h = 0.42 + ((book * 7 + shelf * 3) % 4) * 0.06;
          box(0.5, h, 0.2, 0.5, 0.43 + shelf * 0.8 + h / 2, z, colors[(book + shelf * 2) % colors.length]);
          z += 0.27;
        }
      }
    },
  },
  planta: {
    footprint: { x: 11, z: 0, w: 1, d: 1 },
    stand: { x: 11, z: 1 },
    build: (box) => {
      box(0.6, 0.6, 0.6, 11.5, 0.3, 0.5, 0xb5651d);
      box(0.12, 0.6, 0.12, 11.5, 0.9, 0.5, 0x3e7d3a);
      box(0.7, 0.5, 0.7, 11.5, 1.35, 0.5, 0x4caf50);
      box(0.45, 0.4, 0.45, 11.5, 1.75, 0.5, 0x66bb6a);
    },
  },
};

function tileKey(tile: Tile) { return tile.x * 100 + tile.z; }

function findPath(from: Tile, to: Tile, blocked: Set<number>): Tile[] | null {
  if (blocked.has(tileKey(to))) return null;
  const open: Tile[] = [from];
  const came = new Map<number, Tile>();
  const g = new Map<number, number>([[tileKey(from), 0]]);
  const h = (t: Tile) => Math.abs(t.x - to.x) + Math.abs(t.z - to.z);
  while (open.length > 0) {
    open.sort((a, b) => (g.get(tileKey(a))! + h(a)) - (g.get(tileKey(b))! + h(b)));
    const current = open.shift()!;
    if (current.x === to.x && current.z === to.z) {
      const path = [current];
      let key = tileKey(current);
      while (came.has(key)) { const prev = came.get(key)!; path.unshift(prev); key = tileKey(prev); }
      return path.slice(1);
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: current.x + dx, z: current.z + dz };
      if (next.x < 0 || next.z < 0 || next.x >= W || next.z >= D || blocked.has(tileKey(next))) continue;
      const cost = g.get(tileKey(current))! + 1;
      if (cost < (g.get(tileKey(next)) ?? Infinity)) {
        g.set(tileKey(next), cost);
        came.set(tileKey(next), current);
        if (!open.some((t) => t.x === next.x && t.z === next.z)) open.push(next);
      }
    }
  }
  return null;
}

// Luz e céu acompanham o relógio de quem joga, minuto a minuto: noite, amanhecer,
// dia, entardecer e noite de novo, com transições suaves entre eles.
type Daylight = { sky: number; sun: number; hemi: number; lamp: number };
const NIGHT: Daylight = { sky: 0x14213a, sun: 0.15, hemi: 0.35, lamp: 0.9 };
const DAWN: Daylight = { sky: 0xf6c58f, sun: 0.6, hemi: 0.7, lamp: 0.3 };
const DAY: Daylight = { sky: 0x9fd3f0, sun: 1.1, hemi: 0.9, lamp: 0 };
const DUSK: Daylight = { sky: 0xf2a65a, sun: 0.7, hemi: 0.7, lamp: 0.45 };
const DAY_CURVE: [number, Daylight][] = [
  [0, NIGHT], [4.75 * 60, NIGHT], [6 * 60, DAWN], [7.75 * 60, DAY],
  [16.5 * 60, DAY], [18 * 60, DUSK], [19.5 * 60, NIGHT], [24 * 60, NIGHT],
];
const skyA = new Color();
const skyB = new Color();
function daylight(minute: number): Daylight {
  const m = ((minute % 1440) + 1440) % 1440;
  let i = 0;
  while (i < DAY_CURVE.length - 2 && m >= DAY_CURVE[i + 1][0]) i += 1;
  const [m0, a] = DAY_CURVE[i];
  const [m1, b] = DAY_CURVE[i + 1];
  const raw = (m - m0) / (m1 - m0);
  const t = raw * raw * (3 - 2 * raw); // suaviza as pontas
  const mix = (x: number, y: number) => x + (y - x) * t;
  return { sky: skyA.setHex(a.sky).lerp(skyB.setHex(b.sky), t).getHex(), sun: mix(a.sun, b.sun), hemi: mix(a.hemi, b.hemi), lamp: mix(a.lamp, b.lamp) };
}

// Como a planta fica em cada humor: altura, inclinação e quanto amarela.
const PLANT_MOOD: Record<Mood, { grow: number; tilt: number; wilt: number; glow: number }> = {
  bem: { grow: 1.12, tilt: 0, wilt: 0, glow: 0.12 },
  tranquilo: { grow: 1, tilt: 0.04, wilt: 0, glow: 0 },
  cansado: { grow: 0.86, tilt: 0.22, wilt: 0.4, glow: 0 },
  pausa: { grow: 0.72, tilt: 0.42, wilt: 0.72, glow: 0 },
};
const WILT_COLOR = new Color(0xb59a3c);

export function createCasaScene(container: HTMLElement, options: CasaSceneOptions): CasaScene {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.className = "casa-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const center = new Vector3(W / 2, 0.5, D / 2);
  camera.position.set(center.x + 14, 14, center.z + 14);
  camera.lookAt(center);

  const hemi = new HemisphereLight(0xffffff, 0x8d6e63, 0.9);
  const sun = new DirectionalLight(0xffffff, 1.1);
  sun.position.set(8, 14, 5);
  const ambient = new AmbientLight(0xffffff, 0.15);
  const lamp = new DirectionalLight(0xffc27a, 0);
  lamp.position.set(-4, 6, 12);
  scene.add(hemi, sun, ambient, lamp);

  let dirty = true;
  const materials = new Map<string, MeshLambertMaterial>();
  const material = (color: number, emissive = 0) => {
    const key = `${color}-${emissive}`;
    let found = materials.get(key);
    if (!found) { found = new MeshLambertMaterial({ color, emissive }); materials.set(key, found); }
    return found;
  };
  const unitBox = new BoxGeometry(1, 1, 1);
  const makeBox = (parent: Object3D): BoxFn => (w, h, d, x, y, z, color, emissive) => {
    const mesh = new Mesh(unitBox, material(color, emissive));
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // Piso: um bloco por tile, com leve variação de tom para parecer madeira.
  const floor = new InstancedMesh(unitBox, new MeshLambertMaterial(), W * D);
  const matrix = new Matrix4();
  const tint = new Color();
  for (let x = 0; x < W; x += 1) for (let z = 0; z < D; z += 1) {
    const index = x * D + z;
    matrix.makeTranslation(x + 0.5, -0.5, z + 0.5);
    floor.setMatrixAt(index, matrix);
    tint.setHex((x + z) % 2 === 0 ? 0xc89b6d : 0xbd8f61).offsetHSL(0, 0, ((x * 31 + z * 17) % 7) * 0.004);
    floor.setColorAt(index, tint);
  }
  scene.add(floor);

  // Paredes do fundo (as da frente ficam abertas para a câmera ver dentro).
  const wallBlocks: { x: number; y: number; z: number; color: number }[] = [];
  for (let y = 0; y < WALL_H; y += 1) {
    for (let x = -1; x < W; x += 1) {
      const isWindow = y >= 1 && y <= 2 && x >= 4 && x <= 5;
      if (!isWindow) wallBlocks.push({ x, y, z: -1, color: y === 0 ? 0x8f9ba8 : 0xdfe6ec });
    }
    for (let z = 0; z < D; z += 1) wallBlocks.push({ x: -1, y, z, color: y === 0 ? 0x8f9ba8 : 0xd3dce4 });
  }
  const walls = new InstancedMesh(unitBox, new MeshLambertMaterial(), wallBlocks.length);
  wallBlocks.forEach((block, index) => {
    matrix.makeTranslation(block.x + 0.5, block.y + 0.5, block.z + 0.5);
    walls.setMatrixAt(index, matrix);
    walls.setColorAt(index, tint.setHex(block.color));
  });
  scene.add(walls);
  const windowGlass = makeBox(scene)(2, 2, 0.2, 5, 2, -0.5, 0x9fd3f0, 0x9fd3f0);
  makeBox(scene)(3.4, 0.08, 2.6, 6, 0.04, 5.4, 0x2b6777); // tapete
  makeBox(scene)(2.6, 0.09, 1.8, 6, 0.05, 5.4, 0x3d8fa3);

  // Móveis clicáveis.
  const blocked = new Set<number>();
  const objectGroups = new Map<CasaObjectId, Group>();
  for (const { id } of CASA_OBJECTS) {
    const layout = LAYOUT[id];
    const group = new Group();
    group.userData.objectId = id;
    layout.build(makeBox(group));
    scene.add(group);
    objectGroups.set(id, group);
    const { x, z, w, d } = layout.footprint;
    for (let tx = x; tx < x + w; tx += 1) for (let tz = z; tz < z + d; tz += 1) blocked.add(tileKey({ x: tx, z: tz }));
  }
  const screenMaterial = material(0x3fb6a8, 0x2a8f84);

  // Abajur: luz quente perto do PC que acende quando escurece.
  const deskLamp = new PointLight(0xffb867, 0, 8, 1.5);
  const pcBounds = new Box3().setFromObject(objectGroups.get("pc")!);
  deskLamp.position.set((pcBounds.min.x + pcBounds.max.x) / 2, pcBounds.max.y + 0.9, pcBounds.max.z + 0.8);
  scene.add(deskLamp);

  // Planta que acompanha o humor. Pega as partes verdes do grupo dela, sem
  // depender de posições, e as põe num pivô na base da folhagem.
  const plantGroup = objectGroups.get("planta");
  const plantPivot = new Group();
  const foliage: { material: MeshLambertMaterial; base: Color }[] = [];
  if (plantGroup) {
    const hsl = { h: 0, s: 0, l: 0 };
    const green = plantGroup.children.filter((child): child is Mesh => {
      if (!(child instanceof Mesh)) return false;
      (child.material as MeshLambertMaterial).color.getHSL(hsl);
      return hsl.h > 0.2 && hsl.h < 0.45 && hsl.s > 0.2;
    });
    if (green.length > 0) {
      const pivot = new Vector3(0, Infinity, 0);
      for (const mesh of green) {
        pivot.x += mesh.position.x / green.length;
        pivot.z += mesh.position.z / green.length;
        pivot.y = Math.min(pivot.y, mesh.position.y - mesh.scale.y / 2);
      }
      plantPivot.position.copy(pivot);
      plantGroup.add(plantPivot);
      for (const mesh of green) {
        const own = (mesh.material as MeshLambertMaterial).clone();
        mesh.material = own;
        foliage.push({ material: own, base: own.color.clone() });
        mesh.position.sub(pivot);
        plantPivot.add(mesh);
      }
    }
  }
  const plantNow = { ...PLANT_MOOD.tranquilo };
  let plantTarget = PLANT_MOOD.tranquilo;
  function drawPlant() {
    plantPivot.scale.set(0.9 + plantNow.grow * 0.1, plantNow.grow, 0.9 + plantNow.grow * 0.1);
    plantPivot.rotation.set(plantNow.tilt * 0.5, 0, plantNow.tilt);
    for (const leaf of foliage) leaf.material.color.copy(leaf.base).lerp(WILT_COLOR, plantNow.wilt).offsetHSL(0, plantNow.glow, plantNow.glow * 0.4);
    if (hovered === "planta" && plantGroup) highlight.box.setFromObject(plantGroup).expandByScalar(0.05);
    dirty = true;
  }
  // Aproxima a planta do humor atual; devolve false quando já chegou.
  function stepPlant(dt: number) {
    let moving = false;
    for (const key of ["grow", "tilt", "wilt", "glow"] as const) {
      const diff = plantTarget[key] - plantNow[key];
      if (Math.abs(diff) < 0.002) { plantNow[key] = plantTarget[key]; continue; }
      plantNow[key] += diff * Math.min(1, dt * 1.5);
      moving = true;
    }
    if (moving) drawPlant();
    return moving;
  }
  let plantMoving = false;
  function setMood(mood: Mood) {
    plantTarget = PLANT_MOOD[mood];
    if (options.reducedMotion) { Object.assign(plantNow, plantTarget); drawPlant(); }
    else plantMoving = true;
  }

  // Tela do PC: canvas só na face da frente (+z); as outras ficam escuras.
  const pcScreen = options.pcScreen ? createPcScreen(options.pcScreen) : null;
  const screenMesh = objectGroups.get("pc")!.getObjectByName("tela") as Mesh | undefined;
  let screenFace: MeshBasicMaterial | null = null;
  if (pcScreen && screenMesh) {
    pcScreen.texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    screenFace = new MeshBasicMaterial({ map: pcScreen.texture });
    const edge = material(0x1b1f27);
    screenMesh.material = [edge, edge, edge, edge, screenFace, edge];
  }

  // Personagem de caixas (src/hero.ts); aqui só caminho, posição e rotação.
  const heroModel = createHero(options.look, { reducedMotion: options.reducedMotion });
  const hero = heroModel.group;
  scene.add(hero);

  let heroTile: Tile = { x: 5, z: 7 };
  hero.position.set(heroTile.x + 0.5, 0, heroTile.z + 0.5);
  hero.rotation.y = 0; // três quartos para a câmera
  let path: Tile[] = [];
  let pendingObject: CasaObjectId | null = null;
  let useLeft = 0;
  let heroState: HeroState = "parado";
  let heroBusy = false;
  let idleClock = 0;

  const highlight = new Box3Helper(new Box3(), new Color(0xd4b55a));
  highlight.visible = false;
  scene.add(highlight);
  let hovered: CasaObjectId | null = null;

  function setTile(tile: Tile) {
    heroTile = tile;
    container.dataset.casaTile = `${tile.x},${tile.z}`;
  }
  setTile(heroTile);

  function face(target: Vector3) {
    hero.rotation.y = Math.atan2(target.x - hero.position.x, target.z - hero.position.z);
  }

  function playUse() {
    useLeft = USE_TIME;
    dirty = true;
  }

  function arrive() {
    const id = pendingObject;
    pendingObject = null;
    if (!id) return;
    const { x, z, w, d } = LAYOUT[id].footprint;
    face(new Vector3(x + w / 2, 0, z + d / 2));
    playUse();
    options.onArrive(id);
  }

  function goTo(target: Tile, objectId: CasaObjectId | null) {
    const found = findPath(heroTile, target, blocked);
    if (!found) return false;
    pendingObject = objectId;
    if (options.reducedMotion || found.length === 0) {
      const last = found.at(-1) ?? heroTile;
      setTile(last);
      hero.position.set(last.x + 0.5, 0, last.z + 0.5);
      path = [];
      arrive();
      dirty = true;
      return true;
    }
    path = found;
    return true;
  }

  // Câmera ortográfica que enquadra o cômodo inteiro em qualquer largura.
  camera.updateMatrixWorld();
  const viewBounds = new Box3();
  for (const x of [-1, W]) for (const y of [-1, WALL_H]) for (const z of [-1, D]) viewBounds.expandByPoint(new Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse));
  const roomMid = viewBounds.getCenter(new Vector3());
  const roomHalf = viewBounds.getSize(new Vector3()).multiplyScalar(0.5);
  function resize() {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height, false);
    const aspect = width / height;
    const halfH = Math.max(roomHalf.y, roomHalf.x / aspect) * 1.06;
    camera.left = -halfH * aspect + roomMid.x; camera.right = halfH * aspect + roomMid.x;
    camera.top = halfH + roomMid.y; camera.bottom = -halfH + roomMid.y;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  function applyDaylight() {
    const now = new Date();
    const light = daylight(now.getHours() * 60 + now.getMinutes());
    scene.background = new Color(light.sky);
    sun.intensity = light.sun; hemi.intensity = light.hemi; lamp.intensity = light.lamp;
    deskLamp.intensity = light.lamp * 6;
    (windowGlass.material as MeshLambertMaterial).emissive.setHex(light.sky);
    screenMaterial.emissive.setHex(light.lamp > 0.5 ? 0x3fb6a8 : 0x2a8f84);
    screenFace?.color.setScalar(light.lamp > 0.5 ? 1 : 0.9); // de dia a tela brilha um pouco menos
    dirty = true;
  }
  applyDaylight();
  const daylightTimer = window.setInterval(applyDaylight, 60_000);

  // Clique: arrastar mais de 5 px não conta como clique.
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  let downAt: { x: number; y: number } | null = null;
  function pick(event: PointerEvent): { objectId: CasaObjectId } | { tile: Tile } | null {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([...objectGroups.values(), floor], true);
    for (const hit of hits) {
      let node: Object3D | null = hit.object;
      while (node && !node.userData.objectId) node = node.parent;
      if (node) return { objectId: node.userData.objectId as CasaObjectId };
      if (hit.object === floor && hit.instanceId !== undefined) return { tile: { x: Math.floor(hit.instanceId / D), z: hit.instanceId % D } };
    }
    return null;
  }
  function setHovered(id: CasaObjectId | null) {
    if (id === hovered) return;
    hovered = id;
    if (id) { highlight.box.setFromObject(objectGroups.get(id)!); highlight.box.expandByScalar(0.05); }
    highlight.visible = id !== null;
    renderer.domElement.style.cursor = id ? "pointer" : "";
    options.onHover(id);
    dirty = true;
  }
  const onPointerDown = (event: PointerEvent) => { downAt = { x: event.clientX, y: event.clientY }; };
  const onPointerUp = (event: PointerEvent) => {
    if (!downAt || Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > 5) { downAt = null; return; }
    downAt = null;
    const target = pick(event);
    if (!target) return;
    if ("objectId" in target) walkTo(target.objectId);
    else goTo(target.tile, null);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    const target = pick(event);
    setHovered(target && "objectId" in target ? target.objectId : null);
  };
  const onPointerLeave = () => setHovered(null);
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerleave", onPointerLeave);

  // Teclado: WASD/setas andam um tile quando o cômodo está em foco.
  const onKeyDown = (event: KeyboardEvent) => {
    const step: Record<string, [number, number]> = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
    const delta = step[event.key.toLowerCase()];
    if (!delta || path.length > 0) return;
    event.preventDefault();
    goTo({ x: heroTile.x + delta[0], z: heroTile.z + delta[1] }, null);
  };
  container.addEventListener("keydown", onKeyDown);

  const onContextLost = (event: Event) => { event.preventDefault(); running = false; options.onContextLost(); };
  canvas.addEventListener("webglcontextlost", onContextLost);

  let running = true;
  let frame = 0;
  let last = performance.now();
  function loop(now: number) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (path.length > 0) {
      const next = path[0];
      const target = new Vector3(next.x + 0.5, 0, next.z + 0.5);
      face(target);
      const distance = hero.position.distanceTo(target);
      const move = SPEED * dt;
      if (distance <= move) {
        hero.position.copy(target);
        setTile(next);
        path.shift();
        if (path.length === 0) arrive();
      } else {
        hero.position.addScaledVector(target.sub(hero.position).normalize(), move);
      }
      dirty = true;
    }
    // Andando ou usando: quadro a quadro. Parado: ~15 fps e só com a aba visível.
    useLeft = Math.max(0, useLeft - dt);
    const state: HeroState = path.length > 0 ? "andando" : useLeft > 0 ? "usando" : "parado";
    if (state !== "parado" || heroBusy || state !== heroState) {
      heroBusy = heroModel.update(dt, state);
      heroState = state;
      idleClock = 0;
      dirty = true;
    } else if (!options.reducedMotion && !document.hidden && (idleClock += dt) >= IDLE_STEP) {
      heroModel.update(idleClock, state);
      idleClock = 0;
      dirty = true;
    }
    if (plantMoving) plantMoving = stepPlant(dt);
    if (pcScreen?.update(Date.now())) dirty = true; // relógio: no máximo 1x por minuto
    if (dirty) { renderer.render(scene, camera); dirty = false; }
    frame = requestAnimationFrame(loop);
  }
  frame = requestAnimationFrame(loop);
  container.dataset.casaReady = "true";

  function walkTo(id: CasaObjectId) {
    goTo(LAYOUT[id].stand, id);
  }

  return {
    walkTo,
    setMood,
    setLook(look) { heroModel.setLook(look); dirty = true; },
    playUse,
    dispose() {
      running = false;
      cancelAnimationFrame(frame);
      window.clearInterval(daylightTimer);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      container.removeEventListener("keydown", onKeyDown);
      unitBox.dispose();
      heroModel.dispose();
      for (const item of materials.values()) item.dispose();
      for (const leaf of foliage) leaf.material.dispose();
      screenFace?.dispose(); pcScreen?.dispose();
      (floor.material as MeshLambertMaterial).dispose();
      (walls.material as MeshLambertMaterial).dispose();
      floor.dispose(); walls.dispose(); highlight.dispose();
      renderer.dispose();
      canvas.remove();
      delete container.dataset.casaReady;
      delete container.dataset.casaTile;
    },
  };
}
