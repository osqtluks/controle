"use client";

import { useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { avaliarVpd, diluicao, vpd, type FaseCultivo } from "@ct/core";
import { Erro, Input, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { comprimirImagem } from "@/lib/imagem";
import { registrar } from "../acoes";
import { TIPOS_REGISTRO, type TipoRegistro } from "../tipos";

function agoraLocal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

const CAMPOS: Partial<Record<TipoRegistro, [string, string, string][]>> = {
  rega: [
    ["agua_l", "Água (L)", "2"],
    ["ph", "pH", "6,3"],
    ["ec", "EC", "1,2"],
    ["runoff_ph", "pH runoff", ""],
    ["runoff_ec", "EC runoff", ""],
  ],
  nutrientes: [
    ["agua_l", "Água (L)", "5"],
    ["ph", "pH", "6,0"],
    ["ec", "EC", "1,6"],
  ],
  medicao: [
    ["temp_c", "Temp. (°C)", "25"],
    ["umidade", "Umidade (%)", "60"],
    ["altura_cm", "Altura (cm)", ""],
    ["ppfd", "PPFD", ""],
    ["horas_luz", "Horas de luz", "18"],
  ],
  colheita: [
    ["umido_g", "Peso úmido (g)", ""],
    ["seco_g", "Peso seco (g)", ""],
  ],
};

/**
 * Registrar no diário. Com várias plantas (do mesmo ambiente) dá para registrar em todas de uma vez,
 * ou só no ambiente (ex.: medição de temperatura da tenda).
 */
export function FormRegistro({
  plantas,
  ambienteId,
  fase,
  fixa,
}: {
  plantas: { id: string; nome: string }[];
  ambienteId?: string | null;
  fase?: FaseCultivo;
  /** Página da planta: registra só nela. */
  fixa?: string;
}) {
  const [tipo, setTipo] = useState<TipoRegistro>("rega");
  const [alvo, setAlvo] = useState<Set<string>>(new Set(fixa ? [fixa] : plantas.map((p) => p.id)));
  const [vals, setVals] = useState<Record<string, string>>({});
  const [itens, setItens] = useState<{ nome: string; ml_l: string }[]>([{ nome: "", ml_l: "" }]);
  const [nota, setNota] = useState("");
  const [em, setEm] = useState(agoraLocal);
  const [foto, setFoto] = useState<File | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  const n = (k: string) => Number((vals[k] ?? "").replace(",", "."));
  const temVpd = tipo === "medicao" && vals.temp_c && vals.umidade && Number.isFinite(n("temp_c")) && Number.isFinite(n("umidade"));
  const v = temVpd ? vpd(n("temp_c"), n("umidade")) : null;
  const litros = n("agua_l");

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const fd = new FormData();
      fd.set("tipo", tipo);
      for (const p of alvo) fd.append("planta_id", p);
      if (!alvo.size && ambienteId) fd.set("ambiente_id", ambienteId);
      for (const [k, x] of Object.entries(vals)) fd.set(k, x);
      if (tipo === "nutrientes") fd.set("itens", JSON.stringify(itens.map((i) => ({ nome: i.nome, ml_l: Number(i.ml_l.replace(",", ".")) }))));
      fd.set("nota", nota);
      fd.set("em", new Date(em).toISOString());
      if (foto) fd.set("foto", await comprimirImagem(foto));
      const r = await registrar(fd);
      if ("erro" in r) return setErro(r.erro);
      toast.success("Registrado no diário.");
      setVals({});
      setNota("");
      setFoto(null);
      setItens([{ nome: "", ml_l: "" }]);
    });
  }

  return (
    <div data-rascunho="registro-cultivo" className="space-y-3">
      <div className="flex flex-wrap gap-1">
        {TIPOS_REGISTRO.filter((t) => t.manual).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTipo(t.id);
              setVals({});
            }}
            className={cn("rounded-full border px-2.5 py-1 text-xs", tipo === t.id ? "border-accent bg-accent/15 text-accent" : "border-line text-muted")}
          >
            {t.emoji} {t.rotulo}
          </button>
        ))}
      </div>

      {!fixa && plantas.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <span className="text-muted">Em:</span>
          {plantas.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setAlvo((s) => (s.has(p.id) ? new Set([...s].filter((x) => x !== p.id)) : new Set([...s, p.id])))}
              className={cn("rounded-md border px-2 py-0.5", alvo.has(p.id) ? "border-emerald-500/60 text-emerald-200" : "border-line text-faint")}
            >
              {p.nome}
            </button>
          ))}
          {ambienteId && <span className="text-faint">{alvo.size ? "" : "(só no ambiente)"}</span>}
        </div>
      )}

      {CAMPOS[tipo] && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {CAMPOS[tipo]!.map(([k, r, ph]) => (
            <label key={k} className="space-y-0.5">
              <span className="text-[11px] text-muted">{r}</span>
              <Input inputMode="decimal" value={vals[k] ?? ""} placeholder={ph} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} className="py-1.5" />
            </label>
          ))}
        </div>
      )}

      {v !== null && (
        <p
          className={cn(
            "text-xs",
            fase && avaliarVpd(v, fase) === "ideal" ? "text-emerald-300" : fase ? "text-orange-300" : "text-muted",
          )}
        >
          VPD {v.toLocaleString("pt-BR")} kPa
          {fase && ` · ${avaliarVpd(v, fase) === "ideal" ? "ideal para a fase" : avaliarVpd(v, fase) === "baixo" ? "baixo (ar muito úmido)" : "alto (ar muito seco)"}`}
        </p>
      )}

      {tipo === "nutrientes" && (
        <div className="space-y-1.5">
          {itens.map((it, i) => (
            <div key={i} className="grid grid-cols-[1fr_90px_auto_auto] items-center gap-1.5">
              <Input value={it.nome} placeholder="Nutriente" onChange={(e) => setItens(itens.map((x, k) => (k === i ? { ...x, nome: e.target.value } : x)))} className="py-1.5" />
              <Input value={it.ml_l} inputMode="decimal" placeholder="ml/L" onChange={(e) => setItens(itens.map((x, k) => (k === i ? { ...x, ml_l: e.target.value } : x)))} className="py-1.5" />
              <span className="w-16 text-right text-[11px] text-muted">
                {Number.isFinite(litros) && litros > 0 && Number(it.ml_l.replace(",", ".")) > 0 ? `${diluicao(Number(it.ml_l.replace(",", ".")), litros)} ml` : ""}
              </span>
              <button type="button" onClick={() => setItens(itens.filter((_, k) => k !== i))} className="p-1 text-faint hover:text-red-400">
                <X size={13} />
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setItens([...itens, { nome: "", ml_l: "" }])} className="inline-flex items-center gap-1 text-xs text-accent">
            <Plus size={12} /> Nutriente
          </button>
        </div>
      )}

      <Textarea rows={2} value={nota} maxLength={2000} onChange={(e) => setNota(e.target.value)} placeholder="Nota (opcional)" />
      <div className="flex flex-wrap items-center gap-2">
        <Input type="datetime-local" value={em} onChange={(e) => setEm(e.target.value)} className="w-auto py-1.5" />
        <label className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs text-muted hover:text-fg">
          📷 {foto ? foto.name.slice(0, 18) : "Foto"}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
        </label>
        <button type="button" onClick={salvar} disabled={pendente} className="ml-auto rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">
          {pendente ? "Salvando…" : "Registrar"}
        </button>
      </div>
      <Erro>{erro}</Erro>
    </div>
  );
}
