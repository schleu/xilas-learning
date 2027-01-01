import { describe, expect, it, vi } from "vitest";
import {
  canConfirmAccountDeletion,
  performDeleteAccount,
} from "@/features/auth/deleteAccount";

describe("Exclusão de conta pela UI", () => {
  describe("canConfirmAccountDeletion", () => {
    it("aceita nickname exato com senha preenchida", () => {
      expect(
        canConfirmAccountDeletion({
          expectedNickname: "danilo",
          confirmationText: "danilo",
          password: "secret",
        }),
      ).toBe(true);
    });

    it("aceita nickname com @ e maiúsculas/espaços", () => {
      expect(
        canConfirmAccountDeletion({
          expectedNickname: "danilo.s",
          confirmationText: "  @Danilo.S  ",
          password: "secret",
        }),
      ).toBe(true);
    });

    it("rejeita quando nickname diverge", () => {
      expect(
        canConfirmAccountDeletion({
          expectedNickname: "danilo",
          confirmationText: "outro",
          password: "secret",
        }),
      ).toBe(false);
    });

    it("rejeita quando senha está vazia ou só com espaços", () => {
      expect(
        canConfirmAccountDeletion({
          expectedNickname: "danilo",
          confirmationText: "danilo",
          password: "   ",
        }),
      ).toBe(false);
    });

    it("exige EXCLUIR como fallback quando não há nickname", () => {
      expect(
        canConfirmAccountDeletion({
          expectedNickname: null,
          confirmationText: "excluir",
          password: "secret",
        }),
      ).toBe(true);
      expect(
        canConfirmAccountDeletion({
          expectedNickname: null,
          confirmationText: "apagar",
          password: "secret",
        }),
      ).toBe(false);
    });
  });

  describe("performDeleteAccount", () => {
    it("rejeita em modo local sem chamar funções remotas ou logout", async () => {
      const deleteAccountRemote = vi.fn();
      const signOutLocal = vi.fn();
      const clearQueryCache = vi.fn();

      await expect(
        performDeleteAccount({
          isConfigured: false,
          password: "secret",
          deleteAccountRemote,
          signOutLocal,
          clearQueryCache,
        }),
      ).rejects.toThrow("Exclusão de conta indisponível no modo local.");

      expect(deleteAccountRemote).not.toHaveBeenCalled();
      expect(signOutLocal).not.toHaveBeenCalled();
      expect(clearQueryCache).not.toHaveBeenCalled();
    });

    it("executa remoto -> signOut -> clearQueryCache em ordem no sucesso", async () => {
      const calls: string[] = [];
      const deleteAccountRemote = vi.fn(async () => {
        calls.push("remote");
      });
      const signOutLocal = vi.fn(async () => {
        calls.push("signOut");
      });
      const clearQueryCache = vi.fn(() => {
        calls.push("clearCache");
      });

      await performDeleteAccount({
        isConfigured: true,
        password: "secret",
        deleteAccountRemote,
        signOutLocal,
        clearQueryCache,
      });

      expect(deleteAccountRemote).toHaveBeenCalledWith("secret");
      expect(calls).toEqual(["remote", "signOut", "clearCache"]);
    });

    it("propaga erro e não desloga quando a exclusão remota falha", async () => {
      const deleteAccountRemote = vi
        .fn()
        .mockRejectedValue(new Error("Senha incorreta."));
      const signOutLocal = vi.fn();
      const clearQueryCache = vi.fn();

      await expect(
        performDeleteAccount({
          isConfigured: true,
          password: "wrong",
          deleteAccountRemote,
          signOutLocal,
          clearQueryCache,
        }),
      ).rejects.toThrow("Senha incorreta.");

      expect(signOutLocal).not.toHaveBeenCalled();
      expect(clearQueryCache).not.toHaveBeenCalled();
    });
  });
});
