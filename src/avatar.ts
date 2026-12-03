// Aparência do personagem: tipo, paletas, preferência salva e o diálogo
// "Personalizar". É só visual; não é progresso e fica só neste navegador.

export type HairStyle = "curto" | "black" | "careca" | "rabo";

export type HeroLook = {
  pele: number;
  cabelo: number;
  estiloCabelo: HairStyle;
  camiseta: number;
  calca: number;
};

type Swatch = { value: number; label: string };

export const SKIN_TONES: readonly Swatch[] = [
  { value: 0xf3d6c1, label: "Muito clara" },
  { value: 0xe4b48f, label: "Clara" },
  { value: 0xc98e62, label: "Média" },
  { value: 0xa06a45, label: "Morena" },
  { value: 0x74472d, label: "Escura" },
  { value: 0x4b2d1f, label: "Muito escura" },
];
export const HAIR_COLORS: readonly Swatch[] = [
  { value: 0x1f1a17, label: "Preto" },
  { value: 0x5a3825, label: "Castanho" },
  { value: 0xa4462a, label: "Ruivo" },
  { value: 0xd9b45f, label: "Loiro" },
  { value: 0xb9bab5, label: "Grisalho" },
  { value: 0x3d63a8, label: "Azul" },
];
export const HAIR_STYLES: readonly { value: HairStyle; label: string }[] = [
  { value: "curto", label: "Curto" },
  { value: "black", label: "Black" },
  { value: "rabo", label: "Rabo de cavalo" },
  { value: "careca", label: "Careca" },
];
export const SHIRT_COLORS: readonly Swatch[] = [
  { value: 0xe67e22, label: "Laranja" },
  { value: 0x2e86c1, label: "Azul" },
  { value: 0x27ae60, label: "Verde" },
  { value: 0x8e2f4b, label: "Vinho" },
  { value: 0xf1c40f, label: "Amarela" },
  { value: 0xecf0f1, label: "Branca" },
];
export const PANTS_COLORS: readonly Swatch[] = [
  { value: 0x2c3e50, label: "Jeans escuro" },
  { value: 0x4a6f96, label: "Jeans claro" },
  { value: 0x23272e, label: "Preta" },
  { value: 0xa68b5b, label: "Cáqui" },
  { value: 0x55673a, label: "Verde-oliva" },
];

export const DEFAULT_LOOK: HeroLook = { pele: 0xa06a45, cabelo: 0x1f1a17, estiloCabelo: "curto", camiseta: 0xe67e22, calca: 0x2c3e50 };

// Blocos do cabelo em coordenadas da cabeça (base em y=0, rosto para +z):
// [largura, altura, profundidade, x, y, z, parte]. "laco" usa a cor da camiseta.
export type HairBlock = [number, number, number, number, number, number, ("laco")?];
const CAP: HairBlock[] = [
  [0.46, 0.09, 0.44, 0, 0.47, -0.01], // topo
  [0.46, 0.3, 0.07, 0, 0.3, -0.215], // nuca
  [0.05, 0.16, 0.3, -0.225, 0.36, -0.05], // laterais
  [0.05, 0.16, 0.3, 0.225, 0.36, -0.05],
  [0.3, 0.08, 0.05, -0.08, 0.4, 0.205], // franja com risca de lado
  [0.16, 0.05, 0.05, 0.15, 0.415, 0.205],
];
export const HAIR_SHAPES: Record<HairStyle, HairBlock[]> = {
  curto: CAP,
  black: [
    [0.6, 0.2, 0.56, 0, 0.52, -0.03],
    [0.46, 0.07, 0.42, 0, 0.655, -0.04], // degrau para arredondar
    [0.08, 0.3, 0.46, -0.26, 0.33, -0.06],
    [0.08, 0.3, 0.46, 0.26, 0.33, -0.06],
    [0.56, 0.36, 0.1, 0, 0.3, -0.25],
    [0.46, 0.06, 0.05, 0, 0.41, 0.205],
  ],
  careca: [],
  rabo: [
    ...CAP,
    [0.13, 0.08, 0.08, 0, 0.36, -0.27, "laco"],
    [0.12, 0.32, 0.1, 0, 0.16, -0.3],
  ],
};

// Preferência salva: só aceita valores que existem nas paletas.
const STORAGE_KEY = "javaelite-casa:aparencia";

function pick<T>(value: unknown, options: readonly { value: T }[], fallback: T): T {
  return options.some((option) => option.value === value) ? value as T : fallback;
}

export function loadLook(): HeroLook {
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<HeroLook> | null;
    if (!raw || typeof raw !== "object") return { ...DEFAULT_LOOK };
    return {
      pele: pick(raw.pele, SKIN_TONES, DEFAULT_LOOK.pele),
      cabelo: pick(raw.cabelo, HAIR_COLORS, DEFAULT_LOOK.cabelo),
      estiloCabelo: pick(raw.estiloCabelo, HAIR_STYLES, DEFAULT_LOOK.estiloCabelo),
      camiseta: pick(raw.camiseta, SHIRT_COLORS, DEFAULT_LOOK.camiseta),
      calca: pick(raw.calca, PANTS_COLORS, DEFAULT_LOOK.calca),
    };
  } catch {
    return { ...DEFAULT_LOOK };
  }
}

function saveLook(look: HeroLook) {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(look)); } catch { /* sem armazenamento: vale só nesta visita */ }
}

const hex = (value: number) => `#${value.toString(16).padStart(6, "0")}`;

