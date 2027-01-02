import { useEffect } from "react";
import { toast } from "sonner";
import { saveCompletedSession } from "@/data/sessions";
import { usePostSessionInvalidation } from "@/features/atividades/shared/usePostSessionInvalidation";
import { useAuth } from "@/features/auth/AuthContext";
import { flushPendingSessions } from "@/lib/pendingSessions";

export function PendingSessionsSync() {
  const { user } = useAuth();
  const invalidateAfterSave = usePostSessionInvalidation();

  useEffect(() => {
    if (!user?.id) return;

    const runSync = async () => {
      const { synced } = await flushPendingSessions(saveCompletedSession);
      if (synced > 0) {
        invalidateAfterSave();
        toast.success(
          synced === 1
            ? "1 sessão pendente foi sincronizada!"
            : `${synced} sessões pendentes foram sincronizadas!`,
        );
      }
    };

    void runSync();
    window.addEventListener("online", runSync);
    return () => window.removeEventListener("online", runSync);
  }, [invalidateAfterSave, user?.id]);

  return null;
}
