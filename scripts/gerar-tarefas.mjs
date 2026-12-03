// Gera src/tarefas.json com um retrato das issues-mãe de estudo no GitHub.
// Só leitura: um GET por issue na API REST. Usa GITHUB_TOKEN (ou GH_TOKEN) se
// existir, para repo privado. Sem rede, não quebra o build: mantém o retrato
// anterior ou grava um com estado "desconhecido".
// Atrás de proxy, rode com NODE_USE_ENV_PROXY=1 (o fetch do Node ignora HTTPS_PROXY).
import { readFile, writeFile } from "node:fs/promises";

const SOURCE = new URL("../src/study-issues.json", import.meta.url);
const TARGET = new URL("../src/tarefas.json", import.meta.url);
const TIMEOUT_MS = 8000;

const source = JSON.parse(await readFile(SOURCE, "utf8"));
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";

async function readPrevious() {
  try {
    const data = JSON.parse(await readFile(TARGET, "utf8"));
    return Array.isArray(data?.issues) ? data : null;
  } catch {
    return null;
  }
}

async function get(url, withToken) {
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "javaelite-casa-build",
  };
  if (withToken) headers.Authorization = `Bearer ${token}`;
  return fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
}

// Labs: sub-issues quando o GitHub informa; senão, checkboxes do corpo.
function countLabs(issue) {
  const summary = issue.sub_issues_summary;
  if (summary && summary.total > 0) return { labsTotal: summary.total, labsFeitos: summary.completed };
  const boxes = [...(issue.body ?? "").matchAll(/^\s*[-*] \[( |x|X)\]/gm)];
  return { labsTotal: boxes.length, labsFeitos: boxes.filter((box) => box[1] !== " ").length };
}

async function fetchIssue({ number }) {
  const url = `https://api.github.com/repos/${source.repo}/issues/${number}`;
  let response = await get(url, Boolean(token));
  // Token sem acesso a este repo: tenta sem ele (repo público).
  if (token && (response.status === 401 || response.status === 403)) response = await get(url, false);
  if (!response.ok) throw new Error(`#${number}: HTTP ${response.status}`);
  const issue = await response.json();
  return {
    number,
    title: String(issue.title).replace(/^\[Estudo\]\s*/i, ""),
    state: issue.state === "closed" ? "closed" : "open",
    ...countLabs(issue),
  };
}

function unknown({ number, title }) {
  return { number, title, state: "desconhecido", labsTotal: null, labsFeitos: null };
}

let snapshot;
try {
  snapshot = { geradoEm: new Date().toISOString(), issues: await Promise.all(source.issues.map(fetchIssue)) };
  console.log(`tarefas: ${snapshot.issues.length} issues lidas do GitHub.`);
} catch (error) {
  const previous = await readPrevious();
  const cause = error?.cause?.code ?? error?.message ?? error;
  // Retrato anterior inteiro (mesma data), completando issues novas como desconhecidas.
  snapshot = {
    geradoEm: previous?.geradoEm ?? null,
    issues: source.issues.map((item) => previous?.issues.find((old) => old.number === item.number) ?? unknown(item)),
  };
  console.warn(`tarefas: GitHub indisponível (${cause}); ${previous ? "mantendo o retrato anterior" : "gravando estado desconhecido"}.`);
}

await writeFile(TARGET, `${JSON.stringify(snapshot, null, 2)}\n`);
