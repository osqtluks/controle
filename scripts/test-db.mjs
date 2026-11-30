// Roda supabase/tests/cenarios.sql no banco (tudo é desfeito no fim) e mostra o resultado.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

// Nomes dos cenários, na ordem em que aparecem no arquivo.
const nomes = [...readFileSync("supabase/tests/cenarios.sql", "utf8").matchAll(/jsonb_build_object\('t', '(.*?)'/g)].map((m) => m[1]);

let saida = "";
try {
  saida = execSync("npx supabase db query --remote --yes -f supabase/tests/cenarios.sql", { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
} catch (e) {
  saida = `${e.stdout ?? ""}${e.stderr ?? ""}`;
}
// A mensagem vem como JSON dentro de JSON (escapado duas vezes).
let msg = saida;
try {
  const ext = JSON.parse(saida.slice(saida.indexOf("{"), saida.lastIndexOf("}") + 1));
  msg = JSON.parse(ext.error.message.replace(/^unexpected status \d+: /, "")).message;
} catch {
  /* usa a saída crua */
}
const i = msg.indexOf("RESULTADO ");
if (i < 0) {
  console.error("Não consegui ler o resultado. Saída:\n" + saida.slice(0, 3000));
  process.exit(1);
}
let r;
try {
  r = JSON.parse(msg.slice(i + 10).split(/\r?\n/)[0]);
} catch {
  console.error("Resultado cortado ou inválido:\n" + msg.slice(i, i + 3000));
  process.exit(1);
}
const falhou = new Map(r.falhas.map((f) => [f.i, f.msg]));
if (nomes.length !== r.total) console.warn(`(aviso: ${nomes.length} nomes no arquivo, ${r.total} resultados)`);
for (let k = 0; k < r.total; k++) console.log(`${falhou.has(k) ? "✘" : "✔"} ${nomes[k] ?? `cenário ${k + 1}`}${falhou.has(k) ? `  → ${falhou.get(k) ?? "resultado diferente do esperado"}` : ""}`);
console.log(`\n${r.total - r.falhas.length}/${r.total} cenários ok${r.falhas.length ? ` · ${r.falhas.length} FALHARAM` : ""} (nada foi gravado no banco)`);
process.exit(r.falhas.length ? 1 : 0);
