export interface SignOutClient {
  signOut: (options?: {
    scope?: "global" | "local" | "others";
  }) => Promise<{ error: unknown }>;
}

export interface PerformSignOutOptions {
  isConfigured: boolean;
  auth: SignOutClient;
  clearLocalSession: () => void;
}

export async function performSignOut({
  isConfigured,
  auth,
  clearLocalSession,
}: PerformSignOutOptions): Promise<void> {
  try {
    if (isConfigured) {
      const { error } = await auth.signOut();
      if (error) {
        await auth.signOut({ scope: "local" }).catch(() => {});
      }
    }
  } catch {
    if (isConfigured) {
      await auth.signOut({ scope: "local" }).catch(() => {});
    }
  } finally {
    clearLocalSession();
  }
}
