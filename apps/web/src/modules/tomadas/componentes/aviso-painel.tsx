import Link from "next/link";
import { juntarNomes } from "@/lib/tomadas-cron";
import { formatDataHora, hojeISO, FUSO } from "@/lib/datas";
import { proximoEvento } from "@ct/core";
import type { SituacaoTomadas } from "../dados";

const horaSP = () => new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());

/** Cartão do Painel: próximo liga/desliga, como foi a última conferência e alerta se a Tuya parou de responder. */
export function AvisoTomadas({ s }: { s: SituacaoTomadas }) {
  const nome = (id: string) => s.nomes[id] ?? "tomada";
  const prox = proximoEvento(s.horarios, hojeISO(), horaSP());
  const ultima = s.conferencias.find((c) => c.resultado !== "pendente");
  const doGrupo = ultima ? s.conferencias.filter((c) => c.dia === ultima.dia && c.hora === ultima.hora && c.ligar === ultima.ligar && c.resultado !== "pendente") : [];
  const ruins = doGrupo.filter((c) => c.resultado !== "ok");
  const alerta = !!s.falha || ruins.length > 0;
  const tudo = (ids: string[]) => (ids.length === Object.keys(s.nomes).length && ids.length > 1 ? "todas" : juntarNomes(ids.map(nome)));

  return (
    <Link
      href="/tomadas"
      data-mod="tomadas"
      className={
        alerta
          ? "block space-y-1.5 rounded-xl border-2 border-red-500/60 bg-red-500/[0.08] px-4 py-3 hover:bg-red-500/[0.12]"
          : "block space-y-1 rounded-xl border border-amber-400/30 bg-amber-400/[0.05] px-4 py-3 hover:bg-hover"
      }
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className={alerta ? "text-sm font-semibold uppercase tracking-wide text-red-300" : "text-sm font-semibold uppercase tracking-wide text-amber-200"}>
          {alerta ? "⚠ Tomadas: confira o espaço" : "Tomadas"}
        </h2>
        {prox && (
          <span className="text-sm">
            {prox.ligar ? "☀ liga" : "🌙 desliga"} <b className="text-base tabular-nums">{prox.hora}</b>
            {prox.dia !== hojeISO() && <span className="text-muted"> amanhã</span>}
            <span className="text-muted"> · {tudo(prox.tomadaIds)}</span>
          </span>
        )}
      </div>
      {s.falha && (
        <p className="text-sm text-red-200">
          O sistema perdeu contato com as tomadas desde {formatDataHora(s.falha.em)}. Os horários do app Tuya continuam valendo, mas o sistema não consegue conferir.
          {s.falha.msg && <span className="block text-xs text-red-300/80">{s.falha.msg}</span>}
        </p>
      )}
      {ruins.length > 0 && ultima && (
        <p className="text-sm text-red-200">
          Às {ultima.hora}: {ruins.map((c) => `${nome(c.tomada_id)} ${c.detalhe ?? (c.resultado === "falha" ? "sem resposta" : "não obedeceu")}`).join(" · ")}
        </p>
      )}
      {ultima && !ruins.length && (
        <p className="text-xs text-muted">
          ✓ Às {ultima.hora} {ultima.ligar ? "ligaram" : "desligaram"} certinho: {tudo(doGrupo.map((c) => c.tomada_id))}.
        </p>
      )}
      {!prox && !alerta && <p className="text-xs text-muted">Nenhum horário programado. Abra Tomadas para ver.</p>}
    </Link>
  );
}
