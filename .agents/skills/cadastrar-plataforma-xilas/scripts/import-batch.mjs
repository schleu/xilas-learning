import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const VALID_CONCURSO_STATUS = new Set([
  "rumor",
  "previsto",
  "edital_publicado",
  "inscricoes_abertas",
  "em_andamento",
  "arquivado",
]);
const VALID_CONTEUDO_TIPO = new Set(["geral", "especifico"]);
const VALID_NIVEL = new Set([
  "iniciante",
  "intermediario",
  "avancado",
  "especialista",
]);
const VALID_QUESTAO_TIPO = new Set([
  "multipla_escolha",
  "certo_errado",
  "escrita",
]);
const VALID_REF_TIPO = new Set([
  "lei",
  "livro",
  "artigo",
  "site",
  "edital",
  "outro",
]);
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function parseArgs(argv) {
  let input = "";
  let dryRun = false;
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--input" && argv[i + 1]) {
      input = argv[i + 1];
      i += 1;
    }
  }
  return { input, dryRun };
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function normKey(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function validateHttpUrl(raw, label, errors) {
  if (!raw || typeof raw !== "string" || !raw.trim()) {
    errors.push(`${label} é obrigatório.`);
    return;
  }
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") {
      errors.push(`${label} deve usar http:// ou https://.`);
    }
  } catch {
    errors.push(`${label} não é uma URL válida.`);
  }
}

