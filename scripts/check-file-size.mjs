import fs from "node:fs";
import path from "node:path";

const MAX_LINES = 400;
const SRC_DIR = path.resolve(process.cwd(), "src");

// Exceções legadas temporárias — remover à medida que forem refatorados (spec 11 §1)
const LEGACY_ALLOWLIST = new Set([
  "src/features/estudo/MateriaDetailPage.tsx",
  "src/features/estudo/StudyWorkspace.tsx",
  "src/features/concursos/ConcursoFormPage.tsx",
  "src/features/atividades/simulado/SimuladoPage.tsx",
  "src/features/estudo/EstudoPage.tsx",
  "src/features/estudo/ImportPdfQuestionsModal.tsx",
  "src/features/concursos/ConcursoEstudoPage.tsx",
  "src/features/atividades/flipcards/FlipcardsPage.tsx",
]);

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

const violations = [];
const removable = [];

for (const filePath of walk(SRC_DIR)) {
  const rel = path.relative(process.cwd(), filePath).replace(/\\/g, "/");
  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.split(/\r?\n/).length;

  if (lines > MAX_LINES && !LEGACY_ALLOWLIST.has(rel)) {
    violations.push({ rel, lines });
  } else if (lines <= MAX_LINES && LEGACY_ALLOWLIST.has(rel)) {
    removable.push({ rel, lines });
  }
}

if (removable.length > 0) {
  console.log(
    "Arquivos na allowlist que já respeitam o limite (podem ser removidos):",
  );
  for (const item of removable) {
    console.log(`  - ${item.rel} (${item.lines} linhas)`);
  }
}

if (violations.length > 0) {
  console.error(
    `Erro: ${violations.length} arquivo(s) excedem ${MAX_LINES} linhas:`,
  );
  for (const item of violations) {
    console.error(`  - ${item.rel} (${item.lines} linhas)`);
  }
  process.exit(1);
}

console.log(
  `check-file-size OK (limite: ${MAX_LINES} linhas, ${LEGACY_ALLOWLIST.size} exceções legadas).`,
);
