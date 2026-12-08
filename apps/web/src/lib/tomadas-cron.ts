import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { interruptores, listarAgendamentos, type Agendamento, type Credenciais } from "@/lib/tuya";

/**
 * Parte das tomadas do disparador (roda a cada minuto quando o banco manda):
 * - na hora de ligar/desligar (+2 min), confere na Tuya se a saída obedeceu e manda o push "dá uma olhada no espaço";
 * - a cada 3 h relê os horários na Tuya (pega o que foi mudado direto no app da Tuya);
 * - se a Tuya parar de responder (ex.: plano de teste venceu), avisa uma vez e marca o alerta do Painel.
 */

export interface Envio {
  endpoint: string;
  p256dh: string;
  auth: string;
  titulo: string;
  corpo: string;
  url: string;
  tag: string;
}

interface Conta {
  owner_id: string;
  regiao: string;
  access_id: string;
  access_secret: string;
  reler: boolean;
  tinha_falha: boolean;
  tomadas: { id: string; nome: string; device_id: string; codigo: string }[];
  conferir: { id: string; tomada_id: string; hora: string; ligar: boolean }[];
  inscricoes: { endpoint: string; p256dh: string; auth: string }[];
}

export interface TarefasTomadas {
  vapid: { publica: string; privada: string; assunto: string };
  contas: Conta[];
}

