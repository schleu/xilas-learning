import { ChevronLeft, ChevronRight, Flag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getQuestaoOptions } from "@/features/atividades/shared/questaoOptions";
import type { Questao, QuizOpcao } from "@/types/database";

interface SimuladoRunnerProps {
  questions: Questao[];
  currentIndex: number;
  selectedMap: Record<string, QuizOpcao>;
  onSelect: (question: Questao, option: QuizOpcao) => void;
  onPrev: () => void;
  onNext: () => void;
  onJump: (idx: number) => void;
  onFinish: () => void;
}

export function SimuladoRunner({
  questions,
  currentIndex,
  selectedMap,
  onSelect,
  onPrev,
  onNext,
  onJump,
  onFinish,
}: SimuladoRunnerProps) {
  const current = questions[currentIndex];
  if (!current) return null;

  const currentSelection = selectedMap[current.id];
  const answeredCount = Object.keys(selectedMap).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {questions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const isAnswered = Boolean(selectedMap[q.id]);
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => onJump(idx)}
              className={`h-8 w-8 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                isCurrent
                  ? "border-primary bg-primary text-primary-foreground"
                  : isAnswered
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "hover:bg-accent"
              }`}
              aria-label={`Ir para questão ${idx + 1}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg leading-relaxed">
            <span className="mr-2 text-muted-foreground">
              {currentIndex + 1}.
            </span>
            {current.enunciado}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {getQuestaoOptions(current).map((opt) => {
            const isSelected = currentSelection === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onSelect(current, opt.key)}
                className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors cursor-pointer ${
                  isSelected
                    ? "border-primary bg-primary/10"
                    : "hover:bg-accent"
                }`}
              >
                <Badge
                  variant={isSelected ? "default" : "outline"}
                  className="mt-0.5 uppercase"
                >
                  {opt.label}
                </Badge>
                <span className="flex-1">{opt.text}</span>
              </button>
            );
          })}
        </CardContent>
        <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={currentIndex === 0}
              onClick={onPrev}
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={currentIndex >= questions.length - 1}
              onClick={onNext}
            >
              Próxima
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button type="button" onClick={onFinish}>
            <Flag className="h-4 w-4" />
            Finalizar ({answeredCount}/{questions.length})
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