function validateBundle(bundle) {
  const errors = [];
  const warnings = [];
  const concursoByKey = new Map();

  for (const [idx, c] of (bundle.concursos ?? []).entries()) {
    const label = `concursos[${idx}]`;
    if (!c?.titulo?.trim()) errors.push(`${label}.titulo é obrigatório.`);
    const status = c?.status ?? "edital_publicado";
    if (!VALID_CONCURSO_STATUS.has(status)) {
      errors.push(`${label}.status inválido: ${status}`);
    }
    if (!c?.edital_url && status !== "rumor" && status !== "arquivado") {
      warnings.push(
        `${label} (${c?.titulo}) está sem edital_url mas com status '${status}' (considere 'rumor' se não houver edital).`,
      );
    }
    if (c?.key) concursoByKey.set(c.key, { ...c, status });
  }

  for (const [idx, cp] of (bundle.conteudos_programaticos ?? []).entries()) {
    const label = `conteudos_programaticos[${idx}]`;
    if (!cp?.titulo?.trim()) errors.push(`${label}.titulo é obrigatório.`);
    if (!VALID_CONTEUDO_TIPO.has(cp?.tipo)) {
      errors.push(`${label}.tipo inválido: ${cp?.tipo}`);
    }
    if (!cp?.concurso_id && !cp?.concurso_key) {
      errors.push(`${label} exige concurso_id ou concurso_key.`);
    }
  }

  for (const [idx, m] of (bundle.materias ?? []).entries()) {
    if (!m?.nome?.trim()) errors.push(`materias[${idx}].nome é obrigatório.`);
  }

  for (const [idx, a] of (bundle.assuntos ?? []).entries()) {
    const label = `assuntos[${idx}]`;
    if (!a?.titulo?.trim()) errors.push(`${label}.titulo é obrigatório.`);
    if (!a?.materia_id && !a?.materia_key && !a?.materia_nome) {
      errors.push(`${label} exige materia_id, materia_key ou materia_nome.`);
    }
    for (const [rIdx, ref] of (a?.referencias ?? []).entries()) {
      if (!ref?.titulo?.trim()) {
        errors.push(`${label}.referencias[${rIdx}].titulo é obrigatório.`);
      }
      if (!VALID_REF_TIPO.has(ref?.tipo)) {
        errors.push(`${label}.referencias[${rIdx}].tipo inválido: ${ref?.tipo}`);
      }
    }
    for (const [vIdx, vid] of (a?.videos ?? []).entries()) {
      if (!vid?.titulo?.trim()) {
        errors.push(`${label}.videos[${vIdx}].titulo é obrigatório.`);
      }
      if (!vid?.canal?.trim()) {
        errors.push(`${label}.videos[${vIdx}].canal é obrigatório (créditos ao dono do vídeo).`);
      }
      if (!vid?.youtube_id || !YOUTUBE_ID_RE.test(String(vid.youtube_id))) {
        errors.push(`${label}.videos[${vIdx}].youtube_id inválido (exige 11 caracteres).`);
      }
    }
  }

  const provaKeys = new Set();
  for (const [idx, p] of (bundle.provas ?? []).entries()) {
    const label = `provas[${idx}]`;
    if (!p?.titulo?.trim()) errors.push(`${label}.titulo é obrigatório.`);
    validateHttpUrl(p?.source_url, `${label}.source_url`, errors);
    if (!p?.concurso_id && !p?.concurso_key) {
      errors.push(`${label} exige concurso_id ou concurso_key (concurso arquivado).`);
    } else if (p?.concurso_key) {
      const target = concursoByKey.get(p.concurso_key);
      if (!target) {
        errors.push(`${label}.concurso_key '${p.concurso_key}' não encontrado em concursos[].`);
      } else if (target.status !== "arquivado") {
        errors.push(
          `${label}: o concurso vinculado ('${p.concurso_key}') deve ter status = 'arquivado' (encontrado '${target.status}').`,
        );
      }
    }
    if (p?.key) provaKeys.add(p.key);
  }

  for (const [idx, fc] of (bundle.flashcards ?? []).entries()) {
    const label = `flashcards[${idx}]`;
    if (!VALID_NIVEL.has(fc?.nivel ?? "iniciante")) {
      errors.push(`${label}.nivel inválido.`);
    }
    if (!Array.isArray(fc?.topicos) || fc.topicos.length === 0) {
      errors.push(`${label}.topicos exige ao menos 1 item.`);
    }
  }

  for (const [idx, fl] of (bundle.flipcards ?? []).entries()) {
    const label = `flipcards[${idx}]`;
    if (!VALID_NIVEL.has(fl?.nivel ?? "iniciante")) {
      errors.push(`${label}.nivel inválido.`);
    }
    if (!fl?.pergunta?.trim() || !fl?.resposta?.trim()) {
      errors.push(`${label} exige pergunta e resposta.`);
    }
  }

  const seenProvaNumero = new Set();
  for (const [idx, q] of (bundle.questoes ?? []).entries()) {
    const label = `questoes[${idx}]`;
    if (!q?.enunciado?.trim()) errors.push(`${label}.enunciado é obrigatório.`);
    if (!VALID_QUESTAO_TIPO.has(q?.tipo)) {
      errors.push(`${label}.tipo inválido: ${q?.tipo}`);
    }
    if (!VALID_NIVEL.has(q?.nivel ?? "iniciante")) {
      errors.push(`${label}.nivel inválido: ${q?.nivel}`);
    }

    if (q?.prova_key && !provaKeys.has(q.prova_key)) {
      errors.push(`${label}.prova_key '${q.prova_key}' não encontrado em provas[].`);
    }
    if ((q?.prova_key || q?.prova_id) && !q?.numero_questao) {
      warnings.push(`${label} tem prova vinculada mas está sem numero_questao.`);
    }
    if ((q?.prova_key || q?.prova_id) && q?.numero_questao) {
      const dedupeKey = `${q.prova_id ?? q.prova_key}:${q.numero_questao}`;
      if (seenProvaNumero.has(dedupeKey)) {
        errors.push(`${label} duplica (prova, numero_questao) = ${dedupeKey}.`);
      }
      seenProvaNumero.add(dedupeKey);
    }

    if (q?.tipo === "multipla_escolha") {
      const alt = q.alternativas ?? {};
      const hasABCD = ["a", "b", "c", "d"].every(
        (k) => typeof alt[k] === "string" && alt[k].trim().length > 0,
      );
      if (!hasABCD) {
        errors.push(`${label}: multipla_escolha exige alternativas a, b, c, d preenchidas.`);
      }
      if (!["a", "b", "c", "d", "e"].includes(q.gabarito_opcao)) {
        errors.push(`${label}: gabarito_opcao inválido para multipla_escolha.`);
      } else if (!alt[q.gabarito_opcao]?.trim()) {
        errors.push(`${label}: gabarito_opcao '${q.gabarito_opcao}' aponta para alternativa vazia.`);
      }
    } else if (q?.tipo === "certo_errado") {
      if (!["c", "e"].includes(q.gabarito_opcao)) {
        errors.push(`${label}: certo_errado exige gabarito_opcao 'c' ou 'e'.`);
      }
    } else if (q?.tipo === "escrita") {
      if (!q?.resposta_esperada?.trim()) {
        errors.push(`${label}: escrita exige resposta_esperada.`);
      }
    }
  }

  return { errors, warnings };
}

