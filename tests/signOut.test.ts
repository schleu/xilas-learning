import { describe, expect, it, vi } from "vitest";
import { performSignOut } from "@/features/auth/signOut";

describe("Fluxo de Logout / Sair (SDD Spec 04 — CA-AUTH-01)", () => {
  it("limpa a sessão local sem chamar auth.signOut em modo local", async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    const clearLocalSession = vi.fn();

    await performSignOut({
      isConfigured: false,
      auth: { signOut },
      clearLocalSession,
    });

    expect(signOut).not.toHaveBeenCalled();
    expect(clearLocalSession).toHaveBeenCalledTimes(1);
  });

  it("chama auth.signOut() uma única vez em sucesso sem fallback", async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    const clearLocalSession = vi.fn();

    await performSignOut({
      isConfigured: true,
      auth: { signOut },
      clearLocalSession,
    });

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledWith();
    expect(clearLocalSession).toHaveBeenCalledTimes(1);
  });

  it("aciona fallback scope local quando auth.signOut() retorna erro", async () => {
    const signOut = vi
      .fn()
      .mockResolvedValueOnce({ error: new Error("Token inválido") })
      .mockResolvedValueOnce({ error: null });
    const clearLocalSession = vi.fn();

    await performSignOut({
      isConfigured: true,
      auth: { signOut },
      clearLocalSession,
    });

    expect(signOut).toHaveBeenCalledTimes(2);
    expect(signOut).toHaveBeenNthCalledWith(1);
    expect(signOut).toHaveBeenNthCalledWith(2, { scope: "local" });
    expect(clearLocalSession).toHaveBeenCalledTimes(1);
  });

  it("captura exceções e falha no fallback, garantindo limpeza local", async () => {
    const signOut = vi
      .fn()
      .mockRejectedValueOnce(new Error("Falha de rede"))
      .mockRejectedValueOnce(new Error("Falha no storage"));
    const clearLocalSession = vi.fn();

    await expect(
      performSignOut({
        isConfigured: true,
        auth: { signOut },
        clearLocalSession,
      }),
    ).resolves.toBeUndefined();

    expect(signOut).toHaveBeenCalledTimes(2);
    expect(signOut).toHaveBeenNthCalledWith(1);
    expect(signOut).toHaveBeenNthCalledWith(2, { scope: "local" });
    expect(clearLocalSession).toHaveBeenCalledTimes(1);
  });
});
