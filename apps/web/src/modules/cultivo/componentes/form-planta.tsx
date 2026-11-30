"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FASES } from "@ct/core";
import { Campo, Erro, Input, Select, Textarea } from "@/components/ui/form";
import { comprimirImagem } from "@/lib/imagem";
import { salvarPlanta } from "../acoes";
import type { Ambiente, Planta } from "../tipos";

export function FormPlanta({ planta, ambientes, hoje, fechar }: { planta?: Planta; ambientes: Ambiente[]; hoje: string; fechar?: () => void }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  return (
    <form
      className="space-y-3"
      action={(fd) =>
        iniciar(async () => {
          setErro(null);
          const f = fd.get("foto");
          if (f instanceof File && f.size > 0) fd.set("foto", await comprimirImagem(f));
          const r = await salvarPlanta(fd);
          if ("erro" in r) return setErro(r.erro);
          toast.success(planta ? "Planta salva." : "Planta criada.");
          if (planta) fechar?.();
          else router.push(`/cultivo/plantas/${r.id}`);
        })
      }
    >
      {planta && <input type="hidden" name="id" value={planta.id} />}
      <div className="grid gap-2 sm:grid-cols-2">
        <Campo rotulo="Nome *">
          <Input name="nome" required maxLength={60} defaultValue={planta?.nome} placeholder="ex.: Planta 1" />
        </Campo>
        <Campo rotulo="Genética / strain">
          <Input name="genetica" maxLength={80} defaultValue={planta?.genetica ?? ""} />
        </Campo>
        <Campo rotulo="Banco / breeder">
          <Input name="banco" maxLength={80} defaultValue={planta?.banco ?? ""} />
        </Campo>
        <div className="grid grid-cols-2 gap-2">
          <Campo rotulo="Tipo">
            <Select name="tipo" defaultValue={planta?.tipo ?? "foto"}>
              <option value="foto">Fotoperíodo</option>
              <option value="auto">Automática</option>
            </Select>
          </Campo>
          <Campo rotulo="Origem">
            <Select name="origem" defaultValue={planta?.origem ?? "semente"}>
              <option value="semente">Semente</option>
              <option value="clone">Clone</option>
            </Select>
          </Campo>
        </div>
        <Campo rotulo="Ambiente">
          <Select name="ambiente_id" defaultValue={planta?.ambiente_id ?? ambientes[0]?.id ?? ""}>
            <option value="">Nenhum</option>
            {ambientes
              .filter((a) => !a.arquivado)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
          </Select>
        </Campo>
        <div className="grid grid-cols-2 gap-2">
          <Campo rotulo="Vaso (litros)">
            <Input name="vaso_litros" inputMode="decimal" defaultValue={planta?.vaso_litros ?? ""} />
          </Campo>
          <Campo rotulo="Substrato">
            <Input name="substrato" maxLength={80} defaultValue={planta?.substrato ?? ""} placeholder="ex.: solo vivo" />
          </Campo>
        </div>
        <Campo rotulo="Começou em">
          <Input name="inicio" type="date" max={hoje} defaultValue={planta?.inicio ?? hoje} />
        </Campo>
        {!planta && (
          <Campo rotulo="Fase atual">
            <Select name="fase" defaultValue="germinacao">
              {FASES.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.emoji} {f.rotulo}
                </option>
              ))}
            </Select>
          </Campo>
        )}
        <Campo rotulo="Foto">
          <Input name="foto" type="file" accept="image/*" />
        </Campo>
      </div>
      <Campo rotulo="Notas">
        <Textarea name="notas" rows={2} defaultValue={planta?.notas ?? ""} />
      </Campo>
      <Erro>{erro}</Erro>
      <div className="flex gap-2">
        <button disabled={pendente} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">
          {pendente ? "Salvando…" : planta ? "Salvar" : "Criar planta"}
        </button>
        {fechar && (
          <button type="button" onClick={fechar} className="rounded-lg border border-line px-4 py-2 text-sm">
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
