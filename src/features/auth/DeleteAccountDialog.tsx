import { Loader2, Trash2 } from "lucide-react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

interface DeleteAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expectedNickname: string;
  confirmText: string;
  onConfirmTextChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  canConfirm: boolean;
  pending: boolean;
  onSubmit: (e: FormEvent) => void;
}

export function DeleteAccountDialog({
  open,
  onOpenChange,
  expectedNickname,
  confirmText,
  onConfirmTextChange,
  password,
  onPasswordChange,
  canConfirm,
  pending,
  onSubmit,
}: DeleteAccountDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Confirmar exclusão permanente</DialogTitle>
          <DialogDescription>
            Esta ação apaga sua conta e seus dados pessoais (progresso, sessões
            e histórico de pontuação). O catálogo compartilhado de concursos e
            estudos não é afetado.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="delete-confirm-text">
              Digite <strong>@{expectedNickname}</strong> para confirmar
            </Label>
            <Input
              id="delete-confirm-text"
              value={confirmText}
              onChange={(e) => onConfirmTextChange(e.target.value)}
              placeholder={`@${expectedNickname}`}
              disabled={pending}
              autoComplete="off"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="delete-confirm-password">Sua senha atual</Label>
            <PasswordInput
              id="delete-confirm-password"
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              placeholder="Informe sua senha"
              disabled={pending}
              autoComplete="current-password"
              required
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={!canConfirm || pending}
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Excluir permanentemente
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