// Prévia 2D de frente, com as mesmas medidas do boneco 3D.
function previewSvg(look: HeroLook) {
  const s = 64;
  const rect = (w: number, h: number, x: number, y: number, color: number) =>
    `<rect x="${(44 + (x - w / 2) * s).toFixed(1)}" y="${(122 - (y + h / 2) * s).toFixed(1)}" width="${(w * s).toFixed(1)}" height="${(h * s).toFixed(1)}" fill="${hex(color)}"/>`;
  const head = 1.06;
  const hair = HAIR_SHAPES[look.estiloCabelo];
  const hairRect = ([w, h, , x, y, , part]: HairBlock) => rect(w, h, x, head + y, part ? look.camiseta : look.cabelo);
  return `<svg viewBox="0 0 88 128" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">
    ${rect(0.22, 0.1, -0.12, 0.05, 0x2b2b2b)}${rect(0.22, 0.1, 0.12, 0.05, 0x2b2b2b)}
    ${rect(0.2, 0.42, -0.12, 0.3, look.calca)}${rect(0.2, 0.42, 0.12, 0.3, look.calca)}
    ${rect(0.5, 0.12, 0, 0.55, look.calca)}
    ${rect(0.5, 0.46, 0, 0.82, look.camiseta)}
    ${rect(0.16, 0.22, -0.335, 0.91, look.camiseta)}${rect(0.16, 0.22, 0.335, 0.91, look.camiseta)}
    ${rect(0.13, 0.3, -0.335, 0.66, look.pele)}${rect(0.13, 0.3, 0.335, 0.66, look.pele)}
    ${hair.filter((block) => block[5] < 0).map(hairRect).join("")}
    ${rect(0.42, 0.42, 0, head + 0.22, look.pele)}
    ${rect(0.06, 0.07, -0.09, head + 0.24, 0x1a1a1a)}${rect(0.06, 0.07, 0.09, head + 0.24, 0x1a1a1a)}
    ${rect(0.09, 0.025, -0.09, head + 0.31, look.cabelo)}${rect(0.09, 0.025, 0.09, head + 0.31, look.cabelo)}
    ${hair.filter((block) => block[5] >= 0).map(hairRect).join("")}
  </svg>`;
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...children: (Node | string)[]) {
  const item = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value);
  item.append(...children);
  return item;
}

export type AvatarDialog = { dialog: HTMLDialogElement; open: () => void; look: () => HeroLook };

// Diálogo com paletas pequenas. Cada toque aplica a prévia na cena;
// "Salvar" guarda, "Cancelar", Esc ou × voltam ao visual anterior.
export function createAvatarDialog(onPreview: (look: HeroLook) => void): AvatarDialog {
  let saved = loadLook();
  let draft = { ...saved };
  let committed = false;

  const dialog = node("dialog", { class: "casa-avatar", "aria-labelledby": "casa-avatar-title" });
  const close = node("button", { type: "button", class: "icon-button", "aria-label": "Fechar sem salvar" }, "×");
  const preview = node("div", { class: "casa-avatar-preview", "aria-hidden": "true" });
  const groups = node("div", { class: "casa-avatar-groups" });
  const buttons: { key: keyof HeroLook; value: number | string; button: HTMLButtonElement }[] = [];

  function refresh() {
    preview.innerHTML = previewSvg(draft);
    for (const item of buttons) item.button.setAttribute("aria-pressed", String(draft[item.key] === item.value));
  }

  function addGroup(key: keyof HeroLook, title: string, options: readonly { value: number | string; label: string }[]) {
    const list = node("div", { class: key === "estiloCabelo" ? "casa-avatar-styles" : "casa-avatar-swatches" });
    for (const option of options) {
      const button = typeof option.value === "number"
        ? node("button", { type: "button", class: "casa-swatch", "aria-label": `${title}: ${option.label}`, title: option.label, style: `--swatch: ${hex(option.value)}` })
        : node("button", { type: "button", class: "casa-style" }, option.label);
      button.addEventListener("click", () => {
        draft = { ...draft, [key]: option.value };
        refresh();
        onPreview(draft);
      });
      buttons.push({ key, value: option.value, button });
      list.append(button);
    }
    groups.append(node("fieldset", {}, node("legend", {}, title), list));
  }
  addGroup("pele", "Pele", SKIN_TONES);
  addGroup("cabelo", "Cor do cabelo", HAIR_COLORS);
  addGroup("estiloCabelo", "Cabelo", HAIR_STYLES);
  addGroup("camiseta", "Camiseta", SHIRT_COLORS);
  addGroup("calca", "Calça", PANTS_COLORS);

  const cancel = node("button", { type: "button", class: "button secondary" }, "Cancelar");
  const save = node("button", { type: "button", class: "button primary" }, "Salvar");
  dialog.append(
    node("div", { class: "dialog-heading" }, node("div", {}, node("p", { class: "eyebrow" }, "APARÊNCIA"), node("h2", { id: "casa-avatar-title" }, "Personalizar")), close),
    node("div", { class: "casa-avatar-body" }, preview, groups),
    node("div", { class: "casa-avatar-actions" }, cancel, save),
    node("p", { class: "subtle" }, "Fica guardado só neste navegador. É só visual."),
  );

  close.addEventListener("click", () => dialog.close());
  cancel.addEventListener("click", () => dialog.close());
  save.addEventListener("click", () => {
    saved = { ...draft };
    saveLook(saved);
    committed = true;
    dialog.close();
  });
  dialog.addEventListener("close", () => { if (!committed) onPreview(saved); });

  return {
    dialog,
    open() {
      if (dialog.open) return;
      draft = { ...saved };
      committed = false;
      refresh();
      dialog.showModal();
    },
    look: () => ({ ...saved }),
  };
}
