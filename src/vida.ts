// Vida na casa: medidores de energia e ânimo, humor e pequenos acontecimentos.
// Tudo é clima. Nada aqui mede estudo, dá XP ou é salvo. Sem DOM e sem three:
// quem chama passa o relógio e desenha o resultado.

export type Meters = { energia: number; animo: number };
export type Mood = "bem" | "tranquilo" | "cansado" | "pausa";
export type VidaNotice = { kind: "evento" | "pausa"; text: string };

export const MOOD_LABEL: Record<Mood, string> = {
  bem: "Bem-disposto",
  tranquilo: "Tranquilo",
  cansado: "Cansado",
  pausa: "Precisando de uma pausa",
};

export const DECAY_MS = 20_000; // um ponto a menos em cada medidor
const EVENT_MIN_MS = 3 * 60_000;
const EVENT_MAX_MS = 6 * 60_000;
const PAUSE_BELOW = 25; // energia abaixo disso sugere pausa
const PAUSE_REARM = 40; // só volta a sugerir depois de passar disso
const PAUSE_REPEAT_MS = 10 * 60_000;

export const PAUSE_HINT = "Que tal uma pausa de 5 minutos? Levante, beba água, olhe pela janela.";

// Acontecimentos leves da casa. Não dão nem tiram nada.
export const LIGHT_EVENTS: readonly string[] = [
  "O ventilador fez um barulho estranho. Melhor fingir que não ouviu.",
  "Um passarinho pousou na janela e foi embora sem dizer nada.",
  "Hora de um alongamento? Os ombros agradecem.",
  "A geladeira resmungou lá da cozinha.",
  "Alguém no prédio está testando uma furadeira. De novo.",
  "Uma brisa entrou pela janela e bagunçou os papéis.",
  "A planta parece maior hoje. Ou é impressão.",
  "Um copo d'água agora cairia bem.",
  "O gato do vizinho apareceu no muro e ficou te olhando.",
  "Uma meia caiu atrás da cama. Ela mora lá agora.",
  "A cadeira rangeu como quem pede atenção.",
  "Tem cheiro de café vindo de algum lugar.",
];

export function clampMeter(value: number) { return Math.max(0, Math.min(100, value)); }

export function moodOf(meters: Meters): Mood {
  const lowest = Math.min(meters.energia, meters.animo);
  if (lowest >= 70) return "bem";
  if (lowest >= 40) return "tranquilo";
  if (lowest >= 15) return "cansado";
  return "pausa";
}

export type Vida = {
  meters: () => Meters;
  mood: () => Mood;
  use: (effect: Partial<Meters>) => void;
  set: (meters: Partial<Meters>) => void;
  tick: (now: number) => VidaNotice | null;
  nextEvent: () => VidaNotice;
};

export function createVida(start: number, random: () => number = Math.random): Vida {
  let meters: Meters = { energia: 70, animo: 70 };
  let lastDecay = start;
  let nextEventAt = start + gap();
  let lastEvent = -1;
  let pauseArmed = true;
  let lastPauseAt = -Infinity;

  function gap() { return EVENT_MIN_MS + random() * (EVENT_MAX_MS - EVENT_MIN_MS); }

  function pickEvent(): VidaNotice {
    let index = Math.floor(random() * LIGHT_EVENTS.length);
    if (index === lastEvent) index = (index + 1) % LIGHT_EVENTS.length;
    lastEvent = index;
    return { kind: "evento", text: LIGHT_EVENTS[index] };
  }

  function set(next: Partial<Meters>) {
    meters = { energia: clampMeter(next.energia ?? meters.energia), animo: clampMeter(next.animo ?? meters.animo) };
    if (meters.energia >= PAUSE_REARM) pauseArmed = true;
  }

  return {
    meters: () => ({ ...meters }),
    mood: () => moodOf(meters),
    use: (effect) => set({ energia: meters.energia + (effect.energia ?? 0), animo: meters.animo + (effect.animo ?? 0) }),
    set,
    nextEvent: pickEvent,
    // Avança o relógio: decai os medidores e devolve no máximo um aviso.
    tick(now) {
      const steps = Math.floor((now - lastDecay) / DECAY_MS);
      if (steps > 0) {
        lastDecay += steps * DECAY_MS;
        set({ energia: meters.energia - steps, animo: meters.animo - steps });
      }
      if (pauseArmed && meters.energia < PAUSE_BELOW && now - lastPauseAt >= PAUSE_REPEAT_MS) {
        pauseArmed = false;
        lastPauseAt = now;
        return { kind: "pausa", text: PAUSE_HINT };
      }
      if (now >= nextEventAt) {
        nextEventAt = now + gap();
        return pickEvent();
      }
      return null;
    },
  };
}
