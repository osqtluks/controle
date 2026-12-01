import { FUSO } from "@/lib/datas";
import type { AlvoPromo, ClassePromo, ClientesPromo, ContextoPromo, MinimoPromo, Promocao, ValorPromo } from "@ct/core";

/** Linha da tabela `promocoes`. */
export interface PromocaoLinha {
  id: string;
  nome: string;
  ativa: boolean;
  classe: ClassePromo;
  valor: ValorPromo;
  alvo: AlvoPromo;
  minimo: MinimoPromo;
  clientes: ClientesPromo;
  inicio: string | null;
  fim: string | null;
  dias: number[];
  hora_de: string | null;
  hora_ate: string | null;
  limite_total: number | null;
  limite_por_cliente: number | null;
  combina: Record<ClassePromo, boolean>;
  prioridade: number;
  created_at: string;
}

export const CAMPOS_PROMO =
  "id, nome, ativa, classe, valor, alvo, minimo, clientes, inicio, fim, dias, hora_de, hora_ate, limite_total, limite_por_cliente, combina, prioridade, created_at";

export function paraCore(l: PromocaoLinha): Promocao {
  return {
    id: l.id,
    nome: l.nome,
    ativa: l.ativa,
    classe: l.classe,
    valor: l.valor,
    alvo: l.alvo,
    minimo: l.minimo,
    clientes: l.clientes,
    inicio: l.inicio,
    fim: l.fim,
    dias: l.dias ?? [],
    horaDe: l.hora_de ? l.hora_de.slice(0, 5) : null,
    horaAte: l.hora_ate ? l.hora_ate.slice(0, 5) : null,
    limiteTotal: l.limite_total,
    limitePorCliente: l.limite_por_cliente,
    combina: { produtos: !!l.combina?.produtos, pedido: !!l.combina?.pedido, frete: !!l.combina?.frete },
    prioridade: l.prioridade,
  };
}

/** Usos por promoção: total e por cliente (vendas não canceladas). */
export type UsosPromo = Record<string, { total: number; porCliente: Record<string, number> }>;

/** Dados do cliente que as promoções precisam. */
export interface ClientePromo {
  id: string;
  comprasAntes: number;
  diasSemComprar: number | null;
  comprasNoMes: number;
  flags: string[];
}

/** Agora em São Paulo (o servidor roda em UTC). */
export function agoraSP(d = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const semana = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday ?? "Sun");
  return { dia: `${p.year}-${p.month}-${p.day}`, diaSemana: semana, hora: `${p.hour}:${p.minute}` };
}

export function contextoPromo(cliente: ClientePromo | null, usos: UsosPromo, freteCents: number, agora = agoraSP()): ContextoPromo {
  return {
    ...agora,
    cliente,
    freteCents,
    usos: Object.fromEntries(Object.entries(usos).map(([id, u]) => [id, { total: u.total, doCliente: cliente ? (u.porCliente[cliente.id] ?? 0) : 0 }])),
  };
}

export const NOME_CLASSE: Record<ClassePromo, string> = { produtos: "Produtos", pedido: "Pedido", frete: "Frete" };
export const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
