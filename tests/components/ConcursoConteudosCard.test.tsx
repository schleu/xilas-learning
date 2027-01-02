import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ConcursoConteudosCard } from "@/features/concursos/ConcursoConteudosCard";
import type {
  AssuntoMatchSource,
  ConteudoStudyMatch,
} from "@/features/concursos/conteudoMatcher";
import type { ConteudoProgramatico, Materia } from "@/types/database";

const MATERIA: Materia = {
  id: "m-cb",
  concurso_id: "c-bnb",
  nome: "Conhecimentos Bancários",
  descricao: null,
  cor: "#ef4444",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const ASSUNTOS: AssuntoMatchSource[] = [
  {
    id: "a1",
    materia_id: "m-cb",
    codigo: "cb-01",
    titulo: "Sistema Financeiro Nacional (SFN, CMN, BACEN e bancos federais)",
    descricao: "**Itens 1, 1.1, 1.2 e 1.3**",
    ordem: 0,
    created_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "a2",
    materia_id: "m-cb",
    codigo: "cb-02",
    titulo: "Cadastro de pessoas físicas e jurídicas (itens 2.1–2.2.4)",
    descricao: "",
    ordem: 1,
    created_at: "2026-01-01T00:00:00Z",
  },
];

const CONTEUDO_MATCHED: ConteudoProgramatico = {
  id: "cp-1",
  concurso_id: "c-bnb",
  tipo: "geral",
  titulo: "Conhecimentos Bancários",
  descricao:
    "1. Sistema Financeiro Nacional (1.1–1.3); 2. Operações de Crédito (2.1 cadastro; 2.2 fundamentos)",
  materia_id: "m-cb",
  ordem: 0,
  created_at: "2026-01-01T00:00:00Z",
};

const CONTEUDO_UNMATCHED: ConteudoProgramatico = {
  id: "cp-2",
  concurso_id: "c-bnb",
  tipo: "geral",
  titulo: "Língua Inglesa",
  descricao: "12 questões, peso 1, pontuação máxima 12",
  materia_id: null,
  ordem: 1,
  created_at: "2026-01-01T00:00:00Z",
};

describe("ConcursoConteudosCard", () => {
  it("renders structured topics, progress badge, study links, and expandable assuntos", () => {
    const onToggle = vi.fn();
    const matchByConteudoId = new Map<
      string,
      ConteudoStudyMatch<AssuntoMatchSource>
    >([
      [
        "cp-1",
        { source: "direct", materia: MATERIA, assuntos: ASSUNTOS },
      ],
      ["cp-2", { source: "none", materia: null, assuntos: [] }],
    ]);

    render(
      <MemoryRouter>
        <ConcursoConteudosCard
          concursoSlug="bnb-analista"
          conteudos={[CONTEUDO_MATCHED, CONTEUDO_UNMATCHED]}
          matchByConteudoId={matchByConteudoId}
          materiaSlugMap={new Map([["m-cb", "conhecimentos-bancarios"]])}
          workspaceAssuntoSlugMap={
            new Map([
              ["a1", "sistema-financeiro-nacional"],
              ["a2", "cadastro-pf-pj"],
            ])
          }
          concluidoByConteudoId={new Map([["cp-2", true]])}
          onToggleConcluido={onToggle}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("1/2 concluídos")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("2.1 cadastro")).toBeInTheDocument();
    expect(screen.getByText("2.2 fundamentos")).toBeInTheDocument();
    expect(
      screen.getByText("12 questões, peso 1, pontuação máxima 12"),
    ).toBeInTheDocument();

    const studyLinks = screen.getAllByRole("link", { name: /^Estudar/ });
    expect(studyLinks.length).toBeGreaterThanOrEqual(2);
    expect(studyLinks[0]).toHaveAttribute(
      "href",
      "/concursos/bnb-analista/estudar/sistema-financeiro-nacional",
    );

    const expandBtn = screen.getByRole("button", {
      name: /Assuntos para estudar \(2\)/i,
    });
    expect(expandBtn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(expandBtn);
    expect(expandBtn).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("link", { name: /cb-02.*Cadastro de pessoas/i }),
    ).toHaveAttribute(
      "href",
      "/concursos/bnb-analista/estudar/cadastro-pf-pj",
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: 'Marcar "Conhecimentos Bancários" como concluído',
      }),
    );
    expect(onToggle).toHaveBeenCalledWith("cp-1", true);
  });

  it("omits study button and assuntos panel for unmatched conteudos", () => {
    const matchByConteudoId = new Map<
      string,
      ConteudoStudyMatch<AssuntoMatchSource>
    >([["cp-2", { source: "none", materia: null, assuntos: [] }]]);

    render(
      <MemoryRouter>
        <ConcursoConteudosCard
          concursoSlug="bnb-analista"
          conteudos={[CONTEUDO_UNMATCHED]}
          matchByConteudoId={matchByConteudoId}
          materiaSlugMap={new Map()}
          workspaceAssuntoSlugMap={new Map()}
          concluidoByConteudoId={new Map()}
        />
      </MemoryRouter>,
    );

    expect(
      screen.queryByRole("link", { name: /Estudar/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Assuntos para estudar/i }),
    ).not.toBeInTheDocument();
  });
});
