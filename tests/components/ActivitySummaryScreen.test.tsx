import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ActivitySummaryScreen } from "@/features/atividades/shared/ActivitySummaryScreen";

describe("ActivitySummaryScreen", () => {
  it("filtra apenas erros por padrão quando há erros e aciona refazer só os erros", () => {
    const onRetryErrors = vi.fn();
    render(
      <MemoryRouter>
        <ActivitySummaryScreen
          activityName="Quiz"
          materiaNome="Constitucional"
          nivel="iniciante"
          pontuacaoModo="sem_tempo"
          totalItens={2}
          totalAcertos={1}
          pontuacaoTotal={100}
          duracaoSegundos={75}
          previousAccuracyRate={40}
          encerramentoMotivo="concluido"
          reviewEntries={[
            {
              itemId: "q1",
              titulo: "Questão acertada",
              respostaUsuario: "A",
              gabarito: "A",
              acertou: true,
              pontosGanhos: 100,
            },
            {
              itemId: "q2",
              titulo: "Questão errada",
              respostaUsuario: "B",
              gabarito: "C",
              explicacao: "Explicação **importante**.",
              acertou: false,
              pontosGanhos: 0,
            },
          ]}
          onRetry={vi.fn()}
          onRetryErrors={onRetryErrors}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect(screen.getByText("+10% vs. anterior")).toBeInTheDocument();
    expect(screen.getByText("Questão errada")).toBeInTheDocument();
    expect(screen.queryByText("Questão acertada")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Refazer só os erros/i }));
    expect(onRetryErrors).toHaveBeenCalledTimes(1);
  });
});
