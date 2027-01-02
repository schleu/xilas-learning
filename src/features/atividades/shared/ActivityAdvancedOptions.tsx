import { useState } from "react";
import { ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import type { PriorizacaoModo } from "@/features/atividades/shared/activitySessionTypes";
import type { Assunto } from "@/types/database";

const QUANTIDADE_OPTIONS: Array<{ value: number | "todos"; label: string }> = [
  { value: 5, label: "5" },
  { value: 10, label: "10" },
  { value: 20, label: "20" },
  { value: 30, label: "30" },
  { value: "todos", label: "Todos" },
];

interface ActivityAdvancedOptionsProps {
  defaultOpen: boolean;
  assuntos: Assunto[];
  assuntoIds: string[];
  onAssuntoIdsChange?: (ids: string[]) => void;
  quantidade: number | "todos";
  onQuantidadeChange?: (q: number | "todos") => void;
  embaralhar: boolean;
  onEmbaralharChange?: (v: boolean) => void;
  embaralharAlternativas: boolean;
  onEmbaralharAlternativasChange?: (v: boolean) => void;
  showShuffleAlternatives: boolean;
  priorizar: PriorizacaoModo;
  onPriorizarChange?: (p: PriorizacaoModo) => void;
}

export function ActivityAdvancedOptions({
  defaultOpen,
  assuntos,
  assuntoIds,
  onAssuntoIdsChange,
  quantidade,
  onQuantidadeChange,
  embaralhar,
  onEmbaralharChange,
  embaralharAlternativas,
  onEmbaralharAlternativasChange,
  showShuffleAlternatives,
  priorizar,
  onPriorizarChange,
}: ActivityAdvancedOptionsProps) {
  const [open, setOpen] = useState(defaultOpen);

  const toggleAssuntoChip = (id: string) => {
    if (!onAssuntoIdsChange) return;
    if (assuntoIds.includes(id)) {
      onAssuntoIdsChange(assuntoIds.filter((x) => x !== id));
    } else {
      onAssuntoIdsChange([...assuntoIds, id]);
    }
  };

  return (
    <div className="rounded-lg border bg-muted/20">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Opções avançadas da sessão
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4" />
        ) : (
          <ChevronDown className="h-4 w-4" />
        )}
      </button>
      {open && (
        <div className="space-y-3 border-t p-3.5">
          <div className="grid gap-3 sm:grid-cols-3">
            {onQuantidadeChange && (
              <div className="space-y-1">
                <Label htmlFor="setup-qtd" className="text-xs">
                  Quantidade
                </Label>
                <NativeSelect
                  id="setup-qtd"
                  value={String(quantidade)}
                  onChange={(e) =>
                    onQuantidadeChange(
                      e.target.value === "todos"
                        ? "todos"
                        : Number(e.target.value),
                    )
                  }
                >
                  {QUANTIDADE_OPTIONS.map((opt) => (
                    <option key={String(opt.value)} value={String(opt.value)}>
                      {opt.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            )}

            {onEmbaralharChange && (
              <div className="space-y-1">
                <Label htmlFor="setup-ordem" className="text-xs">
                  Ordem
                </Label>
                <NativeSelect
                  id="setup-ordem"
                  value={embaralhar ? "aleatoria" : "cadastro"}
                  onChange={(e) =>
                    onEmbaralharChange(e.target.value === "aleatoria")
                  }
                >
                  <option value="aleatoria">Aleatória</option>
                  <option value="cadastro">Ordem de cadastro</option>
                </NativeSelect>
              </div>
            )}

            {onPriorizarChange && (
              <div className="space-y-1">
                <Label htmlFor="setup-priorizar" className="text-xs">
                  Priorizar
                </Label>
                <NativeSelect
                  id="setup-priorizar"
                  value={priorizar}
                  onChange={(e) =>
                    onPriorizarChange(e.target.value as PriorizacaoModo)
                  }
                >
                  <option value="nenhum">Nenhum</option>
                  <option value="nunca_vistos">Itens nunca vistos</option>
                  <option value="mais_errados">Itens mais errados</option>
                </NativeSelect>
              </div>
            )}
          </div>

          {showShuffleAlternatives && onEmbaralharAlternativasChange && (
            <div className="flex items-center justify-between gap-2 rounded-md border bg-background px-3 py-2">
              <div>
                <div className="text-xs font-medium">
                  Embaralhar alternativas
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Muda a ordem das opções sem alterar o gabarito original.
                </div>
              </div>
              <Switch
                checked={embaralharAlternativas}
                onCheckedChange={onEmbaralharAlternativasChange}
              />
            </div>
          )}

          {onAssuntoIdsChange && assuntos.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs">
                  Filtrar assuntos (vazio = todos)
                </Label>
                {assuntoIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onAssuntoIdsChange([])}
                    className="text-[11px] text-primary hover:underline cursor-pointer"
                  >
                    Limpar ({assuntoIds.length})
                  </button>
                )}
              </div>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                {assuntos.map((a) => {
                  const active = assuntoIds.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => toggleAssuntoChip(a.id)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors cursor-pointer ${
                        active
                          ? "border-primary bg-primary/10 text-primary font-medium"
                          : "text-muted-foreground hover:bg-accent"
                      }`}
                    >
                      {a.titulo}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
