import { normalizeNickname } from "./nickname";

export interface CanConfirmAccountDeletionParams {
  expectedNickname: string | null;
  confirmationText: string;
  password: string;
}

export function canConfirmAccountDeletion({
  expectedNickname,
  confirmationText,
  password,
}: CanConfirmAccountDeletionParams): boolean {
  if (!password.trim()) {
    return false;
  }

  if (expectedNickname?.trim()) {
    return (
      normalizeNickname(confirmationText) ===
      normalizeNickname(expectedNickname)
    );
  }

  return confirmationText.trim().toUpperCase() === "EXCLUIR";
}

export interface PerformDeleteAccountParams {
  isConfigured: boolean;
  password: string;
  deleteAccountRemote: (password: string) => Promise<unknown>;
  signOutLocal: () => Promise<void>;
  clearQueryCache: () => void;
}

export async function performDeleteAccount({
  isConfigured,
  password,
  deleteAccountRemote,
  signOutLocal,
  clearQueryCache,
}: PerformDeleteAccountParams): Promise<void> {
  if (!isConfigured) {
    throw new Error("Exclusão de conta indisponível no modo local.");
  }

  await deleteAccountRemote(password);
  await signOutLocal();
  clearQueryCache();
}
