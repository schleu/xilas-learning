import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudyWorkspace } from "@/features/estudo/StudyWorkspace";
import {
  ALL_ATIVIDADE_TIPOS,
  type Assunto,
  type Materia,
} from "@/types/database";

const MATERIA: Materia = {
  id: "m1",
  concurso_id: null,
  nome: "Direito Constitucional",
  descricao: null,
  cor: "#2563eb",
  created_at: "2027-01-01T00:00:00.000Z",
  updated_at: "2027-01-01T00:00:00.000Z",
};

const ASSUNTOS: Assunto[] = [
  {
    id: "a1",
    materia_id: "m1",
    titulo: "Princípios Fundamentais",
    descricao: "Arts. 1º a 4º",
    resumo: "Resumo inicial",
    conteudo_completo: "Era uma vez um princípio fundamental [1].",
    referencias: [
      {
        titulo: "Livro de história da princesa",
        tipo: "livro",
        autor_ou_orgao: "Editora Real",
        url: "https://example.com/livro",
      },
    ],
    videos: [
      {
        titulo: "Aula completa sobre Princípios",
        canal: "Canal Constitucional",
        duracao: "15:30",
        url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      },
    ],
    ordem: 0,
    created_at: "2027-01-01T00:00:00.000Z",
    updated_at: "2027-01-01T00:00:00.000Z",
  },
  {
    id: "a2",
    materia_id: "m1",
    titulo: "Direitos e Garantias Individuais",
    descricao: "Art. 5º",
    resumo: "Resumo 2",
    conteudo_completo: "Conteúdo 2",
    referencias: [],
    videos: [],
    ordem: 1,
    created_at: "2027-01-01T00:00:00.000Z",
    updated_at: "2027-01-01T00:00:00.000Z",
  },
];

function renderWorkspace({
  onSelectAssunto = vi.fn(),
  catalogMateriaIds,
  selectedAssunto = ASSUNTOS[0],
  estudadoByAssuntoId,
  onToggleAssuntoEstudado,
}: {
  onSelectAssunto?: (id: string) => void;
  catalogMateriaIds?: ReadonlySet<string>;
  selectedAssunto?: Assunto;
  estudadoByAssuntoId?: ReadonlyMap<string, boolean>;
  onToggleAssuntoEstudado?: (id: string, nextValue: boolean) => void;
} = {}) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <StudyWorkspace
          backTo="/estudo"
          backLabel="Voltar"
          title="Estudar Constitucional"
          materias={[MATERIA]}
          catalogMateriaIds={catalogMateriaIds}
          assuntos={ASSUNTOS}
          flashcards={[]}
          flipcards={[]}
          questoes={[]}
          enabledActivities={ALL_ATIVIDADE_TIPOS}
          selectedAssunto={selectedAssunto}
          onSelectAssunto={onSelectAssunto}
          getMateriaHref={(id) => `/estudo/${id}`}
          estudadoByAssuntoId={estudadoByAssuntoId}
          onToggleAssuntoEstudado={onToggleAssuntoEstudado}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return { onSelectAssunto };
}

