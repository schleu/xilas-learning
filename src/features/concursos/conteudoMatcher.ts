export {
  resolveConcursoStudyCatalog,
  type AssuntoMatchSource,
  type ConcursoStudyResolution,
  type ConteudoMatchSource,
  type ConteudoStudyMatch,
} from "@/features/concursos/catalogResolver";
export {
  parseConteudoDescricao,
  type ParsedConteudoDescricao,
  type ParsedConteudoTopic,
} from "@/features/concursos/conteudoParser";
export {
  codeMatchesCitedRanges,
  extractCitedRanges,
  matchTopicToAssuntos,
  textMatchesAssunto,
} from "@/features/concursos/topicMatcher";
