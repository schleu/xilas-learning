import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConcursosPage } from "@/features/concursos/ConcursosPage";
import type { Concurso } from "@/types/database";

const mockSelectOrder = vi.fn();
const mockUserConcursosEq = vi.fn();
const mockUserConcursosUpsert = vi.fn();

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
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
    from: (table: string) => {
      if (table === "concursos") {
        return {
          select: () => ({
            order: () => mockSelectOrder(),
          }),
        };
      }
      if (table === "user_concursos") {
        return {
          select: () => ({
            eq: (col: string, val: string) => mockUserConcursosEq(col, val),
          }),
          upsert: (payload: unknown, options: unknown) =>
            mockUserConcursosUpsert(payload, options),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    },
  },
}));

const BASE_CONCURSO: Concurso = {
  id: "c1",
  titulo: "Concurso Banco Teste",
  descricao: "Descrição teste",
  valor: null,
  data_prova: null,
  horario_prova: null,
  tempo_prova: null,
  data_inscricao_inicio: null,
  data_inscricao_fim: null,
  edital_url: null,
  edital_resumo: null,
  criterios_desempate: null,
  banca_examinadora: "FCC",
  source_url: null,
  scraped_metadata: null,
  created_at: "2027-01-01T00:00:00.000Z",
  updated_at: "2027-01-01T00:00:00.000Z",
};

function renderPage() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ConcursosPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ConcursosPage (catálogo geral somente leitura)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUserConcursosEq.mockResolvedValue({ data: [], error: null });
  });

  it("exibe fallback '-' e apenas acoes de estudante (sem criar/editar/excluir)", async () => {
    mockSelectOrder.mockResolvedValue({ data: [BASE_CONCURSO], error: null });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Concurso Banco Teste")).toBeInTheDocument();
    });

    const dashes = screen.getAllByText("-");
    expect(dashes.length).toBeGreaterThanOrEqual(4);

    expect(
      screen.getByRole("button", { name: "Marcar inscrito" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Visualizar" })).toHaveAttribute(
      "href",
      "/concursos/concurso-banco-teste",
    );
    expect(screen.getByRole("link", { name: "Estudar" })).toHaveAttribute(
      "href",
      "/concursos/concurso-banco-teste/estudar",
    );

    expect(
      screen.queryByRole("link", { name: "Editar" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Excluir" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Adicionar Concurso/i }),
    ).not.toBeInTheDocument();
  });

  it("exibe link 'Ver edital', data e valor formatados quando informados", async () => {
    mockSelectOrder.mockResolvedValue({
      data: [
        {
          ...BASE_CONCURSO,
          data_prova: "2027-05-10",
          data_inscricao_fim: "2027-03-20",
          edital_url: "https://exemplo.com/edital.pdf",
          valor: 120.5,
        },
      ],
      error: null,
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("10/05/2027")).toBeInTheDocument();
    });
    expect(screen.getByText("20/03/2027")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ver edital/i })).toHaveAttribute(
      "href",
      "https://exemplo.com/edital.pdf",
    );
    expect(screen.getAllByText(/120,50/).length).toBeGreaterThanOrEqual(1);
  });

  it("bloqueia o botao 'Marcar inscrito' e persiste em user_concursos", async () => {
    let resolveUpsert!: (v: { error: null }) => void;
    mockSelectOrder.mockResolvedValue({ data: [BASE_CONCURSO], error: null });
    mockUserConcursosUpsert.mockImplementation(
      () =>
        new Promise<{ error: null }>((resolve) => {
          resolveUpsert = resolve;
        }),
    );

    renderPage();

    const btn = await screen.findByRole("button", { name: "Marcar inscrito" });
    expect(btn).toBeEnabled();

    fireEvent.click(btn);
    fireEvent.click(btn);

    await waitFor(() => {
      expect(btn).toBeDisabled();
    });
    expect(mockUserConcursosUpsert).toHaveBeenCalledTimes(1);
    expect(mockUserConcursosUpsert).toHaveBeenCalledWith(
      { user_id: "u1", concurso_id: "c1", inscricao_feita: true },
      { onConflict: "user_id,concurso_id" },
    );

    mockUserConcursosEq.mockResolvedValue({
      data: [{ user_id: "u1", concurso_id: "c1", inscricao_feita: true }],
      error: null,
    });
    resolveUpsert({ error: null });

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Inscrição feita" }),
      ).toBeEnabled();
    });
  });

  it("exibe badge 'Rumor' para concursos sem edital com status rumor", async () => {
    mockSelectOrder.mockResolvedValue({
      data: [{ ...BASE_CONCURSO, id: "c-rumor", titulo: "SERPRO TI", status: "rumor" }],
      error: null,
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("SERPRO TI")).toBeInTheDocument();
    });
    expect(screen.getByText("Rumor")).toBeInTheDocument();
  });

  it("oculta concursos arquivados por padrao e exibe ao clicar na aba Arquivados", async () => {
    mockSelectOrder.mockResolvedValue({
      data: [
        { ...BASE_CONCURSO, id: "c-ativo", titulo: "Concurso Ativo" },
        {
          ...BASE_CONCURSO,
          id: "c-arq",
          titulo: "Concurso Base Prova 2024",
          status: "arquivado",
        },
      ],
      error: null,
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Concurso Ativo")).toBeInTheDocument();
    });
    expect(
      screen.queryByText("Concurso Base Prova 2024"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Arquivados \(1\)/i }));

    await waitFor(() => {
      expect(screen.getByText("Concurso Base Prova 2024")).toBeInTheDocument();
    });
    expect(screen.getByText("Arquivado")).toBeInTheDocument();
  });
});
