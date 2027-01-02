import {
  containsWholePhrase,
  getSignificantWords,
  normalizeForMatch,
  stripTrailingParenthetical,
} from "@/features/concursos/conteudoParser";
import type { Assunto, ConteudoProgramatico, Materia } from "@/types/database";

export type AssuntoMatchSource = Pick<
  Assunto,
  "id" | "materia_id" | "codigo" | "titulo" | "descricao" | "ordem" | "created_at"
>;

export type ConteudoMatchSource =
  | "direct"
  | "catalog_materia"
  | "catalog_assunto"
  | "none";

export interface ConteudoStudyMatch<
  TAssunto extends AssuntoMatchSource = AssuntoMatchSource,
> {
  source: ConteudoMatchSource;
  materia: Materia | null;
  assuntos: TAssunto[];
}

export interface ConcursoStudyResolution<
  TAssunto extends AssuntoMatchSource = AssuntoMatchSource,
> {
  workspaceMaterias: Materia[];
  catalogMatchedMateriaIds: Set<string>;
  workspaceAssuntos: TAssunto[];
  matchByConteudoId: Map<string, ConteudoStudyMatch<TAssunto>>;
  unlinkedConteudos: ConteudoProgramatico[];
}

const GENERIC_CONTEUDO_TITLES = new Set([
  "conhecimentos especificos",
  "conhecimentos gerais",
  "conhecimentos basicos",
  "conteudo especifico",
  "conteudo geral",
]);

export const compareAssuntos = <T extends AssuntoMatchSource>(a: T, b: T) =>
  a.ordem !== b.ordem
    ? a.ordem - b.ordem
    : a.created_at.localeCompare(b.created_at);

function pickBestMateriaForConteudo(
  normTitle: string,
  allMaterias: Materia[],
  assuntosByMateria: Map<string, AssuntoMatchSource[]>,
  concursoId: string,
): Materia | null {
  if (!normTitle || GENERIC_CONTEUDO_TITLES.has(normTitle)) return null;
  let best: { materia: Materia; score: number; count: number } | null = null;

  for (const materia of allMaterias) {
    const matAssuntos = assuntosByMateria.get(materia.id) ?? [];
    if (matAssuntos.length === 0) continue;

    const normFull = normalizeForMatch(materia.nome);
    const normBase = normalizeForMatch(stripTrailingParenthetical(materia.nome));

    let matchRank = 0;
    if (normFull === normTitle || (normBase && normBase === normTitle)) {
      matchRank = 3;
    } else if (
      normFull.length >= 6 &&
      (containsWholePhrase(normTitle, normFull) ||
        containsWholePhrase(normFull, normTitle))
    ) {
      matchRank = 2;
    } else if (
      normBase.length >= 6 &&
      normBase.split(" ").length >= 2 &&
      (containsWholePhrase(normTitle, normBase) ||
        containsWholePhrase(normBase, normTitle))
    ) {
      matchRank = 1;
    }
    if (matchRank === 0) continue;

    const bonus =
      materia.concurso_id === concursoId
        ? 0.2
        : materia.concurso_id === null
          ? 0.1
          : 0;
    const score = matchRank + bonus;
    if (
      !best ||
      score > best.score ||
      (score === best.score && matAssuntos.length > best.count)
    ) {
      best = { materia, score, count: matAssuntos.length };
    }
  }
  return best?.materia ?? null;
}

function pickBestAssuntosForConteudo<TAssunto extends AssuntoMatchSource>(
  normTitle: string,
  allAssuntos: TAssunto[],
  materiaById: Map<string, Materia>,
  concursoId: string,
): { materia: Materia; assuntos: TAssunto[] } | null {
  if (!normTitle || GENERIC_CONTEUDO_TITLES.has(normTitle)) return null;
  const titleWords = getSignificantWords(normTitle);
  const grouped = new Map<string, TAssunto[]>();

  for (const assunto of allAssuntos) {
    const normAssunto = normalizeForMatch(
      stripTrailingParenthetical(assunto.titulo),
    );
    if (!normAssunto) continue;

    const isExact = normAssunto === normTitle;
    const minLen = Math.min(normAssunto.length, normTitle.length);
    const isStrongContainment =
      minLen >= 8 &&
      titleWords.size >= 2 &&
      getSignificantWords(normAssunto).size >= 2 &&
      (containsWholePhrase(normAssunto, normTitle) ||
        containsWholePhrase(normTitle, normAssunto));
    if (!isExact && !isStrongContainment) continue;

    const list = grouped.get(assunto.materia_id) ?? [];
    list.push(assunto);
    grouped.set(assunto.materia_id, list);
  }

  let best: { materia: Materia; assuntos: TAssunto[]; bonus: number } | null =
    null;
  for (const [materiaId, list] of grouped.entries()) {
    const materia = materiaById.get(materiaId);
    if (!materia) continue;
    const bonus =
      materia.concurso_id === concursoId
        ? 2
        : materia.concurso_id === null
          ? 1
          : 0;
    if (
      !best ||
      list.length > best.assuntos.length ||
      (list.length === best.assuntos.length && bonus > best.bonus)
    ) {
      best = { materia, assuntos: [...list].sort(compareAssuntos), bonus };
    }
  }
  return best ? { materia: best.materia, assuntos: best.assuntos } : null;
}

