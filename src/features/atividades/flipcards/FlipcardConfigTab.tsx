import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface FlipcardConfigTabProps {
  autoFlip: boolean;
  onAutoFlipChange: (v: boolean) => void;
  flipSeconds: number;
  onFlipSecondsChange: (v: number) => void;
}

export function FlipcardConfigTab({
  autoFlip,
  onAutoFlipChange,
  flipSeconds,
  onFlipSecondsChange,
}: FlipcardConfigTabProps) {
  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle className="text-base">Configuração do Giro Automático</CardTitle>
        <CardDescription>
          Defina se o cartão deve virar automaticamente para a resposta e após
          quantos segundos.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
          <div>
            <div className="text-sm font-medium">Ativar giro automático</div>
            <div className="text-xs text-muted-foreground">
              Quando ativo, o flipcard vira sozinho ao fim da contagem.
            </div>
          </div>
          <Switch checked={autoFlip} onCheckedChange={onAutoFlipChange} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="flip-seconds">Tempo do giro (segundos)</Label>
          <Input
            id="flip-seconds"
            type="number"
            min={3}
            max={60}
            value={flipSeconds}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              onFlipSecondsChange(
                Number.isFinite(parsed)
                  ? Math.max(3, Math.min(60, Math.round(parsed)))
                  : 8,
              );
            }}
          />
          <p className="text-xs text-muted-foreground">
            Valor entre 3 e 60 segundos (padrão: 8s).
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
