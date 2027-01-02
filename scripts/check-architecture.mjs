import fs from "node:fs";
import path from "node:path";

const SRC_DIR = path.resolve(process.cwd(), "src");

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

const errors = [];

for (const filePath of walk(SRC_DIR)) {
  const rel = path.relative(process.cwd(), filePath).replace(/\\/g, "/");
  const content = fs.readFileSync(filePath, "utf8");

  if (
    (rel.startsWith("src/features/") || rel.startsWith("src/components/")) &&
    /from\s+["']@\/lib\/supabase["']/.test(content)
  ) {
    errors.push(
      `[supabase-coupling] ${rel}: importe via src/data/* em vez de @/lib/supabase.`,
    );
  }

  if (
    rel.startsWith("src/features/estudo/") &&
    /from\s+["']@\/features\/concursos\//.test(content)
  ) {
    errors.push(
      `[feature-cycle] ${rel}: features/estudo não pode importar de features/concursos.`,
    );
  }

  if (/sort\(\s*\(\)\s*=>\s*Math\.random\(\)\s*-\s*0\.5/.test(content)) {
    errors.push(
      `[bad-shuffle] ${rel}: use shuffle() de @/lib/shuffle (Fisher–Yates).`,
    );
  }

  if (/\bwindow\.confirm\s*\(/.test(content)) {
    errors.push(
      `[window-confirm] ${rel}: use useConfirm() / ConfirmDialog em vez de window.confirm.`,
    );
  }
}

if (errors.length > 0) {
  console.error(`check-architecture falhou (${errors.length} violação(ões)):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log("check-architecture OK.");
