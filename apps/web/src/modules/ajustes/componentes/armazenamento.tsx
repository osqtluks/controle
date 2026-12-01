import { cn } from "@/lib/cn";
import { formatBytes, LIMITE_ARQUIVOS_BYTES, LIMITE_BANCO_BYTES, NOME_BUCKET, NOME_TABELA, type UsoArmazenamento } from "../tipos";

function Barra({ usado, limite }: { usado: number; limite: number }) {
  const pct = Math.min(100, (usado / limite) * 100);
  return (
    <div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full", pct > 85 ? "bg-red-500" : pct > 60 ? "bg-orange-400" : "bg-accent")} style={{ width: `${Math.max(pct, 0.8)}%` }} />
    </div>
  );
}

const pctTxt = (u: number, l: number) => `${((u / l) * 100).toLocaleString("pt-BR", { maximumFractionDigits: u / l < 0.01 ? 2 : 0 })}%`;

export function AjustesArmazenamento({ uso }: { uso: UsoArmazenamento }) {
  const arquivos = uso.arquivos.reduce((s, a) => s + a.bytes, 0);
  const linhas = Object.entries(uso.linhas).sort((a, b) => b[1] - a[1]);
  const totalLinhas = linhas.reduce((s, [, n]) => s + n, 0);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="font-medium">Seus dados no banco</span>
          <span className="tabular-nums text-muted">
            {formatBytes(uso.banco_bytes)} de {formatBytes(LIMITE_BANCO_BYTES)} · {pctTxt(uso.banco_bytes, LIMITE_BANCO_BYTES)}
          </span>
        </div>
        <Barra usado={uso.banco_bytes} limite={LIMITE_BANCO_BYTES} />
        <p className="text-xs text-muted">Estimativa do que é seu: vendas, estoque, contas, pessoas, histórico... O limite de 500 MB é do plano grátis do Supabase.</p>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="font-medium">Fotos e arquivos</span>
          <span className="tabular-nums text-muted">
            {formatBytes(arquivos)} de {formatBytes(LIMITE_ARQUIVOS_BYTES)} · {pctTxt(arquivos, LIMITE_ARQUIVOS_BYTES)}
          </span>
        </div>
        <Barra usado={arquivos} limite={LIMITE_ARQUIVOS_BYTES} />
        {uso.arquivos.length === 0 ? (
          <p className="text-xs text-muted">Nenhuma foto enviada ainda.</p>
        ) : (
          <ul className="text-xs text-muted">
            {uso.arquivos.map((a) => (
              <li key={a.bucket} className="flex justify-between gap-2">
                <span>
                  {NOME_BUCKET[a.bucket] ?? a.bucket} ({a.qtd})
                </span>
                <span className="tabular-nums">{formatBytes(a.bytes)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-faint">As fotos já são reduzidas antes de enviar, então ocupam pouco.</p>
      </div>

      <details className="group">
        <summary className="cursor-pointer text-sm text-muted hover:text-fg">Seus registros: {totalLinhas.toLocaleString("pt-BR")} no total</summary>
        <ul className="mt-2 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
          {linhas.map(([t, n]) => (
            <li key={t} className="flex justify-between gap-2 border-b border-line/50 py-1">
              <span className="text-muted">{NOME_TABELA[t] ?? t}</span>
              <span className="tabular-nums">{n.toLocaleString("pt-BR")}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
