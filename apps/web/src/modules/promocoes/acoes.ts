"use server";

import { refresh } from "next/cache";
import type { AlvoPromo, ClassePromo, ClientesPromo, MinimoPromo, ValorPromo } from "@ct/core";
import { createClient } from "@/lib/supabase/server";

type Resultado = { ok: true; id?: string } | { erro: string };

export interface PromocaoForm {
  id?: string;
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
}

const inteiro = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const UUID = /^[0-9a-f-]{36}$/i;

/** Confere tudo e devolve só os campos conhecidos (nunca o objeto do cliente inteiro). */
function validar(f: PromocaoForm): { erro: string } | { linha: Omit<PromocaoForm, "id"> } {
  const nome = String(f.nome ?? "").trim().slice(0, 60);
  if (!nome) return { erro: "Dê um nome à promoção." };
  if (!["produtos", "pedido", "frete"].includes(f.classe)) return { erro: "Escolha onde o desconto vale." };

  let valor: ValorPromo;
  const v = f.valor;
  if (f.classe === "frete") valor = { tipo: "freteGratis" };
  else if (v?.tipo === "percent" && inteiro(v.bps, 1, 10000)) valor = { tipo: "percent", bps: v.bps };
  else if (v?.tipo === "fixo" && inteiro(v.cents, 1, 100_000_000)) valor = { tipo: "fixo", cents: v.cents };
  else if (v?.tipo === "porGrama" && f.classe === "produtos" && inteiro(v.centsPorGrama, 0, 10_000_000)) valor = { tipo: "porGrama", centsPorGrama: v.centsPorGrama };
  else if (v?.tipo === "leveGanhe" && f.classe === "produtos" && inteiro(v.compraDg, 1, 100_000) && inteiro(v.ganhaDg, 1, 100_000) && inteiro(v.bps, 1, 10000))
    valor = { tipo: "leveGanhe", compraDg: v.compraDg, ganhaDg: v.ganhaDg, bps: v.bps };
  else return { erro: "Valor do desconto inválido." };

  let alvo: AlvoPromo = { tipo: "todos" };
  if (f.classe === "produtos" && f.alvo?.tipo === "produtos") {
    const ids = (f.alvo.ids ?? []).filter((x) => UUID.test(String(x))).slice(0, 200);
    if (!ids.length) return { erro: "Escolha pelo menos um produto." };
    alvo = { tipo: "produtos", ids };
  } else if (f.classe === "produtos" && f.alvo?.tipo === "categorias") {
    const nomes = (f.alvo.nomes ?? []).map((n) => String(n).trim().slice(0, 60)).filter(Boolean).slice(0, 50);
    if (!nomes.length) return { erro: "Escolha pelo menos uma categoria." };
    alvo = { tipo: "categorias", nomes };
  }

  let minimo: MinimoPromo = { tipo: "nenhum" };
  if (f.minimo?.tipo === "gramas" && inteiro(f.minimo.dg, 1, 1_000_000)) minimo = { tipo: "gramas", dg: f.minimo.dg };
  else if (f.minimo?.tipo === "valor" && inteiro(f.minimo.cents, 1, 1_000_000_000)) minimo = { tipo: "valor", cents: f.minimo.cents };

  let clientes: ClientesPromo = { tipo: "todos" };
  const c = f.clientes;
  if (c?.tipo === "pessoas") {
    const ids = (c.ids ?? []).filter((x) => UUID.test(String(x))).slice(0, 500);
    if (!ids.length) return { erro: "Escolha pelo menos uma pessoa." };
    clientes = { tipo: "pessoas", ids };
  } else if (c?.tipo === "novos") clientes = { tipo: "novos" };
  else if (c?.tipo === "sumidos" && inteiro(c.dias, 1, 3650)) clientes = { tipo: "sumidos", dias: c.dias };
  else if (c?.tipo === "nCompraMes" && inteiro(c.n, 1, 31)) clientes = { tipo: "nCompraMes", n: c.n };
  else if (c?.tipo === "marcacao" && ["colaborador", "entregador"].includes(c.flag)) clientes = { tipo: "marcacao", flag: c.flag };

  const inicio = f.inicio && DATA.test(f.inicio) ? f.inicio : null;
  const fim = f.fim && DATA.test(f.fim) ? f.fim : null;
  if (inicio && fim && fim < inicio) return { erro: "O fim vem antes do início." };
  const temHora = !!(f.hora_de && f.hora_ate);
  if (temHora && (!HORA.test(f.hora_de!) || !HORA.test(f.hora_ate!))) return { erro: "Horário inválido." };
  const dias = [...new Set((f.dias ?? []).filter((d) => inteiro(d, 0, 6)))].sort();
  const limite_total = f.limite_total === null ? null : inteiro(f.limite_total, 1, 1_000_000) ? f.limite_total : null;
  const limite_por_cliente = f.limite_por_cliente === null ? null : inteiro(f.limite_por_cliente, 1, 1000) ? f.limite_por_cliente : null;

  return {
    linha: {
      nome,
      ativa: f.ativa === true,
      classe: f.classe,
      valor,
      alvo,
      minimo,
      clientes,
      inicio,
      fim,
      dias,
      hora_de: temHora ? f.hora_de : null,
      hora_ate: temHora ? f.hora_ate : null,
      limite_total,
      limite_por_cliente,
      combina: { produtos: !!f.combina?.produtos, pedido: !!f.combina?.pedido, frete: !!f.combina?.frete },
      prioridade: inteiro(f.prioridade, 0, 1000) ? f.prioridade : 10,
    },
  };
}

export async function salvarPromocao(f: PromocaoForm): Promise<Resultado> {
  const r = validar(f);
  if ("erro" in r) return r;
  const sb = await createClient();
  if (f.id) {
    const { error } = await sb.from("promocoes").update({ ...r.linha, updated_at: new Date().toISOString() }).eq("id", f.id);
    if (error) return { erro: error.message };
    refresh();
    return { ok: true, id: f.id };
  }
  const { data, error } = await sb.from("promocoes").insert(r.linha).select("id").single();
  if (error) return { erro: error.message };
  refresh();
  return { ok: true, id: data.id };
}

export async function ativarPromocao(id: string, ativa: boolean): Promise<Resultado> {
  const sb = await createClient();
  const { error } = await sb.from("promocoes").update({ ativa, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Exclui = arquiva (as vendas continuam ligadas a ela). Devolve como estava para o "Desfazer". */
export async function excluirPromocao(id: string): Promise<{ ativa: boolean } | { erro: string }> {
  const sb = await createClient();
  const { data } = await sb.from("promocoes").select("ativa").eq("id", id).maybeSingle();
  if (!data) return { erro: "Promoção não encontrada." };
  const { error } = await sb.from("promocoes").update({ arquivada: true, ativa: false, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { erro: error.message };
  refresh();
  return { ativa: data.ativa as boolean };
}

export async function desfazerExclusaoPromocao(id: string, ativa: boolean): Promise<Resultado> {
  const sb = await createClient();
  const { error } = await sb.from("promocoes").update({ arquivada: false, ativa, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}
