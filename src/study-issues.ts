// Issues-mãe de estudo no GitHub. O jogo só aponta para elas: o estado real
// (aberta, fechada, labs concluídos) fica no GitHub e não é copiado para cá.
export type StudyIssue = {
  number: number;
  title: string;
};

export const STUDY_ISSUES_REPO = "luzperformance/JavaElite";

export const STUDY_ISSUES: readonly StudyIssue[] = [
  { number: 195, title: "Sockets e protocolo HTTP/1.1 na mão" },
  { number: 201, title: "Concorrência: de uma thread ao pool fixo, medido com JMeter" },
  { number: 227, title: "Quarkus: do container ao Dev Services (aulas 1 a 3)" },
  { number: 243, title: "JDBC com MySQL no Docker: do docker-compose ao PreparedStatement e transações" },
  { number: 246, title: "Coleções e generics: os 10 cards do Módulo 2 em labs no IntelliJ" },
];

export function studyIssueUrl(issue: StudyIssue) {
  return `https://github.com/${STUDY_ISSUES_REPO}/issues/${issue.number}`;
}

export const ALL_STUDY_ISSUES_URL = `https://github.com/${STUDY_ISSUES_REPO}/issues?q=is%3Aissue+%22%5BEstudo%5D%22+in%3Atitle`;
