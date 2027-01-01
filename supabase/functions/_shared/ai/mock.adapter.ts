import type {
  AIGenerateRequest,
  AIProvider,
  AIStructuredRequest,
} from "./types.ts";

function buildMockPayload(schemaName: string): unknown {
  switch (schemaName) {
    case "evaluate_written_answer":
      return {
        score_percentual: 80,
        feedback: "Resposta mock: cobriu os pontos principais do enunciado.",
        pontos_acertados: ["Conceito central corretamente apresentado"],
        pontos_faltantes: ["Poderia citar o dispositivo legal"],
      };

    case "generate_flashcards":
      return {
        items: [
          { topicos: ["Conceito A (mock)", "Exemplo B (mock)", "Regra C"] },
          { topicos: ["Item 1 (mock)", "Item 2 (mock)"] },
        ],
      };

    case "generate_flipcards":
      return {
        items: [
          {
            pergunta: "Pergunta mock 1?",
            resposta: "Resposta mock 1.",
          },
          {
            pergunta: "Pergunta mock 2?",
            resposta: "Resposta mock 2.",
          },
        ],
      };

    case "generate_quiz":
      return {
        items: [
          {
            enunciado: "Enunciado mock de múltipla escolha?",
            alternativas: {
              a: "Alternativa A",
              b: "Alternativa B correta",
              c: "Alternativa C",
              d: "Alternativa D",
              e: "Alternativa E",
            },
            gabarito_opcao: "b",
            explicacao: "Explicação determinística gerada pelo mock.",
          },
        ],
      };

    case "generate_quiz_escrito":
      return {
        items: [
          {
            enunciado: "Explique o conceito mock em poucas linhas.",
            resposta_esperada: "Resposta esperada determinística do mock.",
            explicacao: "Critério de correção mock.",
          },
        ],
      };

    case "generate_study_content":
      return {
        resumo:
          "## Resumo (Mock)\n\n- **Ponto-chave 1:** definição essencial.\n- **Pegadinha:** atenção às exceções.",
        conteudo_completo:
          "## Aula Completa (Mock)\n\n### 1. Introdução\n\nConteúdo determinístico para testes automatizados.\n\n### 2. Exemplos\n\nAplicação prática do conceito.",
        referencias: [
          {
            titulo: "Constituição Federal de 1988",
            tipo: "lei",
            autor_ou_orgao: "Brasil",
            url: "https://www.planalto.gov.br",
            observacao: "Referência mock",
          },
        ],
      };

    case "extract_concurso_data":
      return {
        titulo: "Concurso Mock",
        descricao: "Descrição extraída pelo provedor mock.",
        valor: 120,
        data_prova: null,
        horario_prova: null,
        tempo_prova: null,
        data_inscricao_inicio: null,
        data_inscricao_fim: null,
        edital_url: null,
        criterios_desempate: null,
        banca_examinadora: "Banca Mock",
        conteudos_programaticos: {
          geral: [{ titulo: "Língua Portuguesa", descricao: "Interpretação" }],
          especifico: [{ titulo: "Conhecimentos Específicos", descricao: null }],
        },
        warnings: [],
      };

    case "extract_and_classify_pdf_questions":
      return {
        items: [
          {
            tipo: "multipla_escolha",
            nivel: "intermediario",
            materia_id: null,
            materia_sugerida: "Direito Constitucional",
            assunto_id: null,
            assunto_sugerido: "Princípios Fundamentais",
            enunciado: "Questão extraída pelo mock?",
            alternativas: {
              a: "Opção A",
              b: "Opção B",
              c: "Opção C",
              d: "Opção D",
              e: "Opção E",
            },
            gabarito_opcao: "a",
            resposta_esperada: null,
            explicacao: "Explicação mock.",
          },
        ],
      };

    default:
      return {};
  }
}

export class MockAIAdapter implements AIProvider {
  readonly name = "mock";

  async generateText(_req: AIGenerateRequest): Promise<string> {
    return "## Conteúdo Mock\n\nTexto determinístico retornado pelo adaptador mock de IA.";
  }

  async generateStructured<T>(req: AIStructuredRequest<T>): Promise<T> {
    const payload = buildMockPayload(req.schemaName);
    return req.parse(payload);
  }
}
