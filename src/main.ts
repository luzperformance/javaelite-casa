import "./style.css";
import { CASA_OBJECTS, type CasaObjectId } from "./casa-objects";
import type { CasaScene } from "./casa-scene";
import {
  ALL_STUDY_ISSUES_URL, STUDY_ISSUE_STATUS, STUDY_SNAPSHOT_AT, formatSnapshotDate, issueStateLabel, studyIssueUrl,
} from "./study-issues";
import { javaEliteLink, readMission } from "./link";

// Tela da casa. A cena 3D é carregada à parte; sem WebGL, os botões do painel
// fazem o mesmo caminho. Nada aqui grava progresso: a casa só mostra o que o
// JavaElite mandou no link e devolve a pessoa para lá.

type Meters = { energia: number; animo: number };
const DECAY_MS = 20_000;
const JAVAELITE_URL = import.meta.env.VITE_JAVAELITE_URL as string | undefined;

function hasWebGL() {
  try {
    return Boolean(window.WebGL2RenderingContext && document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

function clamp(value: number) { return Math.max(0, Math.min(100, value)); }

function mood(meters: Meters) {
  const lowest = Math.min(meters.energia, meters.animo);
  if (lowest >= 70) return "Bem-disposto";
  if (lowest >= 40) return "Tranquilo";
  if (lowest >= 15) return "Cansado";
  return "Precisando de uma pausa";
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...children: (Node | string)[]) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

const mission = readMission(window.location.search);
const app = document.querySelector<HTMLDivElement>("#app")!;

const stage = el("div", { class: "casa-stage", tabindex: "0", "aria-label": "Cômodo da casa em 3D. Com o cômodo em foco, use W, A, S, D ou as setas para andar." });
const stageNote = el("p", { class: "casa-stage-note" });
const hoverTag = el("p", { class: "casa-hover-tag", "aria-hidden": "true", hidden: "" });
stage.append(stageNote, hoverTag);

const heading = el("h1", { id: "casa-title", tabindex: "-1" }, "Um lugar para estudar.");
const openPcButton = el("button", { type: "button", class: "button primary casa-open-pc" }, "Abrir PC");
const moodLabel = el("span");
const meterBars = {
  energia: el("progress", { max: "100", "aria-label": "Energia" }),
  animo: el("progress", { max: "100", "aria-label": "Ânimo" }),
};
const message = el("p", { class: "casa-message", role: "status" }, "Clique no chão para andar ou num móvel para usá-lo.");
const objectList = el("ul", { class: "casa-objects" });
const backLink = JAVAELITE_URL
  ? el("a", { class: "text-button casa-back", href: javaEliteLink(JAVAELITE_URL, null) }, "← Voltar ao JavaElite")
  : el("p", { class: "subtle casa-back" }, "Endereço do JavaElite não configurado.");

const panel = el("aside", { class: "casa-panel", "aria-labelledby": "casa-title" },
  el("p", { class: "eyebrow" }, "SUA CASA"),
  heading,
  openPcButton,
  el("section", { class: "casa-meters", "aria-labelledby": "casa-meters-title" },
    el("h2", { id: "casa-meters-title" }, "Como você está: ", moodLabel),
    el("div", { class: "casa-meter" }, el("span", {}, "Energia"), meterBars.energia),
    el("div", { class: "casa-meter" }, el("span", {}, "Ânimo"), meterBars.animo),
    el("p", { class: "subtle" }, "Medidores só de clima. Eles não medem estudo nem competência, e não são salvos."),
  ),
  el("section", { "aria-labelledby": "casa-objects-title" }, el("h2", { id: "casa-objects-title" }, "Ir até"), objectList),
  message,
  backLink,
);

// Diálogo do PC.
const pcDialog = el("dialog", { class: "casa-pc", "aria-labelledby": "casa-pc-title" });
const closePc = el("button", { type: "button", class: "icon-button", "aria-label": "Fechar computador" }, "×");
const missionSection = el("section", { class: "casa-pc-section" }, el("h3", {}, "Missão em aberto"));
if (!JAVAELITE_URL) {
  missionSection.append(el("p", {}, "O endereço do JavaElite não foi configurado nesta casa (VITE_JAVAELITE_URL)."));
} else {
  missionSection.append(
    el("p", {}, mission ? `${mission.id} · ${mission.title}` : "Entre na casa pelo JavaElite para ver aqui a sua missão em aberto."),
    el("a", { class: "button primary", href: javaEliteLink(JAVAELITE_URL, "missao") }, "Continuar missão →"),
  );
}
const tracksSection = el("section", { class: "casa-pc-section" },
  el("h3", {}, "Trilhas e etapas"),
  el("p", {}, "Veja o mapa de tickets e escolha outra missão disponível."),
);
if (JAVAELITE_URL) tracksSection.append(el("a", { class: "button secondary", href: javaEliteLink(JAVAELITE_URL, "trilhas") }, "Abrir trilhas"));
// Issues com o retrato do GitHub tirado no build: estado e labs X de Y.
const issueList = el("ul", { class: "casa-issues" });
for (const issue of STUDY_ISSUE_STATUS) {
  const known = issue.labsTotal !== null && issue.labsFeitos !== null;
  const labs = known ? `labs ${issue.labsFeitos} de ${issue.labsTotal}` : "labs sem informação";
  const bar = el("progress", { max: String(Math.max(issue.labsTotal ?? 0, 1)), "aria-label": `#${issue.number}: ${labs}` });
  bar.value = issue.labsFeitos ?? 0;
  issueList.append(el("li", { "data-state": issue.state },
    el("a", { href: studyIssueUrl(issue), target: "_blank", rel: "noreferrer" }, el("span", {}, `#${issue.number}`), issue.title, " ↗"),
    el("div", { class: "casa-issue-status" }, el("b", {}, issueStateLabel(issue.state)), el("small", {}, labs), bar),
  ));
}
const snapshotNote = STUDY_SNAPSHOT_AT
  ? `Retrato do GitHub atualizado em ${formatSnapshotDate(STUDY_SNAPSHOT_AT)}. Só leitura: o jogo não muda nem concede esse andamento.`
  : "Não deu para ler o GitHub quando esta casa foi gerada. Abra as issues para ver o estado real.";
pcDialog.append(
  el("div", { class: "dialog-heading" }, el("div", {}, el("p", { class: "eyebrow" }, "COMPUTADOR"), el("h2", { id: "casa-pc-title" }, "O que vamos estudar?")), closePc),
  missionSection,
  tracksSection,
  el("section", { class: "casa-pc-section" },
    el("h3", {}, "Labs de estudo no GitHub"),
    el("p", {}, "Cada issue tem os labs para rodar no IntelliJ. O andamento fica no GitHub."),
    el("p", { class: "subtle casa-snapshot" }, snapshotNote),
    issueList,
    el("a", { class: "text-button", href: ALL_STUDY_ISSUES_URL, target: "_blank", rel: "noreferrer" }, "Ver todas as issues de estudo ↗"),
  ),
  el("p", { class: "subtle" }, "O computador não marca nada como feito. O progresso continua sendo o que você registra nas missões do JavaElite e o estado real das issues."),
);

app.append(el("main", { id: "main-content", class: "casa-screen" }, el("div", { class: "casa-stage-wrap" }, stage), panel), pcDialog);

// Estado da tela.
let meters: Meters = { energia: 70, animo: 70 };
let scene: CasaScene | null = null;

function renderMeters() {
  meterBars.energia.value = meters.energia;
  meterBars.animo.value = meters.animo;
  moodLabel.textContent = mood(meters);
}

function setStatus(status: "loading" | "ready" | "unavailable" | "lost") {
  stage.dataset.status = status;
  const notes = {
    loading: "Montando o cômodo…",
    ready: "",
    unavailable: "Este navegador não abriu o 3D (WebGL). A casa continua funcionando pelos botões ao lado.",
    lost: "O 3D parou de responder. Recarregue a página; os botões ao lado continuam funcionando.",
  };
  stageNote.textContent = notes[status];
  stageNote.hidden = status === "ready";
}

function openPc() {
  if (!pcDialog.open) pcDialog.showModal();
}

function useObject(id: CasaObjectId) {
  const object = CASA_OBJECTS.find((item) => item.id === id)!;
  message.textContent = object.message;
  if (id === "pc") { openPc(); return; }
  meters = { energia: clamp(meters.energia + (object.effect.energia ?? 0)), animo: clamp(meters.animo + (object.effect.animo ?? 0)) };
  renderMeters();
}

function goTo(id: CasaObjectId) {
  const object = CASA_OBJECTS.find((item) => item.id === id)!;
  if (scene) { message.textContent = `Indo até: ${object.label.toLowerCase()}.`; scene.walkTo(id); }
  else useObject(id);
}

for (const object of CASA_OBJECTS) {
  const button = el("button", { type: "button", class: "menu-item" }, el("span", {}, object.label), el("small", {}, object.action));
  button.addEventListener("click", () => goTo(object.id));
  objectList.append(el("li", {}, button));
}
openPcButton.addEventListener("click", openPc);
closePc.addEventListener("click", () => pcDialog.close());
window.setInterval(() => { meters = { energia: clamp(meters.energia - 1), animo: clamp(meters.animo - 1) }; renderMeters(); }, DECAY_MS);
renderMeters();
heading.focus();

if (!hasWebGL()) {
  setStatus("unavailable");
} else {
  setStatus("loading");
  import("./casa-scene").then(({ createCasaScene }) => {
    scene = createCasaScene(stage, {
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      onArrive: useObject,
      onHover: (id) => {
        const object = id ? CASA_OBJECTS.find((item) => item.id === id) : null;
        hoverTag.textContent = object?.action ?? "";
        hoverTag.hidden = !object;
      },
      onContextLost: () => { scene = null; setStatus("lost"); },
      pcScreen: { mission, issues: STUDY_ISSUE_STATUS, snapshotAt: STUDY_SNAPSHOT_AT },
    });
    setStatus("ready");
  }).catch(() => setStatus("unavailable"));
}