describe("StudyWorkspace (modo estudante + Lista do Conteúdo)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.body.style.overflow = "";
  });

  it("nao exibe controles de edicao ou geracao com IA", () => {
    renderWorkspace();

    expect(
      screen.queryByRole("button", { name: /Editar/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Gerar com IA/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Novo assunto/i }),
    ).not.toBeInTheDocument();
  });

  it("recolhe e expande no desktop persistindo estado no localStorage", () => {
    renderWorkspace();

    const collapseBtn = screen.getByRole("button", {
      name: "Recolher lista do conteúdo",
    });
    expect(collapseBtn).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(collapseBtn);

    expect(localStorage.getItem("xilas_study_content_list_collapsed")).toBe(
      "true",
    );
    expect(
      screen.queryByRole("button", { name: "Recolher lista do conteúdo" }),
    ).not.toBeInTheDocument();

    const expandBtn = screen.getByRole("button", {
      name: "Expandir lista do conteúdo",
    });
    expect(expandBtn).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(expandBtn);

    expect(localStorage.getItem("xilas_study_content_list_collapsed")).toBe(
      "false",
    );
    expect(
      screen.getByRole("button", { name: "Recolher lista do conteúdo" }),
    ).toBeInTheDocument();
  });

  it("abre em tela inteira no mobile, seleciona assunto fechando e bloqueia/restaura scroll", () => {
    const { onSelectAssunto } = renderWorkspace();

    const mobileTrigger = screen
      .getAllByRole("button", { name: /Lista do Conteúdo/i })
      .find(
        (el) => el.getAttribute("aria-controls") === "study-content-list-panel",
      );
    expect(mobileTrigger).toBeDefined();
    expect(mobileTrigger).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(mobileTrigger!);

    const dialog = screen.getByRole("dialog", { name: "Lista do Conteúdo" });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveClass("fixed", "inset-0", "h-dvh", "w-full");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(document.body.style.overflow).toBe("hidden");

    const assuntoBtn = within(dialog).getByRole("button", {
      name: /Direitos e Garantias Individuais/i,
    });
    fireEvent.click(assuntoBtn);

    expect(onSelectAssunto).toHaveBeenCalledWith("a2");
    expect(
      screen.queryByRole("dialog", { name: "Lista do Conteúdo" }),
    ).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("fecha o painel mobile ao pressionar Escape ou clicar no botao fechar", () => {
    renderWorkspace();

    const getMobileTrigger = () =>
      screen
        .getAllByRole("button", { name: /Lista do Conteúdo/i })
        .find(
          (el) =>
            el.getAttribute("aria-controls") === "study-content-list-panel",
        )!;

    fireEvent.click(getMobileTrigger());
    expect(
      screen.getByRole("dialog", { name: "Lista do Conteúdo" }),
    ).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(window, { key: "Escape" });

    expect(
      screen.queryByRole("dialog", { name: "Lista do Conteúdo" }),
    ).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");

    fireEvent.click(getMobileTrigger());
    const dialog = screen.getByRole("dialog", { name: "Lista do Conteúdo" });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Fechar lista do conteúdo" }),
    );

    expect(
      screen.queryByRole("dialog", { name: "Lista do Conteúdo" }),
    ).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("exibe o badge Catálogo apenas para matérias em catalogMateriaIds", () => {
    const { unmount } = render(
      <QueryClientProvider
        client={
          new QueryClient({
            defaultOptions: {
              queries: { retry: false },
              mutations: { retry: false },
            },
          })
        }
      >
        <MemoryRouter>
          <StudyWorkspace
            backTo="/estudo"
            backLabel="Voltar"
            title="Estudar Constitucional"
            materias={[MATERIA]}
            catalogMateriaIds={new Set(["m1"])}
            assuntos={ASSUNTOS}
            flashcards={[]}
            flipcards={[]}
            questoes={[]}
            enabledActivities={ALL_ATIVIDADE_TIPOS}
            selectedAssunto={ASSUNTOS[0]}
            onSelectAssunto={vi.fn()}
            getMateriaHref={(id) => `/estudo/${id}`}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText("Catálogo")).toBeInTheDocument();
    unmount();

    renderWorkspace();
    expect(screen.queryByText("Catálogo")).not.toBeInTheDocument();
  });

  it("marca o assunto como estudado e avança para o próximo da fila", () => {
    const onSelectAssunto = vi.fn();
    const onToggleAssuntoEstudado = vi.fn();

    renderWorkspace({
      onSelectAssunto,
      onToggleAssuntoEstudado,
      selectedAssunto: ASSUNTOS[0],
      estudadoByAssuntoId: new Map(),
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Estudei e ir para o próximo/i }),
    );
    expect(onToggleAssuntoEstudado).toHaveBeenCalledWith("a1", true);
    expect(onSelectAssunto).toHaveBeenCalledWith("a2");
  });

  it("permite desmarcar assunto já estudado e exibe 'Marcar como estudado' no último", () => {
    const onSelectAssunto = vi.fn();
    const onToggleAssuntoEstudado = vi.fn();

    const { unmount } = render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MemoryRouter>
          <StudyWorkspace
            backTo="/estudo"
            backLabel="Voltar"
            title="Estudar Constitucional"
            materias={[MATERIA]}
            assuntos={ASSUNTOS}
            flashcards={[]}
            flipcards={[]}
            questoes={[]}
            enabledActivities={ALL_ATIVIDADE_TIPOS}
            selectedAssunto={ASSUNTOS[0]}
            onSelectAssunto={onSelectAssunto}
            getMateriaHref={(id) => `/estudo/${id}`}
            estudadoByAssuntoId={new Map([["a1", true]])}
            onToggleAssuntoEstudado={onToggleAssuntoEstudado}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const studiedBtn = screen.getByRole("button", { name: "Estudado" });
    fireEvent.click(studiedBtn);
    expect(onToggleAssuntoEstudado).toHaveBeenCalledWith("a1", false);

    fireEvent.click(screen.getByRole("button", { name: /Próximo assunto/i }));
    expect(onSelectAssunto).toHaveBeenCalledWith("a2");
    unmount();

    renderWorkspace({
      selectedAssunto: ASSUNTOS[1],
      estudadoByAssuntoId: new Map(),
      onToggleAssuntoEstudado,
    });
    expect(
      screen.getByRole("button", { name: /Marcar como estudado/i }),
    ).toBeInTheDocument();
  });

  it("exibe aba de vídeos fechados por padrão e abre embed do YouTube ao clicar", async () => {
    renderWorkspace();

    fireEvent.mouseDown(screen.getByRole("tab", { name: /Vídeos/i }));
    fireEvent.click(screen.getByRole("tab", { name: /Vídeos/i }));

    expect(
      screen.getByText("Aula completa sobre Princípios"),
    ).toBeInTheDocument();
    expect(screen.getByText("Canal Constitucional")).toBeInTheDocument();
    expect(screen.getByText("15:30")).toBeInTheDocument();
    expect(
      document.querySelector("iframe"),
    ).not.toBeInTheDocument();

    const toggleBtn = screen.getByRole("button", {
      name: /Aula completa sobre Princípios/i,
    });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");

    const iframe = document.querySelector("iframe");
    expect(iframe).toBeInTheDocument();
    expect(iframe).toHaveAttribute(
      "src",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0",
    );

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelector("iframe")).not.toBeInTheDocument();
  });

  it("exibe citação sobrescrita com tooltip e abre a aba de referências em destaque ao clicar", () => {
    renderWorkspace();

    fireEvent.mouseDown(
      screen.getByRole("tab", { name: /Conteúdo completo/i }),
    );
    fireEvent.click(screen.getByRole("tab", { name: /Conteúdo completo/i }));

    const citationBtn = screen.getByRole("button", {
      name: "Ver referência 1: Livro de história da princesa",
    });
    expect(citationBtn).toHaveTextContent("¹");
    expect(
      within(citationBtn.parentElement!).getByRole("tooltip"),
    ).toHaveTextContent("1. Livro de história da princesa — Editora Real");

    fireEvent.click(citationBtn);

    const refTab = screen.getByRole("tab", {
      name: /Referência do conteúdo/i,
    });
    expect(refTab).toHaveAttribute("data-state", "active");
    expect(screen.getByText("Em destaque")).toBeInTheDocument();
    expect(document.getElementById("study-ref-1")).toHaveAttribute(
      "data-highlighted",
      "true",
    );
  });
});
