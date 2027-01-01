import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudyWorkspace } from "@/features/estudo/StudyWorkspace";
import { ALL_ATIVIDADE_TIPOS, type Assunto, type Materia } from "@/types/database";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("@/features/auth/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "u1" },
    signOut: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => ({
      update: () => ({ eq: vi.fn().mockResolvedValue({ error: null }) }),
      insert: () => ({
        select: () => ({
          single: vi.fn().mockResolvedValue({ data: { id: "a3" }, error: null }),
        }),
      }),
    }),
  },
}));

vi.mock("@/lib/edgeFunctions", () => ({
  generateActivityContent: vi.fn(),
  generateStudyContent: vi.fn(),
}));

const MATERIA: Materia = {
  id: "m1",
  user_id: "u1",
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
    user_id: "u1",
    titulo: "Princípios Fundamentais",
    descricao: "Arts. 1º a 4º",
    resumo: "Resumo inicial",
    conteudo_completo: "Conteúdo completo inicial",
    referencias: [],
    ordem: 0,
    created_at: "2027-01-01T00:00:00.000Z",
    updated_at: "2027-01-01T00:00:00.000Z",
  },
  {
    id: "a2",
    materia_id: "m1",
    user_id: "u1",
    titulo: "Direitos e Garantias Individuais",
    descricao: "Art. 5º",
    resumo: "Resumo 2",
    conteudo_completo: "Conteúdo 2",
    referencias: [],
    ordem: 1,
    created_at: "2027-01-01T00:00:00.000Z",
    updated_at: "2027-01-01T00:00:00.000Z",
  },
];

function renderWorkspace(onSelectAssunto = vi.fn()) {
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
          assuntos={ASSUNTOS}
          flashcards={[]}
          flipcards={[]}
          questoes={[]}
          enabledActivities={ALL_ATIVIDADE_TIPOS}
          selectedAssunto={ASSUNTOS[0]}
          onSelectAssunto={onSelectAssunto}
          getMateriaHref={(id) => `/estudo/${id}`}
          invalidateKeysOnAssuntoChange={[]}
          invalidateKeysOnActivityChange={[]}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return { onSelectAssunto };
}

describe("StudyWorkspace Lista do Conteúdo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.body.style.overflow = "";
  });

  it("recolhe e expande no desktop persistindo estado no localStorage", () => {
    renderWorkspace();

    const collapseBtn = screen.getByRole("button", {
      name: "Recolher lista do conteúdo",
    });
    expect(collapseBtn).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(collapseBtn);

    expect(
      localStorage.getItem("xilas_study_content_list_collapsed"),
    ).toBe("true");
    expect(
      screen.queryByRole("button", { name: "Recolher lista do conteúdo" }),
    ).not.toBeInTheDocument();

    const expandBtn = screen.getByRole("button", {
      name: "Expandir lista do conteúdo",
    });
    expect(expandBtn).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(expandBtn);

    expect(
      localStorage.getItem("xilas_study_content_list_collapsed"),
    ).toBe("false");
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
});
