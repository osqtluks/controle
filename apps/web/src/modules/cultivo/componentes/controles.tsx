"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { FASES, type FaseCultivo } from "@ct/core";
import { Campo, Erro, Input, Select, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { arquivarPlanta, mudarFase, salvarAmbiente } from "../acoes";
import { TIPO_AMBIENTE, type Ambiente, type Planta } from "../tipos";
import { FormPlanta } from "./form-planta";

/** Linha de fases: toque numa fase para mudar (fica registrado no diário; tocar de volta desfaz). */
export function LinhaFases({ plantaId, fase, hoje }: { plantaId: string; fase: FaseCultivo; hoje: string }) {
  const [pendente, iniciar] = useTransition();
  const idx = FASES.findIndex((f) => f.id === fase);
  const mudar = (para: FaseCultivo) =>
    iniciar(async () => {
      const r = await mudarFase(plantaId, para, hoje);
      if ("erro" in r) return void toast.error(r.erro);
      toast.success(`Fase: ${FASES.find((f) => f.id === para)?.rotulo}`, {
        action: { label: "Desfazer", onClick: () => mudarFase(plantaId, fase, hoje) },
      });
    });
  return (
    <div className="flex flex-wrap gap-1">
      {FASES.map((f, i) => (
        <button
          key={f.id}
          type="button"
          disabled={pendente || f.id === fase}
          onClick={() => mudar(f.id)}
          className={cn(
            "rounded-full border px-2.5 py-1 text-xs",
            f.id === fase ? "border-emerald-400 bg-emerald-500/20 font-semibold text-emerald-200" : i < idx ? "border-line text-muted" : "border-dashed border-line text-faint hover:text-fg",
          )}
        >
          {f.emoji} {f.rotulo}
        </button>
      ))}
    </div>
  );
}

export function EditarPlanta({ planta, ambientes, hoje }: { planta: Planta; ambientes: Ambiente[]; hoje: string }) {
  const [aberto, setAberto] = useState(false);
  const [, iniciar] = useTransition();
  const arquivar = () =>
    iniciar(async () => {
      const r = await arquivarPlanta(planta.id, !planta.arquivada);
      if ("erro" in r) return void toast.error(r.erro);
      toast(planta.arquivada ? "Planta de volta." : "Planta arquivada.", {
        action: planta.arquivada ? undefined : { label: "Desfazer", onClick: () => arquivarPlanta(planta.id, false) },
      });
    });
  if (!aberto)
    return (
      <div className="flex gap-2">
        <button type="button" onClick={() => setAberto(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm hover:bg-hover">
          <Pencil size={14} /> Editar
        </button>
        <button type="button" onClick={arquivar} className="rounded-lg border border-line px-3 py-2 text-sm text-muted hover:text-fg">
          {planta.arquivada ? "Desarquivar" : "Arquivar"}
        </button>
      </div>
    );
  return (
    <div className="w-full rounded-xl border border-accent/40 bg-card p-4">
      <FormPlanta planta={planta} ambientes={ambientes} hoje={hoje} fechar={() => setAberto(false)} />
    </div>
  );
}

export function FormAmbiente({ ambiente, fechar }: { ambiente?: Ambiente; fechar?: () => void }) {
  const router = useRouter();
  const [nome, setNome] = useState(ambiente?.nome ?? "");
  const [tipo, setTipo] = useState<Ambiente["tipo"]>(ambiente?.tipo ?? "indoor");
  const [altura, setAltura] = useState(String(ambiente?.altura_cm ?? ""));
  const [luz, setLuz] = useState(ambiente?.luz ?? "");
  const [watts, setWatts] = useState(String(ambiente?.luz_watts ?? ""));
  const [notas, setNotas] = useState(ambiente?.notas ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const salvar = () =>
    iniciar(async () => {
      const r = await salvarAmbiente({ id: ambiente?.id, nome, tipo, altura_cm: Number(altura) || null, luz, luz_watts: Number(watts) || null, notas, arquivado: ambiente?.arquivado });
      if ("erro" in r) return setErro(r.erro);
      toast.success("Ambiente salvo.");
      if (ambiente) fechar?.();
      else router.push(`/cultivo/ambientes/${r.id}`);
    });
  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <Campo rotulo="Nome *">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex.: Tenda 120" />
        </Campo>
        <Campo rotulo="Tipo">
          <Select value={tipo} onChange={(e) => setTipo(e.target.value as Ambiente["tipo"])}>
            {Object.entries(TIPO_AMBIENTE).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Campo>
        <Campo rotulo="Altura (cm)">
          <Input inputMode="numeric" value={altura} onChange={(e) => setAltura(e.target.value)} />
        </Campo>
        <div className="grid grid-cols-[1fr_90px] gap-2">
          <Campo rotulo="Luz">
            <Input value={luz} onChange={(e) => setLuz(e.target.value)} placeholder="ex.: LED quantum board" />
          </Campo>
          <Campo rotulo="Watts">
            <Input inputMode="numeric" value={watts} onChange={(e) => setWatts(e.target.value)} />
          </Campo>
        </div>
      </div>
      <Textarea rows={2} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Notas (exaustor, umidificador…)" />
      <Erro>{erro}</Erro>
      <div className="flex gap-2">
        <button type="button" onClick={salvar} disabled={pendente} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">
          {ambiente ? "Salvar" : "Criar e desenhar"}
        </button>
        {fechar && (
          <button type="button" onClick={fechar} className="rounded-lg border border-line px-4 py-2 text-sm">
            Cancelar
          </button>
        )}
      </div>
    </div>
  );
}

/** Botões "+ Planta" e "+ Ambiente" do painel do cultivo. */
export function NovosCultivo({ ambientes, hoje }: { ambientes: Ambiente[]; hoje: string }) {
  const [aberto, setAberto] = useState<"planta" | "ambiente" | null>(null);
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <button type="button" onClick={() => setAberto(aberto === "planta" ? null : "planta")} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-black">
          <Plus size={15} /> Planta
        </button>
        <button type="button" onClick={() => setAberto(aberto === "ambiente" ? null : "ambiente")} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm hover:bg-hover">
          <Plus size={15} /> Ambiente
        </button>
      </div>
      {aberto && (
        <div className="rounded-xl border border-accent/40 bg-card p-4">
          {aberto === "planta" ? <FormPlanta ambientes={ambientes} hoje={hoje} fechar={() => setAberto(null)} /> : <FormAmbiente fechar={() => setAberto(null)} />}
        </div>
      )}
    </div>
  );
}
