"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { BellOff, Clock, MapPin, Star } from "lucide-react";
import { toast } from "sonner";
import { formatBRL, formatLucro, lucroEntrega, parseBRL } from "@ct/core";
import { Campo, Erro, Input, Select, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { formatDataHora } from "@/lib/datas";
import { adiarAviso, confirmarEntrega, definirEntrega, descartarAviso, desfazerEntrega } from "../acoes";
import type { Entrega } from "../tipos";

/** "agora" em horário local, no formato do <input type=datetime-local>. */
function agoraLocal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

const centsTexto = (c: number) => (c ? (c / 100).toFixed(2).replace(".", ",") : "");

export function Estrelas({ valor, mudar, tam = 22 }: { valor: number | null; mudar?: (n: number) => void; tam?: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!mudar}
          onClick={() => mudar?.(n)}
          aria-label={`${n} estrela(s)`}
          className={cn(!mudar && "cursor-default")}
        >
          <Star size={tam} className={cn(valor && n <= valor ? "fill-amber-400 text-amber-400" : "text-white/20")} />
        </button>
      ))}
    </span>
  );
}

/**
 * Card de entrega/retirada pendente: confirma com horário, nota, detalhes, frete,
 * quanto o entregador cobrou e se já foi pago (ou fica em haver).
 */
