import { situacaoSessoes } from "../dados";
import { SeletorSessao } from "./seletor-sessao";

/** Topo de toda página: na conta real, só o seletor; numa sessão de teste, uma faixa colorida bem visível. */
export async function BarraSessao() {
  const s = await situacaoSessoes();
  if (!s) return null;
  if (s.atual.real)
    return (
      <div className="-mt-2 mb-3 flex justify-end">
        <SeletorSessao s={s} />
      </div>
    );
  return (
    <div
      className="-mx-4 -mt-6 mb-4 flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm font-medium text-black md:-mx-8 md:px-8"
      style={{ background: s.atual.cor }}
    >
      <span>
        Sessão de teste <b>“{s.atual.nome}”</b>: nada aqui mexe nos seus dados reais.
      </span>
      <SeletorSessao s={s} />
    </div>
  );
}
