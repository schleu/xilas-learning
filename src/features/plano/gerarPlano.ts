import { addDaysToDateIso, toDateIso } from "@/features/progresso/assuntoProgress";
import type { PlanoItemTipo } from "@/types/database";

export interface PlanoAssuntoInput {
  id: string;
  materia_id: string;
  ordem: number;
  errorCount?: number;
}

export interface GerarPlanoInput {
  assuntosPendentes: PlanoAssuntoInput[];
  dataProva: string; // YYYY-MM-DD
  inicio: string; // YYYY-MM-DD
  diasSemana: number[]; // 0=dom..6=sáb
  assuntosPorDia: number;
  reservaRevisaoDias: number;
}

export interface GeneratedPlanoItem {
  data: string;
  assunto_id: string | null;
  tipo: PlanoItemTipo;
  ordem: number;
}

export interface GerarPlanoResult {
  items: GeneratedPlanoItem[];
  alerta: "capacidade_insuficiente" | null;
  assuntosPorDiaNecessario: number | null;
  diasUteis: number;
  diasReserva: number;
}

function parseUtcDate(dateIso: string): Date {
  const [y, m, d] = dateIso.split("-").map((n) => Number.parseInt(n, 10));
  return new Date(Date.UTC(y ?? 2027, (m ?? 1) - 1, d ?? 1));
}

function getAllDaysBetween(startIso: string, endIso: string): string[] {
  const days: string[] = [];
  if (startIso > endIso) return days;
  const cursor = parseUtcDate(startIso);
  const end = parseUtcDate(endIso);
  while (cursor.getTime() <= end.getTime()) {
    days.push(toDateIso(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

/**
 * Ordena assuntos em rotação round-robin entre matérias.
 */
export function roundRobinAssuntos(
  assuntos: PlanoAssuntoInput[],
): PlanoAssuntoInput[] {
  const byMateria = new Map<string, PlanoAssuntoInput[]>();
  for (const a of assuntos) {
    const list = byMateria.get(a.materia_id) ?? [];
    list.push(a);
    byMateria.set(a.materia_id, list);
  }
  for (const list of byMateria.values()) {
    list.sort((a, b) => a.ordem - b.ordem);
  }

  const queues = Array.from(byMateria.values());
  const result: PlanoAssuntoInput[] = [];
  let index = 0;

  while (queues.some((q) => q.length > 0)) {
    const q = queues[index % queues.length]!;
    if (q.length > 0) {
      result.push(q.shift()!);
    }
    index += 1;
  }

  return result;
}

export function gerarPlano(input: GerarPlanoInput): GerarPlanoResult {
  const {
    assuntosPendentes,
    dataProva,
    inicio,
    diasSemana,
    assuntosPorDia,
    reservaRevisaoDias,
  } = input;

  const lastStudyLimit = addDaysToDateIso(dataProva, -1);
  if (inicio > lastStudyLimit || diasSemana.length === 0) {
    return {
      items: [],
      alerta: assuntosPendentes.length > 0 ? "capacidade_insuficiente" : null,
      assuntosPorDiaNecessario: assuntosPendentes.length > 0 ? assuntosPendentes.length : null,
      diasUteis: 0,
      diasReserva: 0,
    };
  }

  const weekdaySet = new Set(diasSemana);
  const effectiveReserveStart = addDaysToDateIso(
    dataProva,
    -Math.max(0, reservaRevisaoDias),
  );
  const studyEndIso =
    effectiveReserveStart > inicio
      ? addDaysToDateIso(effectiveReserveStart, -1)
      : addDaysToDateIso(inicio, -1);

  const studyDays = getAllDaysBetween(inicio, studyEndIso).filter((iso) =>
    weekdaySet.has(parseUtcDate(iso).getUTCDay()),
  );

  const reserveStart =
    effectiveReserveStart > inicio ? effectiveReserveStart : inicio;
  const reserveDays = getAllDaysBetween(reserveStart, lastStudyLimit);

  const ordered = roundRobinAssuntos(assuntosPendentes);
  const items: GeneratedPlanoItem[] = [];
  const orderByDate = new Map<string, number>();

  const pushItem = (
    data: string,
    assuntoId: string | null,
    tipo: PlanoItemTipo,
  ) => {
    if (data > dataProva) return;
    const ordem = orderByDate.get(data) ?? 0;
    orderByDate.set(data, ordem + 1);
    items.push({ data, assunto_id: assuntoId, tipo, ordem });
  };

  const perDay = Math.max(1, assuntosPorDia);
  const capacity = studyDays.length * perDay;
  const insufficient = ordered.length > capacity;
  const assuntosPorDiaNecessario = insufficient
    ? studyDays.length > 0
      ? Math.ceil(ordered.length / studyDays.length)
      : ordered.length
    : null;

  let cursorIdx = 0;
  for (const day of studyDays) {
    for (let slot = 0; slot < perDay && cursorIdx < ordered.length; slot += 1) {
      const assunto = ordered[cursorIdx]!;
      cursorIdx += 1;
      pushItem(day, assunto.id, "estudo");

      for (const offset of [1, 7, 30]) {
        const revDate = addDaysToDateIso(day, offset);
        if (revDate < dataProva) {
          pushItem(revDate, assunto.id, "revisao");
        }
      }
    }
  }

  // Dias de reserva antes da prova: revisão dos assuntos com mais erros + simulado a cada 3 dias
  const byErrors = [...assuntosPendentes].sort(
    (a, b) => (b.errorCount ?? 0) - (a.errorCount ?? 0),
  );
  reserveDays.forEach((day, idx) => {
    if (idx > 0 && idx % 3 === 0) {
      pushItem(day, null, "simulado");
    }
    const target = byErrors[idx % Math.max(1, byErrors.length)];
    if (target) {
      pushItem(day, target.id, "revisao");
    }
  });

  items.sort((a, b) =>
    a.data !== b.data ? a.data.localeCompare(b.data) : a.ordem - b.ordem,
  );

  return {
    items,
    alerta: insufficient ? "capacidade_insuficiente" : null,
    assuntosPorDiaNecessario,
    diasUteis: studyDays.length,
    diasReserva: reserveDays.length,
  };
}