export function ConfirmarEntrega({ e, entregadores }: { e: Entrega; entregadores: { id: string; nome: string; eu?: boolean }[] }) {
  const entrega = e.modo === "entrega";
  const [aberto, setAberto] = useState(false);
  const [quando, setQuando] = useState(agoraLocal);
  const [nota, setNota] = useState<number | null>(null);
  const [detalhes, setDetalhes] = useState("");
  const [entregador, setEntregador] = useState(e.entregador_id ?? "");
  const [frete, setFrete] = useState(centsTexto(e.venda.frete_cents));
  const [custo, setCusto] = useState("");
  const [pago, setPago] = useState(false);
  const [forma, setForma] = useState("pix");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const fiado = e.venda.pagamento === "fiado";
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const minutos = Math.max(0, Math.floor((agora - new Date(e.created_at).getTime()) / 60000));
  const souEu = entregadores.some((x) => x.eu && x.id === entregador);
  const lucro = lucroEntrega(parseBRL(frete) ?? 0, souEu ? 0 : (parseBRL(custo) ?? 0));

  function confirmar() {
    setErro(null);
    iniciar(async () => {
      if (entrega && entregador !== (e.entregador_id ?? "")) {
        const r = await definirEntrega(e.venda_id, { modo: "entrega", entregador_id: entregador || null, frete: fiado ? centsTexto(e.venda.frete_cents) : frete });
        if ("erro" in r) return setErro(r.erro);
      }
      const r = await confirmarEntrega(e.id, {
        feita_em: new Date(quando).toISOString(),
        nota,
        detalhes,
        custo: entrega && !souEu ? custo : "",
        pago: souEu ? false : pago,
        forma,
        frete: entrega && !fiado ? frete : null,
      });
      if ("erro" in r) return setErro(r.erro);
      toast.success(entrega ? "Entrega confirmada." : "Retirada confirmada.");
    });
  }

  /** Não quero dizer: fica entendido que fui eu (entrega) ou que já retirou. */
  function descartar() {
    iniciar(async () => {
      const r = await descartarAviso(e.id);
      if ("erro" in r) return void toast.error(r.erro);
      toast.success(entrega ? "Aviso descartado: ficou como entregue por você (o frete é todo seu)." : "Aviso descartado: ficou como retirado.", {
        duration: 10_000,
        action: { label: "Desfazer", onClick: () => void desfazerEntrega(e.id) },
      });
    });
  }

  function adiar(min: number) {
    iniciar(async () => {
      const r = await adiarAviso(e.id, min);
      if ("erro" in r) toast.error(r.erro);
      else toast(`Aviso adiado por ${min} min.`);
    });
  }

  return (
    <div className={cn("rounded-xl border p-3", entrega ? "border-sky-500/40 bg-sky-500/5" : "border-amber-400/40 bg-amber-400/5")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold">
            {entrega ? "🛵 Essa entrega já foi feita?" : "🔔 O cliente já retirou?"}{" "}
            <Link href={`/vendas/${e.venda_id}`} className="font-normal text-accent hover:underline">
              Venda #{e.venda.numero}
            </Link>
          </div>
          <div className="text-xs text-muted">
            {e.venda.cliente?.nome ?? "Sem cliente"} · {formatBRL(e.venda.total_cents + e.venda.frete_cents)}
            {entrega && ` · ${e.entregador?.nome ?? "sem entregador"}`} ·{" "}
            <span className={cn(minutos >= 30 && "font-semibold text-red-300")}>
              <Clock size={11} className="mr-0.5 inline" />
              há {minutos} min
            </span>
          </div>
          {entrega && e.venda.cliente?.endereco && (
            <div className="mt-0.5 flex items-start gap-1 text-[11px] text-faint">
              <MapPin size={11} className="mt-0.5 shrink-0" />
              {e.venda.cliente.endereco}
              {e.venda.cliente.referencia && ` · ${e.venda.cliente.referencia}`}
            </div>
          )}
        </div>
        {!aberto && (
          <div className="flex gap-1.5">
            <button type="button" onClick={() => adiar(30)} title="Adiar aviso 30 min" className="rounded-lg border border-line p-2 text-muted hover:text-fg">
              <BellOff size={15} />
            </button>
            <button
              type="button"
              disabled={pendente}
              onClick={descartar}
              title={entrega ? "Descartar: fica como entregue por mim" : "Descartar: fica como retirado"}
              className="rounded-lg border border-line px-3 py-1.5 text-sm text-muted hover:text-fg disabled:opacity-50"
            >
              Descartar
            </button>
            <button type="button" onClick={() => setAberto(true)} className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-black">
              {entrega ? "Sim, foi entregue" : "Sim, retirou"}
            </button>
          </div>
        )}
      </div>

      {aberto && (
        <div className="mt-3 space-y-3 border-t border-line/60 pt-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <Campo rotulo={entrega ? "Horário da entrega" : "Horário da retirada"}>
              <Input type="datetime-local" value={quando} onChange={(x) => setQuando(x.target.value)} />
            </Campo>
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted">Nota {entrega ? "da entrega" : "do atendimento"}</span>
              <div className="py-1.5">
                <Estrelas valor={nota} mudar={setNota} />
              </div>
            </div>
          </div>

          {entrega && (
            <>
              <div className="grid gap-2 sm:grid-cols-3">
                <Campo rotulo="Quem entregou">
                  <Select value={entregador} onChange={(x) => setEntregador(x.target.value)}>
                    <option value="">Escolher…</option>
                    {entregadores.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nome}
                      </option>
                    ))}
                  </Select>
                </Campo>
                <Campo rotulo="Cobrei do cliente (frete)" dica={fiado ? "Venda fiado: frete já está na conta." : undefined}>
                  <Input inputMode="decimal" value={frete} disabled={fiado} onChange={(x) => setFrete(x.target.value)} placeholder="0,00" />
                </Campo>
                {!souEu && (
                  <Campo rotulo="Entregador cobrou">
                    <Input inputMode="decimal" value={custo} onChange={(x) => setCusto(x.target.value)} placeholder="0,00" />
                  </Campo>
                )}
              </div>
              {souEu ? (
                <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                  Fui eu: não tem entregador para pagar, o frete ({formatBRL(parseBRL(frete) ?? 0)}) fica todo com você.
                </p>
              ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={pago}
                  onClick={() => setPago((v) => !v)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-1 py-1 pr-3 text-xs font-bold",
                    pago ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300" : "border-orange-500/60 bg-orange-500/15 text-orange-300",
                  )}
                >
                  <span className={cn("size-5 rounded-full transition-all", pago ? "bg-emerald-400" : "bg-orange-400")} />
                  {pago ? "PAGO AO ENTREGADOR" : "EM HAVER"}
                </button>
                {pago && (
                  <Select value={forma} onChange={(x) => setForma(x.target.value)} className="w-auto py-1.5">
                    <option value="pix">Pix</option>
                    <option value="dinheiro">Dinheiro</option>
                    <option value="transferencia">Transferência</option>
                    <option value="outro">Outro</option>
                  </Select>
                )}
                {!pago && <span className="text-[11px] text-muted">Fica devendo; se ele tiver crédito, abate na hora.</span>}
                <span className={cn("ml-auto text-xs", lucro < 0 ? "text-red-300" : "text-emerald-300")}>
                  Lucro da entrega: {formatLucro(lucro)}
                </span>
              </div>
              )}
            </>
          )}

          <Campo rotulo="Detalhes (opcional)">
            <Textarea rows={2} value={detalhes} maxLength={1000} onChange={(x) => setDetalhes(x.target.value)} placeholder="ex.: atrasou 15 min, cliente pediu para deixar na portaria" />
          </Campo>
          <Erro>{erro}</Erro>
          <div className="flex gap-2">
            <button type="button" onClick={confirmar} disabled={pendente} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">
              {pendente ? "Salvando…" : "Confirmar"}
            </button>
            <button type="button" onClick={() => setAberto(false)} className="rounded-lg border border-line px-4 py-2 text-sm">
              Cancelar
            </button>
          </div>
        </div>
      )}
      {!aberto && e.proximo_aviso && (
        <div className="mt-1 text-[10px] text-faint">
          {e.avisos > 0 ? `${e.avisos} aviso(s) enviado(s) · ` : ""}próximo aviso às {formatDataHora(e.proximo_aviso).slice(11)}
        </div>
      )}
    </div>
  );
}