/** "Base 1, Base 2 e Base 3" */
export const juntarNomes = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`);

/** Horários ativos de cada tomada, no formato do espelho do banco. */
export function horariosDoEspelho(tomadas: { id: string; device_id: string; codigo: string }[], porAparelho: Map<string, Agendamento[]>) {
  return tomadas.flatMap((t) =>
    (porAparelho.get(t.device_id) ?? [])
      .filter((a) => a.ativo)
      .flatMap((a) =>
        a.acoes
          .filter((x) => x.codigo === t.codigo && typeof x.valor === "boolean")
          .map((x) => ({
            tomada_id: t.id,
            hora: a.hora,
            ligar: x.valor as boolean,
            dias: a.dias,
            data: a.data ? `${a.data.slice(0, 4)}-${a.data.slice(4, 6)}-${a.data.slice(6, 8)}` : null,
          })),
      ),
  );
}

export async function processarTomadas(sb: SupabaseClient, segredo: string, t: TarefasTomadas): Promise<Envio[]> {
  const envios: Envio[] = [];
  for (const conta of t.contas) {
    const c: Credenciais = { regiao: conta.regiao, access_id: conta.access_id, access_secret: conta.access_secret };
    const aparelhos = [...new Set(conta.tomadas.map((x) => x.device_id))];
    const precisaHorarios = conta.reler || conta.conferir.length > 0;

    const estados = new Map<string, Map<string, boolean>>();
    const horarios = new Map<string, Agendamento[]>();
    let falha: string | null = null;
    await Promise.all(
      aparelhos.map(async (d) => {
        try {
          const [st, ags] = await Promise.all([interruptores(c, d), precisaHorarios ? listarAgendamentos(c, d) : Promise.resolve(null)]);
          estados.set(d, new Map(st.map((x) => [x.codigo, x.ligado])));
          if (ags) horarios.set(d, ags);
        } catch (e) {
          falha ??= (e as Error).message;
        }
      }),
    );
    const leuHorarios = precisaHorarios && horarios.size === aparelhos.length;
    const espelho = leuHorarios ? horariosDoEspelho(conta.tomadas, horarios) : null;

    // Conferências: obedeceu? (horário apagado na Tuya depois da última leitura = não avisa)
    const conferencias: { id: string; resultado: "ok" | "errado" | "falha"; detalhe: string; tomada: string; hora: string; ligar: boolean; avisar: boolean }[] = [];
    for (const k of conta.conferir) {
      const tom = conta.tomadas.find((x) => x.id === k.tomada_id);
      if (!tom) continue;
      const aindaExiste = !espelho || espelho.some((h) => h.tomada_id === k.tomada_id && h.hora === k.hora && h.ligar === k.ligar);
      const ligado = estados.get(tom.device_id)?.get(tom.codigo);
      if (!aindaExiste) conferencias.push({ id: k.id, resultado: "ok", detalhe: "horário não existe mais na Tuya", tomada: tom.nome, hora: k.hora, ligar: k.ligar, avisar: false });
      else if (ligado === undefined) conferencias.push({ id: k.id, resultado: "falha", detalhe: falha ?? "sem resposta da tomada", tomada: tom.nome, hora: k.hora, ligar: k.ligar, avisar: true });
      else
        conferencias.push({
          id: k.id,
          resultado: ligado === k.ligar ? "ok" : "errado",
          detalhe: ligado === k.ligar ? (k.ligar ? "ligou" : "desligou") : k.ligar ? "continuou desligada" : "continuou ligada",
          tomada: tom.nome,
          hora: k.hora,
          ligar: k.ligar,
          avisar: true,
        });
    }

    // Um aviso por horário (as 4 saídas que ligam às 00:30 viram uma notificação só).
    const grupos = new Map<string, typeof conferencias>();
    for (const x of conferencias.filter((y) => y.avisar)) grupos.set(`${x.hora}-${x.ligar}`, [...(grupos.get(`${x.hora}-${x.ligar}`) ?? []), x]);
    const mensagens: { titulo: string; corpo: string; tag: string }[] = [];
    for (const [chave, xs] of grupos) {
      const { hora, ligar } = xs[0]!;
      const ok = xs.filter((x) => x.resultado === "ok").map((x) => x.tomada);
      const errado = xs.filter((x) => x.resultado === "errado").map((x) => x.tomada);
      const semResposta = xs.filter((x) => x.resultado === "falha").map((x) => x.tomada);
      const verbo = ligar ? "ligou" : "desligou";
      let titulo: string;
      const linhas: string[] = [];
      if (errado.length) {
        titulo = `⚠️ ${juntarNomes(errado)} NÃO ${verbo} · ${hora}`;
        linhas.push(`${juntarNomes(errado)} ${ligar ? "continua desligada" : "continua ligada"}. Confira o espaço agora!`);
      } else if (semResposta.length) {
        titulo = `⚠️ Não deu para conferir as tomadas · ${hora}`;
        linhas.push(`Era para ${ligar ? "ligar" : "desligar"} ${juntarNomes(semResposta)}, mas a Tuya não respondeu. Confira o espaço.`);
      } else {
        titulo = ligar ? `💡 Luz ligou · ${hora}` : `🌙 Luz desligou · ${hora}`;
        linhas.push(`${juntarNomes(ok)} ${ligar ? "ligada(s)" : "desligada(s)"} ✓. Dá uma olhada no espaço.`);
      }
      if ((errado.length || semResposta.length) && ok.length) linhas.push(`OK: ${juntarNomes(ok)}.`);
      mensagens.push({ titulo, corpo: linhas.join("\n"), tag: `tomadas-${chave}` });
    }

    // Tuya caiu (e ainda não tinha avisado) / voltou.
    if (falha && !conta.tinha_falha && !mensagens.length)
      mensagens.push({
        titulo: "⚠️ O sistema perdeu contato com as tomadas",
        corpo: `A Tuya não respondeu (${String(falha).slice(0, 120)}). Os horários do app Tuya continuam valendo; confira o espaço e a tela Tomadas.`,
        tag: "tomadas-falha",
      });
    if (!falha && conta.tinha_falha)
      mensagens.push({ titulo: "✅ Tomadas de volta", corpo: "O sistema voltou a falar com as tomadas.", tag: "tomadas-falha" });

    for (const m of mensagens) for (const s of conta.inscricoes) envios.push({ ...s, ...m, url: "/tomadas" });

    const estadosLidos = conta.tomadas.flatMap((x) => {
      const v = estados.get(x.device_id)?.get(x.codigo);
      return v === undefined ? [] : [{ tomada_id: x.id, ligada: v }];
    });
    await sb.rpc("tomadas_registrar", {
      p_segredo: segredo,
      p_owner: conta.owner_id,
      p_dados: {
        conferencias: conferencias.map((x) => ({ id: x.id, resultado: x.resultado, detalhe: x.detalhe })),
        estados: estadosLidos,
        ...(espelho ? { horarios: espelho } : {}),
        falha,
      },
    });
  }
  return envios;
}
