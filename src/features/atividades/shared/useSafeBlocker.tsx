import { useContext, useEffect } from "react";
import { UNSAFE_DataRouterContext, useBlocker } from "react-router-dom";
import { useConfirm } from "@/components/ui/confirm-dialog";

function InnerDataRouterBlocker({
  when,
  message,
  onConfirmLeave,
}: {
  when: boolean;
  message: string;
  onConfirmLeave?: () => void;
}) {
  const confirm = useConfirm();
  const blocker = useBlocker(when);

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    let active = true;
    void confirm({
      title: "Encerrar sessão agora?",
      description: message,
      confirmLabel: "Encerrar e sair",
      cancelLabel: "Continuar estudando",
      variant: "destructive",
    }).then((ok) => {
      if (!active) return;
      if (ok) {
        onConfirmLeave?.();
        blocker.proceed();
      } else {
        blocker.reset();
      }
    });
    return () => {
      active = false;
    };
  }, [blocker, confirm, message, onConfirmLeave]);

  return null;
}

export function ActivityLeaveGuard({
  when,
  message = "Suas respostas registradas até aqui serão mantidas se você confirmar.",
  onConfirmLeave,
}: {
  when: boolean;
  message?: string;
  onConfirmLeave?: () => void;
}) {
  const dataRouterCtx = useContext(UNSAFE_DataRouterContext);

  useEffect(() => {
    if (!when) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = message;
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [when, message]);

  if (!dataRouterCtx) return null;

  return (
    <InnerDataRouterBlocker
      when={when}
      message={message}
      onConfirmLeave={onConfirmLeave}
    />
  );
}
