"use client";

import { useMemo, useState, useTransition } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { FASES } from "@ct/core";
import { cn } from "@/lib/cn";
import { formatDataHora } from "@/lib/datas";
import { excluirRegistro, recriarRegistro } from "../acoes";
import { TIPOS_REGISTRO, type Registro, type TipoRegistro } from "../tipos";

const T = new Map(TIPOS_REGISTRO.map((t) => [t.id, t]));
const fmt = (v: number | undefined, suf = "") => (v === undefined ? null : `${v.toLocaleString("pt-BR")}${suf}`);

function resumo(r: Registro): string {
  const d = r.dados;
  const p: (string | null)[] = [];
  if (r.tipo === "fase") return `${FASES.find((f) => f.id === d.de)?.rotulo ?? d.de} → ${FASES.find((f) => f.id === d.para)?.rotulo ?? d.para}`;
  p.push(fmt(d.agua_l, " L"), d.ph !== undefined ? `pH ${fmt(d.ph)}` : null, d.ec !== undefined ? `EC ${fmt(d.ec)}` : null);
  if (d.runoff_ph !== undefined || d.runoff_ec !== undefined) p.push(`runoff ${[fmt(d.runoff_ph), fmt(d.runoff_ec)].filter(Boolean).join(" / ")}`);
  if (d.itens?.length) p.push(d.itens.map((i) => `${i.nome} ${fmt(i.ml_l)} ml/L`).join(", "));
  p.push(fmt(d.temp_c, " °C"), fmt(d.umidade, "% UR"), d.vpd !== undefined ? `VPD ${fmt(d.vpd)}` : null, fmt(d.altura_cm, " cm"));
  p.push(d.ppfd !== undefined ? `PPFD ${fmt(d.ppfd)}` : null, fmt(d.horas_luz, " h luz"));
  p.push(d.umido_g !== undefined ? `úmido ${fmt(d.umido_g, " g")}` : null, d.seco_g !== undefined ? `seco ${fmt(d.seco_g, " g")}` : null);
  return p.filter(Boolean).join(" · ");
}

export function Diario({ registros, nomes }: { registros: Registro[]; nomes?: Record<string, string> }) {
  const [filtro, setFiltro] = useState<TipoRegistro | "">("");
  const [recentes, setRecentes] = useState(true);
  const [, iniciar] = useTransition();
  const tipos = useMemo(() => [...new Set(registros.map((r) => r.tipo))], [registros]);
  const lista = useMemo(() => {
    const xs = filtro ? registros.filter((r) => r.tipo === filtro) : registros;
    return recentes ? xs : [...xs].reverse();
  }, [registros, filtro, recentes]);

  const apagar = (r: Registro) =>
    iniciar(async () => {
      const x = await excluirRegistro(r.id);
      if ("erro" in x) return void toast.error(x.erro);
      toast("Registro apagado.", { action: { label: "Desfazer", onClick: () => recriarRegistro(x).then((y) => "erro" in y && toast.error(y.erro)) } });
    });

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" onClick={() => setFiltro("")} className={cn("rounded-md px-2 py-1 text-xs", !filtro ? "bg-hover font-medium" : "text-muted")}>
          Tudo {registros.length}
        </button>
        {tipos.map((t) => (
          <button key={t} type="button" onClick={() => setFiltro(t)} className={cn("rounded-md px-2 py-1 text-xs", filtro === t ? "bg-hover font-medium" : "text-muted")}>
            {T.get(t)?.emoji} {T.get(t)?.rotulo} {registros.filter((r) => r.tipo === t).length}
          </button>
        ))}
        <button type="button" onClick={() => setRecentes((v) => !v)} className="ml-auto text-xs text-muted hover:text-fg">
          {recentes ? "↓ Mais recentes" : "↑ Mais antigos"}
        </button>
      </div>
      {lista.length === 0 ? (
        <p className="text-sm text-muted">Nada no diário ainda.</p>
      ) : (
        <ol className="relative space-y-2 border-l border-line pl-4">
          {lista.map((r) => (
            <li key={r.id} className="group relative">
              <span className="absolute -left-[27px] top-0.5 grid size-5 place-items-center rounded-full bg-card text-xs">{T.get(r.tipo)?.emoji}</span>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm">
                    <b className="font-medium">{T.get(r.tipo)?.rotulo}</b>
                    {r.planta_id && nomes?.[r.planta_id] && <span className="text-muted"> · {nomes[r.planta_id]}</span>}
                    {!r.planta_id && <span className="text-muted"> · ambiente</span>}
                  </div>
                  {resumo(r) && <div className="text-xs text-muted">{resumo(r)}</div>}
                  {r.nota && <p className="whitespace-pre-line text-xs">{r.nota}</p>}
                  {r.foto_url && (
                    // eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária
                    <a href={r.foto_url} target="_blank" rel="noreferrer"><img src={r.foto_url} alt="" className="mt-1 max-h-40 rounded-lg" /></a>
                  )}
                  <div className="text-[11px] text-faint">{formatDataHora(r.em)}</div>
                </div>
                <button type="button" onClick={() => apagar(r)} title="Apagar" className="p-1 text-faint opacity-50 hover:text-red-400 group-hover:opacity-100">
                  <X size={13} />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
