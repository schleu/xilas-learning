import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout/AppShell";

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/features/auth/AuthContext", () => ({
  useAuth: () => ({
    user: null,
    signOut: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@/data/auth", () => ({
  isSupabaseConfigured: false,
}));

vi.mock("@/hooks/usePageTitle", () => ({
  RouteTitle: () => null,
  usePageTitle: () => {},
}));

vi.mock("@/components/layout/PendingSessionsSync", () => ({
  PendingSessionsSync: () => null,
}));

vi.mock("@/hooks/useUserProfile", () => ({
  useUserProfile: () => ({ data: undefined }),
  useEnabledActivities: () => [
    "flashcard",
    "flipcard",
    "quiz",
    "quiz_escrito",
    "simulado",
  ],
  useFocusModeAuto: () => true,
}));

function renderAppShell() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/"]}>
        <AppShell />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("AppShell mobile menu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.body.style.overflow = "";
    localStorage.clear();
  });

  it("abre em tela inteira, bloqueia scroll do body e fecha pelo botao fechar", () => {
    renderAppShell();

    const openBtn = screen.getByRole("button", { name: "Abrir menu" });
    expect(openBtn).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("dialog", { name: "Menu principal" }),
    ).not.toBeInTheDocument();

    fireEvent.click(openBtn);

    const dialog = screen.getByRole("dialog", { name: "Menu principal" });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveClass("fixed", "inset-0", "h-dvh", "w-full");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(document.body.style.overflow).toBe("hidden");

    const closeBtn = within(dialog).getByRole("button", {
      name: "Fechar menu",
    });
    fireEvent.click(closeBtn);

    expect(
      screen.queryByRole("dialog", { name: "Menu principal" }),
    ).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("fecha ao pressionar Escape e restaura o scroll do body", () => {
    renderAppShell();

    fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
    expect(
      screen.getByRole("dialog", { name: "Menu principal" }),
    ).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");

    fireEvent.keyDown(window, { key: "Escape" });

    expect(
      screen.queryByRole("dialog", { name: "Menu principal" }),
    ).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("fecha ao clicar em um link de navegacao dentro do menu mobile", () => {
    renderAppShell();

    fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
    const dialog = screen.getByRole("dialog", { name: "Menu principal" });

    const concursosLink = within(dialog).getByRole("link", {
      name: "Concursos",
    });
    fireEvent.click(concursosLink);

    expect(
      screen.queryByRole("dialog", { name: "Menu principal" }),
    ).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });
});
