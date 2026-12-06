"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ROTULO_REPETICAO, type Repeticao } from "@ct/core";
import { Campo, Erro, Input, Select, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { criarLembrete, editarLembrete } from "../acoes";
import { ANTECEDENCIAS, type Lembrete } from "../tipos";

const ATALHOS = ["09:00", "12:00", "18:00", "20:00", "22:00"];

/** Criar ou editar lembrete. */
export function FormLembrete({
  pessoas,
  data,
  lembrete,
  fechar,
}: {
  pessoas: { id: string; nome: string }[];
  data: string;
  lembrete?: Lembrete;
  fechar: () => void;
}) {
  const [titulo, setTitulo] = useState(lembrete?.titulo ?? "");
  const [detalhes, setDetalhes] = useState(lembrete?.detalhes ?? "");
  const [dia, setDia] = useState(lembrete?.data ?? data);
  const [hora, setHora] = useState(lembrete?.hora?.slice(0, 5) ?? "");
  const [repetir, setRepetir] = useState<Repeticao>(lembrete?.repetir ?? "nao");
  const [antes, setAntes] = useState(lembrete?.avisar_antes_min ?? 0);
  const [pessoa, setPessoa] = useState(lembrete?.pessoa_id ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const d = { titulo, detalhes, data: dia, hora, repetir, avisar_antes_min: antes, pessoa_id: pessoa || null };
      const r = lembrete ? await editarLembrete(lembrete.id, d) : await criarLembrete(d);
      if ("erro" in r) return setErro(r.erro);
      toast.success(lembrete ? "Lembrete atualizado." : "Lembrete criado.");
      fechar();
    });
  }

  return (
    <div data-rascunho="lembrete" className="space-y-3 rounded-xl border border-violet-500/40 bg-violet-500/5 p-3">
      <Input value={titulo} maxLength={120} autoFocus onChange={(e) => setTitulo(e.target.value)} placeholder="ex.: Cobrar o João · Buscar encomenda" />
      <div className="grid grid-cols-2 gap-2">
        <Campo rotulo="Dia">
          <Input type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
        </Campo>
        <Campo rotulo="Hora (vazio = dia todo)">
          <Input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
        </Campo>
      </div>
      <div className="flex flex-wrap gap-1">
        {ATALHOS.map((h) => (
          <button
            key={h}
            type="button"
            onClick={() => setHora(h)}
            className={cn("rounded-md border px-2 py-1 text-xs", hora === h ? "border-violet-400 text-violet-200" : "border-line text-muted")}
          >
            {h}
          </button>
        ))}
        <button type="button" onClick={() => setHora("")} className={cn("rounded-md border px-2 py-1 text-xs", !hora ? "border-violet-400 text-violet-200" : "border-line text-muted")}>
          Dia todo
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <Campo rotulo="Repetir">
          <Select value={repetir} onChange={(e) => setRepetir(e.target.value as Repeticao)}>
            {(Object.keys(ROTULO_REPETICAO) as Repeticao[]).map((r) => (
              <option key={r} value={r}>
                {ROTULO_REPETICAO[r]}
              </option>
            ))}
          </Select>
        </Campo>
        <Campo rotulo="Avisar">
          <Select value={antes} onChange={(e) => setAntes(Number(e.target.value))}>
            {ANTECEDENCIAS.map(([m, r]) => (
              <option key={m} value={m}>
                {hora || m >= 1440 ? r : m === 0 ? "Às 8h do dia" : r}
              </option>
            ))}
          </Select>
        </Campo>
        <Campo rotulo="Pessoa (opcional)">
          <Select value={pessoa} onChange={(e) => setPessoa(e.target.value)}>
            <option value="">Ninguém</option>
            {pessoas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </Select>
        </Campo>
      </div>
      <Textarea rows={2} value={detalhes} maxLength={1000} onChange={(e) => setDetalhes(e.target.value)} placeholder="Detalhes (opcional)" />
      <Erro>{erro}</Erro>
      <div className="flex gap-2">
        <button type="button" onClick={salvar} disabled={pendente} className="rounded-lg bg-violet-400 px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">
          {pendente ? "Salvando…" : lembrete ? "Salvar" : "Criar lembrete"}
        </button>
        <button type="button" onClick={fechar} className="rounded-lg border border-line px-4 py-2 text-sm">
          Cancelar
        </button>
      </div>
    </div>
  );
}
