import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConcursosPage } from "@/features/concursos/ConcursosPage";
import type { Concurso } from "@/types/database";

const mockSelectOrder = vi.fn();
const mockUpdateEq = vi.fn();
const mockDeleteEq = vi.fn();

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => {
      if (table !== "concursos") {
        throw new Error(`Unexpected table: ${table}`);
      }
      return {
        select: () => ({
          order: () => mockSelectOrder(),
        }),
        update: (payload: unknown) => ({
          eq: (col: string, val: string) => mockUpdateEq(payload, col, val),
        }),
        delete: () => ({
          eq: (col: string, val: string) => mockDeleteEq(col, val),
        }),
      };
    },
  },
}));

const BASE_CONCURSO: Concurso = {
  id: "c1",
  user_id: "u1",
  titulo: "Concurso Banco Teste",
  descricao: "Descrição teste",
  valor: null,
  data_prova: null,
  horario_prova: null,
  tempo_prova: null,
  data_inscricao_inicio: null,
  data_inscricao_fim: null,
  inscricao_feita: false,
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

describe("ConcursosPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exibe fallback '-' para Prova, Inscricao, Edital e Valor ausentes e botoes so com icones", async () => {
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
    expect(screen.getByRole("link", { name: "Editar" })).toHaveAttribute(
      "href",
      "/concursos/concurso-banco-teste/editar",
    );
    expect(screen.getByRole("button", { name: "Excluir" })).toBeInTheDocument();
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

  it("bloqueia o botao 'Marcar inscrito' ate a conclusao da atualizacao e invalida queries", async () => {
    let resolveUpdate!: (v: { error: null }) => void;
    mockSelectOrder.mockResolvedValue({ data: [BASE_CONCURSO], error: null });
    mockUpdateEq.mockImplementation(
      () =>
        new Promise<{ error: null }>((resolve) => {
          resolveUpdate = resolve;
        }),
    );

    renderPage();

    const btn = await screen.findByRole("button", { name: "Marcar inscrito" });
    expect(btn).toBeEnabled();

    fireEvent.click(btn);
    // Segundo clique imediato não deve disparar nova chamada
    fireEvent.click(btn);

    await waitFor(() => {
      expect(btn).toBeDisabled();
    });
    expect(mockUpdateEq).toHaveBeenCalledTimes(1);

    // Após concluir, o botão é desbloqueado
    mockSelectOrder.mockResolvedValue({
      data: [{ ...BASE_CONCURSO, inscricao_feita: true }],
      error: null,
    });
    resolveUpdate({ error: null });

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Inscrição feita" }),
      ).toBeEnabled();
    });
  });
});
