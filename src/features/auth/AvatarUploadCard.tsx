import { useRef, useState, type ChangeEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { removeUserAvatar, uploadUserAvatar } from "@/data/profile";
import { queryKeys } from "@/data/queryKeys";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const AVATAR_SIZE = 256;

async function cropSquareWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;

  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas não suportado neste navegador.");

  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.86),
  );
  if (!blob) throw new Error("Não foi possível converter a imagem para WebP.");
  return blob;
}

interface AvatarUploadCardProps {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
}

export function AvatarUploadCard({
  userId,
  displayName,
  avatarUrl,
}: AvatarUploadCardProps) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Selecione um arquivo de imagem (PNG, JPG ou WebP).");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error("A imagem deve ter no máximo 2 MB.");
      return;
    }

    setBusy(true);
    try {
      const webpBlob = await cropSquareWebp(file);
      await uploadUserAvatar(userId, webpBlob);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.ranking.globalRoot }),
      ]);
      toast.success("Avatar atualizado!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao enviar avatar.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    try {
      await removeUserAvatar(userId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.ranking.globalRoot }),
      ]);
      toast.success("Avatar removido.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao remover avatar.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Foto de Perfil</CardTitle>
        <CardDescription>
          Envie uma imagem (máx. 2 MB). Ela será recortada automaticamente em
          formato quadrado (256×256 WebP).
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-4">
        <Avatar src={avatarUrl} name={displayName} seed={userId} size="lg" />
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleFileChange}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            Enviar foto
          </Button>
          {avatarUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={handleRemove}
            >
              <Trash2 className="h-4 w-4" />
              Remover
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