export function resolveConcursoStudyCatalog<TAssunto extends AssuntoMatchSource>({
  concursoId,
  conteudos,
  allMaterias,
  allAssuntos,
}: {
  concursoId: string;
  conteudos: ConteudoProgramatico[];
  allMaterias: Materia[];
  allAssuntos: TAssunto[];
}): ConcursoStudyResolution<TAssunto> {
  const materiaById = new Map(allMaterias.map((m) => [m.id, m]));
  const assuntosByMateria = new Map<string, TAssunto[]>();
  for (const assunto of allAssuntos) {
    const list = assuntosByMateria.get(assunto.materia_id) ?? [];
    list.push(assunto);
    assuntosByMateria.set(assunto.materia_id, list);
  }
  for (const list of assuntosByMateria.values()) list.sort(compareAssuntos);

  const directIds = new Set<string>();
  const directMaterias: Materia[] = [];
  const addDirect = (m: Materia | undefined) => {
    if (!m || directIds.has(m.id)) return;
    directIds.add(m.id);
    directMaterias.push(m);
  };
  for (const m of allMaterias) if (m.concurso_id === concursoId) addDirect(m);
  for (const c of conteudos)
    if (c.materia_id) addDirect(materiaById.get(c.materia_id));

  const catalogIds = new Set<string>();
  const catalogMaterias: Materia[] = [];
  const addCatalog = (m: Materia) => {
    if (directIds.has(m.id) || catalogIds.has(m.id)) return;
    catalogIds.add(m.id);
    catalogMaterias.push(m);
  };

  const fullAssuntoMateriaIds = new Set<string>(directIds);
  const partialAssuntos = new Map<string, TAssunto>();
  const matchByConteudoId = new Map<string, ConteudoStudyMatch<TAssunto>>();

  for (const c of conteudos) {
    const directMat = c.materia_id ? materiaById.get(c.materia_id) : undefined;
    if (directMat) {
      matchByConteudoId.set(c.id, {
        source: "direct",
        materia: directMat,
        assuntos: assuntosByMateria.get(directMat.id) ?? [],
      });
      continue;
    }

    const normTitle = normalizeForMatch(c.titulo);
    const matchedMat = pickBestMateriaForConteudo(
      normTitle,
      allMaterias,
      assuntosByMateria,
      concursoId,
    );
    if (matchedMat) {
      addCatalog(matchedMat);
      fullAssuntoMateriaIds.add(matchedMat.id);
      matchByConteudoId.set(c.id, {
        source: directIds.has(matchedMat.id) ? "direct" : "catalog_materia",
        materia: matchedMat,
        assuntos: assuntosByMateria.get(matchedMat.id) ?? [],
      });
      continue;
    }

    const matchedAssuntos = pickBestAssuntosForConteudo(
      normTitle,
      allAssuntos,
      materiaById,
      concursoId,
    );
    if (matchedAssuntos) {
      addCatalog(matchedAssuntos.materia);
      for (const a of matchedAssuntos.assuntos) partialAssuntos.set(a.id, a);
      matchByConteudoId.set(c.id, {
        source: directIds.has(matchedAssuntos.materia.id)
          ? "direct"
          : "catalog_assunto",
        materia: matchedAssuntos.materia,
        assuntos: matchedAssuntos.assuntos,
      });
      continue;
    }

    matchByConteudoId.set(c.id, { source: "none", materia: null, assuntos: [] });
  }

  const workspaceMaterias = [...directMaterias, ...catalogMaterias];
  const workspaceAssuntoMap = new Map<string, TAssunto>();
  for (const m of workspaceMaterias) {
    if (fullAssuntoMateriaIds.has(m.id)) {
      for (const a of assuntosByMateria.get(m.id) ?? []) {
        workspaceAssuntoMap.set(a.id, a);
      }
    }
  }
  for (const a of partialAssuntos.values()) workspaceAssuntoMap.set(a.id, a);

  const workspaceMatNames = new Set(
    workspaceMaterias.map((m) => normalizeForMatch(m.nome)),
  );
  const unlinkedConteudos = conteudos.filter((c) => {
    const match = matchByConteudoId.get(c.id);
    return (
      (!match || match.source === "none") &&
      !workspaceMatNames.has(normalizeForMatch(c.titulo))
    );
  });

  return {
    workspaceMaterias,
    catalogMatchedMateriaIds: catalogIds,
    workspaceAssuntos: Array.from(workspaceAssuntoMap.values()).sort(
      compareAssuntos,
    ),
    matchByConteudoId,
    unlinkedConteudos,
  };
}
