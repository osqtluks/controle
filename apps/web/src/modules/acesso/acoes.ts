"use server";

import { headers } from "next/headers";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { descreverAparelho, type Situacao } from "./tipos";

type R<T = object> = ({ ok: true } & T) | { erro: string };

export async function lerSituacao(): Promise<Situacao | null> {
  const sb = await createClient();
  const { data, error } = await sb.rpc("acesso_situacao");
  return error ? null : (data as Situacao);
}

/** Este aparelho pede acesso: devolve o link que vira QR (vale 2 minutos). */
export async function pedirAcesso(): Promise<R<{ url: string; expira: string }>> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || h.get("x-real-ip") || null;
  const sb = await createClient();
  const { data, error } = await sb.rpc("acesso_pedir", { p_aparelho: descreverAparelho(h.get("user-agent")), p_ip: ip });
  if (error) return { erro: error.message };
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const d = data as { codigo: string; expira: string };
  return { ok: true, url: `${proto}://${host}/aprovar?c=${d.codigo}`, expira: d.expira };
}

export async function conferirPin(pin: string): Promise<{ ok: boolean; restam?: number; bloqueado_ate?: string | null; desconectado?: boolean; erro?: string }> {
  if (!/^[0-9]{4,12}$/.test(pin)) return { ok: false, erro: "Digite só números (4 a 12)." };
  const sb = await createClient();
  const { data, error } = await sb.rpc("pin_conferir", { p_pin: pin });
  if (error) return { ok: false, erro: error.message };
  const r = data as { ok: boolean; restam?: number; bloqueado_ate?: string | null; desconectado?: boolean };
  if (r.desconectado) await sb.auth.signOut({ scope: "local" }).catch(() => {});
  return r;
}

export async function trancar() {
  const sb = await createClient();
  await sb.rpc("pin_trancar");
}

/** Mantém desbloqueado enquanto usa. false = já trancou (pedir a senha rápida). */
export async function manter(): Promise<boolean> {
  const sb = await createClient();
  const { data, error } = await sb.rpc("pin_manter");
  return error ? false : data !== false;
}

export async function recuperar(codigo: string): Promise<R> {
  const c = codigo.trim().toUpperCase().replace(/[^0-9A-F]/g, "");
  if (c.length !== 10) return { erro: "O código de recuperação tem 10 letras/números." };
  const sb = await createClient();
  const { error } = await sb.rpc("acesso_recuperar", { p_codigo: c });
  if (error) return { erro: error.message };
  const s = await lerSituacao();
  if (!s?.liberado || s.tipo !== "celular") return { erro: "Código errado (5 erros seguidos bloqueiam por 1 hora)." };
  return { ok: true };
}

export async function tornarCelular(): Promise<R<{ codigos: string[] }>> {
  const sb = await createClient();
  const { data, error } = await sb.rpc("acesso_tornar_celular");
  if (error) return { erro: error.message };
  refresh();
  return { ok: true, codigos: data as string[] };
}

export async function verPedido(codigo: string): Promise<R<{ aparelho: string | null; ip: string | null; pedido_em: string; pc_minutos: number; conta: string | null }>> {
  const sb = await createClient();
  const { data, error } = await sb.rpc("acesso_ver_pedido", { p_codigo: codigo });
  if (error) return { erro: error.message };
  return { ok: true, ...(data as { aparelho: string | null; ip: string | null; pedido_em: string; pc_minutos: number; conta: string | null }) };
}

export async function aprovar(codigo: string, tipo: "pc" | "celular"): Promise<R> {
  const sb = await createClient();
  const { error } = await sb.rpc("acesso_aprovar", { p_codigo: codigo, p_tipo: tipo });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

/** Libera pela lista do celular, sem ler o QR (pedido de até 10 min, de qualquer sessão). */
export async function liberarPedido(sessao: string, tipo: "pc" | "celular"): Promise<R> {
  const sb = await createClient();
  const { error } = await sb.rpc("acesso_liberar", { p_sessao: sessao, p_tipo: tipo });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function desconectar(sessao: string): Promise<R> {
  const sb = await createClient();
  const { error } = await sb.rpc("acesso_desconectar", { p_sessao: sessao });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function configurarPc(minutos: number): Promise<R> {
  const sb = await createClient();
  const { error } = await sb.rpc("acesso_configurar", { p_pc_minutos: minutos });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function definirPin(d: { atual: string; novo: string; minutos: number; aoAbrir: boolean; tirar: boolean }): Promise<R> {
  if (d.novo && !/^[0-9]{4,12}$/.test(d.novo)) return { erro: "A senha rápida tem que ter de 4 a 12 números." };
  const sb = await createClient();
  const { error } = await sb.rpc("pin_definir", {
    p_atual: d.atual || null,
    p_novo: d.novo || null,
    p_minutos: d.minutos,
    p_ao_abrir: d.aoAbrir,
    p_tirar: d.tirar,
  });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function sair() {
  const sb = await createClient();
  await sb.auth.signOut({ scope: "local" });
  redirect("/login");
}