async function main() {
  const { input, dryRun } = parseArgs(process.argv);
  if (!input) {
    console.error("Uso: node import-batch.mjs --input <arquivo.json> [--dry-run]");
    process.exit(1);
  }

  const resolvedInput = path.resolve(process.cwd(), input);
  const raw = fs.readFileSync(resolvedInput, "utf8");
  const bundle = JSON.parse(raw);

  const { errors, warnings } = validateBundle(bundle);
  for (const w of warnings) console.warn(`[WARN] ${w}`);
  if (errors.length > 0) {
    console.error(`Validação falhou (${errors.length} erro(s)):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  const summary = {
    concursos: bundle.concursos?.length ?? 0,
    conteudos_programaticos: bundle.conteudos_programaticos?.length ?? 0,
    materias: bundle.materias?.length ?? 0,
    assuntos: bundle.assuntos?.length ?? 0,
    provas: bundle.provas?.length ?? 0,
    flashcards: bundle.flashcards?.length ?? 0,
    flipcards: bundle.flipcards?.length ?? 0,
    questoes: bundle.questoes?.length ?? 0,
  };

  if (dryRun) {
    console.log("Dry-run OK! Bundle válido:", JSON.stringify(summary));
    return;
  }

  loadEnvFile(path.resolve(process.cwd(), ".env"));
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    console.error(
      "Defina SUPABASE_URL (ou VITE_SUPABASE_URL) e SUPABASE_SERVICE_ROLE_KEY para gravar no Supabase.",
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const concursoIdByKey = new Map();
  const materiaIdByKey = new Map();
  const materiaIdByName = new Map();
  const assuntoIdByKey = new Map();
  const assuntoIdByComposite = new Map();
  const provaIdByKey = new Map();

  // Pré-carregar matérias e concursos existentes para deduplicação
  const { data: existingMaterias, error: mLoadErr } = await supabase
    .from("materias")
    .select("id, nome");
  if (mLoadErr) throw mLoadErr;
  for (const m of existingMaterias ?? []) {
    materiaIdByName.set(normKey(m.nome), m.id);
  }

  const { data: existingConcursos, error: cLoadErr } = await supabase
    .from("concursos")
    .select("id, titulo, status");
  if (cLoadErr) throw cLoadErr;
  const concursoByNormTitle = new Map(
    (existingConcursos ?? []).map((c) => [normKey(c.titulo), c]),
  );

  const results = {
    concursos_inserted: 0,
    concursos_reused: 0,
    conteudos_inserted: 0,
    materias_inserted: 0,
    assuntos_upserted: 0,
    provas_inserted: 0,
    provas_reused: 0,
    flashcards_inserted: 0,
    flipcards_inserted: 0,
    questoes_inserted: 0,
    questoes_skipped: 0,
  };

  for (const c of bundle.concursos ?? []) {
    const existing = concursoByNormTitle.get(normKey(c.titulo));
    if (existing) {
      if (c.key) concursoIdByKey.set(c.key, existing.id);
      results.concursos_reused += 1;
      continue;
    }
    const { key, ...payload } = c;
    const { data, error } = await supabase
      .from("concursos")
      .insert(payload)
      .select("id, titulo, status")
      .single();
    if (error) throw error;
    if (key) concursoIdByKey.set(key, data.id);
    concursoByNormTitle.set(normKey(data.titulo), data);
    results.concursos_inserted += 1;
  }

  for (const m of bundle.materias ?? []) {
    const existingId = materiaIdByName.get(normKey(m.nome));
    if (existingId) {
      if (m.key) materiaIdByKey.set(m.key, existingId);
      continue;
    }
    const { key, concurso_key, ...payload } = m;
    if (concurso_key && !payload.concurso_id) {
      payload.concurso_id = concursoIdByKey.get(concurso_key) ?? null;
    }
    const { data, error } = await supabase
      .from("materias")
      .insert(payload)
      .select("id, nome")
      .single();
    if (error) throw error;
    materiaIdByName.set(normKey(data.nome), data.id);
    if (key) materiaIdByKey.set(key, data.id);
    results.materias_inserted += 1;
  }

  for (const cp of bundle.conteudos_programaticos ?? []) {
    const concursoId = cp.concurso_id ?? concursoIdByKey.get(cp.concurso_key);
    if (!concursoId) throw new Error(`concurso_id não resolvido para '${cp.titulo}'.`);
    const { concurso_key, materia_nome, ...payload } = cp;
    payload.concurso_id = concursoId;
    if (!payload.materia_id && materia_nome) {
      payload.materia_id = materiaIdByName.get(normKey(materia_nome)) ?? null;
    }
    const { error } = await supabase.from("conteudos_programaticos").insert(payload);
    if (error) throw error;
    results.conteudos_inserted += 1;
  }

  for (const a of bundle.assuntos ?? []) {
    const materiaId =
      a.materia_id ??
      materiaIdByKey.get(a.materia_key) ??
      materiaIdByName.get(normKey(a.materia_nome));
    if (!materiaId) {
      throw new Error(`materia_id não resolvido para assunto '${a.titulo}'.`);
    }
    const { key, materia_key, materia_nome, ...payload } = a;
    payload.materia_id = materiaId;
    const { data: existingAssunto } = await supabase
      .from("assuntos")
      .select("id")
      .eq("materia_id", materiaId)
      .ilike("titulo", payload.titulo)
      .maybeSingle();

    let id = existingAssunto?.id ?? null;
    if (id) {
      const { error } = await supabase.from("assuntos").update(payload).eq("id", id);
      if (error) throw error;
    } else {
      const { data, error } = await supabase
        .from("assuntos")
        .insert(payload)
        .select("id")
        .single();
      if (error) throw error;
      id = data.id;
    }
    if (key) assuntoIdByKey.set(key, id);
    assuntoIdByComposite.set(`${materiaId}:${normKey(payload.titulo)}`, id);
    results.assuntos_upserted += 1;
  }

  for (const p of bundle.provas ?? []) {
    const concursoId = p.concurso_id ?? concursoIdByKey.get(p.concurso_key);
    if (!concursoId) throw new Error(`concurso_id não resolvido para prova '${p.titulo}'.`);

    const { data: existingProva } = await supabase
      .from("provas")
      .select("id")
      .eq("concurso_id", concursoId)
      .eq("source_url", p.source_url)
      .ilike("titulo", p.titulo)
      .maybeSingle();

    if (existingProva?.id) {
      if (p.key) provaIdByKey.set(p.key, existingProva.id);
      results.provas_reused += 1;
      continue;
    }

    const { key, concurso_key, ...payload } = p;
    payload.concurso_id = concursoId;
    const { data, error } = await supabase
      .from("provas")
      .insert(payload)
      .select("id")
      .single();
    if (error) throw error;
    if (key) provaIdByKey.set(key, data.id);
    results.provas_inserted += 1;
  }

  async function resolveAssuntoId(materiaId, item) {
    if (item.assunto_id) return item.assunto_id;
    if (item.assunto_key && assuntoIdByKey.has(item.assunto_key)) {
      return assuntoIdByKey.get(item.assunto_key);
    }
    if (item.assunto_titulo) {
      const composite = `${materiaId}:${normKey(item.assunto_titulo)}`;
      if (assuntoIdByComposite.has(composite)) {
        return assuntoIdByComposite.get(composite);
      }
      const { data } = await supabase
        .from("assuntos")
        .select("id")
        .eq("materia_id", materiaId)
        .ilike("titulo", item.assunto_titulo)
        .maybeSingle();
      if (data?.id) {
        assuntoIdByComposite.set(composite, data.id);
        return data.id;
      }
    }
    return null;
  }

  for (const fc of bundle.flashcards ?? []) {
    const materiaId =
      fc.materia_id ??
      materiaIdByKey.get(fc.materia_key) ??
      materiaIdByName.get(normKey(fc.materia_nome));
    if (!materiaId) throw new Error("materia_id não resolvido para flashcard.");
    const assuntoId = await resolveAssuntoId(materiaId, fc);
    if (!assuntoId) throw new Error("assunto_id não resolvido para flashcard.");
    const { error } = await supabase.from("flashcards").insert({
      materia_id: materiaId,
      assunto_id: assuntoId,
      nivel: fc.nivel ?? "iniciante",
      topicos: fc.topicos,
    });
    if (error) throw error;
    results.flashcards_inserted += 1;
  }

  for (const fl of bundle.flipcards ?? []) {
    const materiaId =
      fl.materia_id ??
      materiaIdByKey.get(fl.materia_key) ??
      materiaIdByName.get(normKey(fl.materia_nome));
    if (!materiaId) throw new Error("materia_id não resolvido para flipcard.");
    const assuntoId = await resolveAssuntoId(materiaId, fl);
    const { error } = await supabase.from("flipcards").insert({
      materia_id: materiaId,
      assunto_id: assuntoId,
      nivel: fl.nivel ?? "iniciante",
      pergunta: fl.pergunta,
      resposta: fl.resposta,
    });
    if (error) throw error;
    results.flipcards_inserted += 1;
  }

  for (const q of bundle.questoes ?? []) {
    const materiaId =
      q.materia_id ??
      materiaIdByKey.get(q.materia_key) ??
      materiaIdByName.get(normKey(q.materia_nome));
    if (!materiaId) throw new Error(`materia_id não resolvido para questão '${q.enunciado.slice(0, 40)}'.`);
    const assuntoId = await resolveAssuntoId(materiaId, q);
    const provaId = q.prova_id ?? (q.prova_key ? provaIdByKey.get(q.prova_key) : null);

    if (provaId && q.numero_questao) {
      const { data: existingQ } = await supabase
        .from("questoes")
        .select("id")
        .eq("prova_id", provaId)
        .eq("numero_questao", q.numero_questao)
        .maybeSingle();
      if (existingQ?.id) {
        results.questoes_skipped += 1;
        continue;
      }
    }

    const { error } = await supabase.from("questoes").insert({
      materia_id: materiaId,
      assunto_id: assuntoId,
      prova_id: provaId,
      numero_questao: q.numero_questao ?? null,
      tipo: q.tipo,
      nivel: q.nivel ?? "intermediario",
      enunciado: q.enunciado,
      alternativas: q.alternativas ?? null,
      gabarito_opcao: q.gabarito_opcao ?? null,
      resposta_esperada: q.resposta_esperada ?? null,
      explicacao: q.explicacao ?? null,
    });
    if (error) throw error;
    results.questoes_inserted += 1;
  }

  console.log("Importação concluída:", JSON.stringify(results));
}

main().catch((err) => {
  console.error("Erro na importação:", err?.message ?? err);
  process.exit(1);
});
