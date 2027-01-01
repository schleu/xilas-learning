import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useActivityHotkeys } from "@/features/atividades/shared/useActivityHotkeys";

function Harness({
  enabled = true,
  onA,
  onSpace,
  onEsc,
}: {
  enabled?: boolean;
  onA: () => void;
  onSpace: () => void;
  onEsc: () => void;
}) {
  useActivityHotkeys(
    {
      a: onA,
      Space: onSpace,
      Escape: onEsc,
    },
    { enabled },
  );

  return (
    <div>
      <input aria-label="campo-texto" />
      <textarea aria-label="area-texto" />
      <button type="button">Foco</button>
    </div>
  );
}

describe("useActivityHotkeys", () => {
  it("dispara callbacks para teclas mapeadas", () => {
    const onA = vi.fn();
    const onSpace = vi.fn();
    const onEsc = vi.fn();

    render(<Harness onA={onA} onSpace={onSpace} onEsc={onEsc} />);

    fireEvent.keyDown(window, { key: "A" });
    fireEvent.keyDown(window, { key: " " });
    fireEvent.keyDown(window, { key: "Escape" });

    expect(onA).toHaveBeenCalledTimes(1);
    expect(onSpace).toHaveBeenCalledTimes(1);
    expect(onEsc).toHaveBeenCalledTimes(1);
  });

  it("ignora teclas quando foco esta em input ou textarea", () => {
    const onA = vi.fn();
    const onSpace = vi.fn();
    const onEsc = vi.fn();

    render(<Harness onA={onA} onSpace={onSpace} onEsc={onEsc} />);

    fireEvent.keyDown(screen.getByLabelText("campo-texto"), { key: "a" });
    fireEvent.keyDown(screen.getByLabelText("area-texto"), { key: " " });

    expect(onA).not.toHaveBeenCalled();
    expect(onSpace).not.toHaveBeenCalled();
  });

  it("nao dispara quando enabled=false", () => {
    const onA = vi.fn();
    const onSpace = vi.fn();
    const onEsc = vi.fn();

    render(
      <Harness enabled={false} onA={onA} onSpace={onSpace} onEsc={onEsc} />,
    );

    fireEvent.keyDown(window, { key: "a" });
    expect(onA).not.toHaveBeenCalled();
  });
});
