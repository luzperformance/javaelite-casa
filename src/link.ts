// Contrato de link entre o JavaElite e a casa.
// JavaElite → casa:  ?missao=E03&titulo=Prever%20valores…  (só texto para exibir)
// casa → JavaElite:  ?abrir=missao | ?abrir=trilhas

export type LinkedMission = { id: string; title: string };
export type JavaEliteTarget = "missao" | "trilhas";

const MISSION_ID = /^[A-Z]{1,4}-?\d{1,3}$/;

export function readMission(search: string): LinkedMission | null {
  const params = new URLSearchParams(search);
  const id = params.get("missao")?.trim() ?? "";
  const title = params.get("titulo")?.trim().slice(0, 160) ?? "";
  return MISSION_ID.test(id) && title ? { id, title } : null;
}

export function javaEliteLink(baseUrl: string, target: JavaEliteTarget | null) {
  const url = new URL(baseUrl);
  if (target) url.searchParams.set("abrir", target);
  return url.toString();
}
