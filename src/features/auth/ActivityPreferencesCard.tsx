import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { ACTIVITY_CATALOG } from "@/lib/activityCatalog";
import type { AtividadeTipo } from "@/types/database";

interface ActivityPreferencesCardProps {
  enabledActivities: AtividadeTipo[];
  onToggle: (tipo: AtividadeTipo, checked: boolean) => void;
}

export function ActivityPreferencesCard({
  enabledActivities,
  onToggle,
}: ActivityPreferencesCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Atividades que desejo jogar</CardTitle>
        <CardDescription>
          Escolha quais atividades aparecem no Hub de Atividades e nos assuntos.
          Pelo menos 1 atividade deve permanecer ativa.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {ACTIVITY_CATALOG.map((item) => {
          const checked = enabledActivities.includes(item.tipo);
          return (
            <div
              key={item.tipo}
              className="flex items-center justify-between gap-4 rounded-lg border p-3"
            >
              <div>
                <div className="text-sm font-medium">{item.label}</div>
                <div className="text-xs text-muted-foreground">
                  {item.description}
                </div>
              </div>
              <Switch
                checked={checked}
                onCheckedChange={(val) => onToggle(item.tipo, val)}
                aria-label={`Habilitar ${item.label}`}
              />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
