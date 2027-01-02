import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { QueryState } from "@/components/feedback/QueryState";

describe("QueryState", () => {
  it("exibe skeleton durante loading e botao de retry no erro", () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <QueryState
        isLoading
        isError={false}
        skeleton={<div>Carregando...</div>}
      >
        <div>Conteúdo</div>
      </QueryState>,
    );
    expect(screen.getByText("Carregando...")).toBeInTheDocument();

    rerender(
      <QueryState
        isLoading={false}
        isError
        error={new Error("Falha de rede")}
        onRetry={onRetry}
        skeleton={<div>Carregando...</div>}
      >
        <div>Conteúdo</div>
      </QueryState>,
    );
    expect(screen.getByText("Falha de rede")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("exibe empty state quando isEmpty=true", () => {
    render(
      <QueryState
        isLoading={false}
        isError={false}
        isEmpty
        emptyTitle="Lista vazia"
        skeleton={<div>Carregando...</div>}
      >
        <div>Conteúdo</div>
      </QueryState>,
    );
    expect(screen.getByText("Lista vazia")).toBeInTheDocument();
  });
});
