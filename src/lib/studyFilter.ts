import { normalizeSearchText } from "@/lib/text";
import type { Assunto, ConteudoProgramatico, Materia } from "@/types/database";

export interface StudyMateriaGroup {
  materia: Materia;
  assuntos: Assunto[];
}

export function filterStudyContent(
  groups: StudyMateriaGroup[],
  unlinkedConteudos: ConteudoProgramatico[],
  search: string,
): {
  groups: StudyMateriaGroup[];
  unlinkedConteudos: ConteudoProgramatico[];
} {
  const query = normalizeSearchText(search);
  if (!query) {
    return { groups, unlinkedConteudos };
  }

  const filteredGroups: StudyMateriaGroup[] = [];
  for (const group of groups) {
    const materiaMatches = normalizeSearchText(group.materia.nome).includes(
      query,
    );
    if (materiaMatches) {
      filteredGroups.push(group);
      continue;
    }

    const matchingAssuntos = group.assuntos.filter(
      (a) =>
        normalizeSearchText(a.titulo).includes(query) ||
        normalizeSearchText(a.descricao ?? "").includes(query),
    );
    if (matchingAssuntos.length > 0) {
      filteredGroups.push({
        materia: group.materia,
        assuntos: matchingAssuntos,
      });
    }
  }

  const filteredUnlinked = unlinkedConteudos.filter(
    (c) =>
      normalizeSearchText(c.titulo).includes(query) ||
      normalizeSearchText(c.descricao ?? "").includes(query),
  );

  return {
    groups: filteredGroups,
    unlinkedConteudos: filteredUnlinked,
  };
}
