import source from "./study-issues.json";
import tarefas from "./tarefas.json";

// Issues-mãe de estudo no GitHub. A lista fica em study-issues.json, que o
// script do build (scripts/gerar-tarefas.mjs) também lê. O estado vem de
// tarefas.json: um retrato do GitHub tirado no build, só para exibir. O jogo
// não muda esse estado nem concede progresso.
export type StudyIssue = {
  number: number;
  title: string;
};

export type IssueState = "open" | "closed" | "desconhecido";

export type StudyIssueStatus = StudyIssue & {
  state: IssueState;
  labsTotal: number | null;
  labsFeitos: number | null;
};

type Snapshot = { geradoEm: string | null; issues: Partial<StudyIssueStatus>[] };

export const STUDY_ISSUES_REPO: string = source.repo;

export const STUDY_ISSUES: readonly StudyIssue[] = source.issues;

const snapshot = tarefas as Snapshot;

// Data do retrato, ou null se o build não conseguiu falar com o GitHub.
export const STUDY_SNAPSHOT_AT: Date | null = snapshot.geradoEm ? new Date(snapshot.geradoEm) : null;

export const STUDY_ISSUE_STATUS: readonly StudyIssueStatus[] = STUDY_ISSUES.map((issue) => {
  const found = snapshot.issues.find((item) => item.number === issue.number);
  const state = found?.state === "open" || found?.state === "closed" ? found.state : "desconhecido";
  return { ...issue, state, labsTotal: found?.labsTotal ?? null, labsFeitos: found?.labsFeitos ?? null };
});

export function studyIssueUrl(issue: StudyIssue) {
  return `https://github.com/${STUDY_ISSUES_REPO}/issues/${issue.number}`;
}

export function issueStateLabel(state: IssueState) {
  return state === "open" ? "aberta" : state === "closed" ? "fechada" : "estado desconhecido";
}

export function formatSnapshotDate(date: Date) {
  return date.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export const ALL_STUDY_ISSUES_URL = `https://github.com/${STUDY_ISSUES_REPO}/issues?q=is%3Aissue+%22%5BEstudo%5D%22+in%3Atitle`;
