export interface SlugSourceItem {
  id: string;
  codigo?: string | null;
  created_at?: string | null;
  ordem?: number | null;
}

export interface SlugMapOptions {
  reserved?: string[];
  fallbackPrefix?: string;
  maxLength?: number;
}

export const CONCURSO_RESERVED_SLUGS = ["novo"];

export function slugify(text: string, maxLength = 80): string {
  const cleaned = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!cleaned) return "item";
  if (cleaned.length <= maxLength) return cleaned;

  const sliced = cleaned.slice(0, maxLength);
  const lastDash = sliced.lastIndexOf("-");
  const trimmed =
    lastDash > maxLength / 2 ? sliced.slice(0, lastDash) : sliced;

  return trimmed.replace(/-+$/g, "") || "item";
}

function compareSlugSources(a: SlugSourceItem, b: SlugSourceItem): number {
  const aHasOrdem = typeof a.ordem === "number" && Number.isFinite(a.ordem);
  const bHasOrdem = typeof b.ordem === "number" && Number.isFinite(b.ordem);
  if (aHasOrdem && bHasOrdem && a.ordem !== b.ordem) {
    return a.ordem! - b.ordem!;
  }

  const aCreated = a.created_at ?? "";
  const bCreated = b.created_at ?? "";
  if (aCreated !== bCreated) {
    return aCreated.localeCompare(bCreated);
  }

  return a.id.localeCompare(b.id);
}

export function buildSlugMap<T extends SlugSourceItem>(
  items: T[],
  getLabel: (item: T) => string,
  options?: SlugMapOptions,
): Map<string, string> {
  const sorted = [...items].sort(compareSlugSources);
  const reservedSet = new Set(
    (options?.reserved ?? []).map((s) => s.toLowerCase()),
  );
  const used = new Set(reservedSet);
  const fallbackPrefix = options?.fallbackPrefix ?? "item";
  const maxLength = options?.maxLength ?? 80;
  const map = new Map<string, string>();

  for (const item of sorted) {
    const base = slugify(getLabel(item), maxLength);
    let candidate = base;

    if (used.has(candidate) && reservedSet.has(base)) {
      candidate = `${base}-${fallbackPrefix}`;
    }

    if (used.has(candidate)) {
      let suffix = 2;
      while (used.has(`${base}-${suffix}`)) {
        suffix += 1;
      }
      candidate = `${base}-${suffix}`;
    }

    used.add(candidate);
    map.set(item.id, candidate);
  }

  return map;
}

export function resolveItemBySlugOrId<T extends SlugSourceItem>(
  items: T[],
  param: string | undefined,
  getLabel: (item: T) => string,
  options?: SlugMapOptions,
): { item: T | null; slug: string | null; matchedById: boolean } {
  if (!param) {
    return { item: null, slug: null, matchedById: false };
  }

  const slugMap = buildSlugMap(items, getLabel, options);

  const byId = items.find((i) => i.id === param);
  if (byId) {
    return {
      item: byId,
      slug: slugMap.get(byId.id) ?? null,
      matchedById: true,
    };
  }

  const normalizedParam = param.trim().toLowerCase();
  const bySlug = items.find((i) => slugMap.get(i.id) === normalizedParam);
  if (bySlug) {
    return {
      item: bySlug,
      slug: slugMap.get(bySlug.id) ?? null,
      matchedById: false,
    };
  }

  const byCodigo = items.find(
    (i) => i.codigo && i.codigo.trim().toLowerCase() === normalizedParam,
  );
  if (byCodigo) {
    return {
      item: byCodigo,
      slug: slugMap.get(byCodigo.id) ?? null,
      matchedById: true,
    };
  }

  return { item: null, slug: null, matchedById: false };
}

export function buildConcursoSlugMap<
  T extends SlugSourceItem & { titulo: string },
>(concursos: T[]): Map<string, string> {
  return buildSlugMap(concursos, (c) => c.titulo, {
    reserved: CONCURSO_RESERVED_SLUGS,
    fallbackPrefix: "concurso",
  });
}

export function buildMateriaSlugMap<
  T extends SlugSourceItem & { nome: string },
>(materias: T[]): Map<string, string> {
  return buildSlugMap(materias, (m) => m.nome, {
    fallbackPrefix: "materia",
  });
}

export function buildAssuntoSlugMap<
  T extends SlugSourceItem & { titulo: string },
>(assuntos: T[]): Map<string, string> {
  return buildSlugMap(assuntos, (a) => a.titulo, {
    fallbackPrefix: "assunto",
  });
}
