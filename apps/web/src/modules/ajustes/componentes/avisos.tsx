"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/form";
import { salvarPrefAvisos } from "../acoes";
import { INTERVALOS_ENTREGA, type Avisos } from "../tipos";
import { Interruptor, LinhaAjuste, Pilulas } from "./controles";

export function AjustesAvisos({
  inicial,
  mostrar = { entregas: true, lembretes: true, resumo: true, tomadas: true },
}: {
  inicial: Avisos;
  /** Modo pânico: linhas de módulos escondidos não aparecem. */
  mostrar?: { entregas: boolean; lembretes: boolean; resumo: boolean; tomadas: boolean };
}) {
  const [a, setA] = useState(inicial);
  const [, iniciar] = useTransition();

  function mudar(n: Partial<Avisos>) {
    const antes = a;
    setA({ ...a, ...n });
    iniciar(async () => {
      const r = await salvarPrefAvisos(n);
      if ("erro" in r) {
        setA(antes);
        toast.error(r.erro);
      }
    });
  }

  return (
    <div className="divide-y divide-line">
      {mostrar.entregas && (
      <>
      <LinhaAjuste titulo="Entregas e retiradas pendentes" descricao="Avisa enquanto a entrega/retirada não for confirmada.">
        <Interruptor rotulo="Avisos de entregas" ligado={a.entregas_ativo} onMudar={(v) => mudar({ entregas_ativo: v })} />
      </LinhaAjuste>
      <LinhaAjuste titulo="Repetir o aviso de entrega a cada" descricao="Vale a partir do próximo aviso.">
        <Pilulas
          rotulo="Intervalo do aviso de entrega"
          desabilitado={!a.entregas_ativo}
          valor={a.entregas_min}
          onMudar={(v) => mudar({ entregas_min: v })}
          opcoes={INTERVALOS_ENTREGA.map((m) => ({ v: m, r: m < 60 ? `${m} min` : "1 h" }))}
        />
      </LinhaAjuste>
      </>
      )}
      {mostrar.lembretes && (
      <LinhaAjuste titulo="Lembretes" descricao="Aviso na hora de cada lembrete do Calendário.">
        <Interruptor rotulo="Avisos de lembretes" ligado={a.lembretes_ativo} onMudar={(v) => mudar({ lembretes_ativo: v })} />
      </LinhaAjuste>
      )}
      {mostrar.tomadas && (
      <LinhaAjuste titulo="Tomadas ligando e desligando" descricao="Na hora de cada liga/desliga, confere se a tomada obedeceu e avisa para dar uma olhada no espaço. Também avisa se o sistema perder contato com as tomadas.">
        <Interruptor rotulo="Avisos das tomadas" ligado={a.tomadas_ativo} onMudar={(v) => mudar({ tomadas_ativo: v })} />
      </LinhaAjuste>
      )}
      {mostrar.resumo && (
      <LinhaAjuste titulo="Resumo do fim do dia" descricao="Quem te deve e venceu (“já te pagou?”), entregas sem confirmar e lembretes de amanhã.">
        <div className="flex items-center gap-2">
          <Input
            type="time"
            aria-label="Hora do resumo"
            value={a.resumo_hora}
            disabled={!a.resumo_ativo}
            onChange={(e) => setA({ ...a, resumo_hora: e.target.value })}
            onBlur={(e) => e.target.value !== inicial.resumo_hora && mudar({ resumo_hora: e.target.value })}
            className="w-28 py-1.5"
          />
          <Interruptor rotulo="Resumo do fim do dia" ligado={a.resumo_ativo} onMudar={(v) => mudar({ resumo_ativo: v })} />
        </div>
      </LinhaAjuste>
      )}
    </div>
  );
}
