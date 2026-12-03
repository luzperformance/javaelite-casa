import { CanvasTexture, SRGBColorSpace } from "three";
import type { LinkedMission } from "./link";
import type { StudyIssueStatus } from "./study-issues";

// Tela do monitor: uma área de trabalho própria desenhada num canvas 2D.
// Mostra a missão do link, o retrato das issues no GitHub e um relógio.
// Pouco texto e fonte grande, porque o monitor aparece pequeno na cena.

export type PcScreenData = {
  mission: LinkedMission | null;
  issues: readonly StudyIssueStatus[];
  snapshotAt: Date | null;
};

export type PcScreen = {
  texture: CanvasTexture;
  // Redesenha só quando o minuto muda; devolve true se a textura mudou.
  update: (now: number) => boolean;
  dispose: () => void;
};

const WIDTH = 1024;
const HEIGHT = 576; // mesma proporção da tela do monitor (1,56 x 0,88)
const FONT = `system-ui, "Segoe UI", "DejaVu Sans", sans-serif`;
const GOLD = "#d4b55a";
const INK = "#e7edf5";
const QUIET = "#9fb0c4";
const DONE = "#6fd39a";

function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function pad(value: number) { return String(value).padStart(2, "0"); }

export function createPcScreen(data: PcScreenData): PcScreen {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  let drawnMinute = -1;

  function draw(now: Date) {
    const background = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    background.addColorStop(0, "#14304d");
    background.addColorStop(1, "#0d1f33");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.textBaseline = "middle";

    // Barra de cima: nome e relógio.
    roundRect(ctx, 0, 0, WIDTH, 76, 0, "rgba(0, 0, 0, .28)");
    ctx.fillStyle = GOLD;
    ctx.font = `700 38px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText("JavaElite", 32, 40);
    ctx.fillStyle = INK;
    ctx.font = `700 48px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(`${pad(now.getHours())}:${pad(now.getMinutes())}`, WIDTH - 32, 40);

    // Janela da missão em aberto.
    roundRect(ctx, 28, 96, WIDTH - 56, 156, 20, "rgba(255, 255, 255, .08)");
    ctx.textAlign = "left";
    ctx.fillStyle = QUIET;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText("MISSÃO EM ABERTO", 56, 132);
    if (data.mission) {
      ctx.fillStyle = GOLD;
      ctx.font = `800 64px ${FONT}`;
      ctx.fillText(data.mission.id, 56, 200);
      const idWidth = ctx.measureText(data.mission.id).width;
      ctx.fillStyle = INK;
      ctx.font = `600 44px ${FONT}`;
      ctx.fillText(fit(ctx, data.mission.title, WIDTH - 56 - idWidth - 100), 56 + idWidth + 28, 202);
    } else {
      ctx.fillStyle = INK;
      ctx.font = `600 40px ${FONT}`;
      ctx.fillText("Entre pelo JavaElite", 56, 200);
    }

    // Issues de estudo: número, barra de labs e contagem.
    const rowTop = 296;
    const rowGap = 50;
    const barX = 172;
    const barW = WIDTH - barX - 190;
    data.issues.slice(0, 5).forEach((issue, index) => {
      const y = rowTop + index * rowGap;
      const known = issue.labsTotal !== null && issue.labsFeitos !== null && issue.labsTotal > 0;
      const ratio = issue.state === "closed" ? 1 : known ? issue.labsFeitos! / issue.labsTotal! : 0;
      ctx.textAlign = "left";
      ctx.fillStyle = GOLD;
      ctx.font = `700 34px ${FONT}`;
      ctx.fillText(`#${issue.number}`, 44, y);
      roundRect(ctx, barX, y - 13, barW, 26, 13, "rgba(255, 255, 255, .14)");
      if (ratio > 0) roundRect(ctx, barX, y - 13, Math.max(26, barW * ratio), 26, 13, issue.state === "closed" ? DONE : GOLD);
      ctx.textAlign = "right";
      ctx.fillStyle = issue.state === "closed" ? DONE : issue.state === "open" ? INK : QUIET;
      ctx.font = `700 34px ${FONT}`;
      const count = issue.state === "desconhecido" ? "?" : known ? `${issue.labsFeitos}/${issue.labsTotal}` : "—";
      ctx.fillText(issue.state === "closed" ? `✓ ${count}` : count, WIDTH - 36, y);
    });

    // Rodapé: de onde vem o estado.
    ctx.textAlign = "left";
    ctx.fillStyle = QUIET;
    ctx.font = `500 24px ${FONT}`;
    const when = data.snapshotAt ? `${pad(data.snapshotAt.getDate())}/${pad(data.snapshotAt.getMonth() + 1)}` : "sem retrato";
    ctx.fillText(`Labs no GitHub · retrato de ${when}`, 44, HEIGHT - 26);
  }

  function update(now: number) {
    const minute = Math.floor(now / 60_000);
    if (minute === drawnMinute) return false;
    drawnMinute = minute;
    draw(new Date(now));
    texture.needsUpdate = true;
    return true;
  }
  update(Date.now());

  return {
    texture,
    update,
    dispose() {
      texture.dispose();
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
