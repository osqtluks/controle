"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { comandar, estado, interruptores, listarAparelhos, REGIOES, testar, type EstadoTomada } from "@/lib/tuya";
import { credenciais } from "./dados";

type Resultado<T = object> = ({ ok: true } & T) | { erro: string };

async function uid(): Promise<string | null> {
  const sb = await createClient();
  const { data } = await sb.auth.getClaims();
  return (data?.claims?.sub as string | undefined) ?? null;
}

/** Salva e testa as chaves do projeto Tuya. Secret vazio = mantém o que já estava. */
export async function salvarConexao(d: { regiao: string; access_id: string; access_secret: string }): Promise<Resultado> {
  if (!REGIOES[d.regiao]) return { erro: "Escolha a região." };
  const id = d.access_id.trim();
  if (!/^[A-Za-z0-9]{10,64}$/.test(id)) return { erro: "Access ID inválido (copie do projeto na Tuya)." };
  const atual = await credenciais();
  const secret = d.access_secret.trim() || atual?.access_secret || "";
  if (!/^[A-Za-z0-9]{16,128}$/.test(secret)) return { erro: "Access Secret inválido (copie do projeto na Tuya)." };
  const dono = await uid();
  if (!dono) return { erro: "Sessão expirada." };
  try {
    await testar({ regiao: d.regiao, access_id: id, access_secret: secret });
  } catch (e) {
    return { erro: `As chaves não funcionaram: ${(e as Error).message}` };
  }
  const sb = await createClient();
  const { error } = await sb
    .from("tuya_conexoes")
    .upsert({ owner_id: dono, regiao: d.regiao, access_id: id, access_secret: secret, testada_em: new Date().toISOString(), updated_at: new Date().toISOString() });
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function desconectar(): Promise<Resultado> {
  const sb = await createClient();
  const { error } = await sb.from("tuya_conexoes").delete().not("owner_id", "is", null);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true };
}

export async function aparelhosDaConta(): Promise<Resultado<{ aparelhos: { id: string; nome: string; online: boolean; categoria: string }[] }>> {
  const c = await credenciais();
  if (!c) return { erro: "Conecte a conta Tuya primeiro." };
  try {
    return { ok: true, aparelhos: await listarAparelhos(c) };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

/** Quais interruptores o aparelho tem (régua: uma tomada por interruptor). */
export async function interruptoresDoAparelho(deviceId: string): Promise<Resultado<{ interruptores: { codigo: string; ligado: boolean }[] }>> {
  const c = await credenciais();
  if (!c) return { erro: "Conecte a conta Tuya primeiro." };
  if (!/^[A-Za-z0-9]{6,40}$/.test(deviceId.trim())) return { erro: "ID do aparelho inválido." };
  try {
    return { ok: true, interruptores: await interruptores(c, deviceId.trim()) };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

export async function salvarTomada(d: { id?: string; nome: string; device_id: string; codigo: string; ambiente_id: string | null }): Promise<Resultado> {
  const nome = d.nome.trim().slice(0, 60);
  if (!nome) return { erro: "Dê um nome (ex.: Luz da estufa)." };
  if (!/^[A-Za-z0-9]{6,40}$/.test(d.device_id.trim())) return { erro: "ID do aparelho inválido." };
  const codigo = (d.codigo.trim() || "switch_1").toLowerCase();
  if (!/^[a-z0-9_]{1,30}$/.test(codigo)) return { erro: "Código do interruptor inválido (ex.: switch_1)." };
  const linha = { nome, device_id: d.device_id.trim(), codigo, ambiente_id: d.ambiente_id || null };
  const sb = await createClient();
  const { error } = d.id ? await sb.from("tomadas").update(linha).eq("id", d.id) : await sb.from("tomadas").insert(linha);
  if (error) return { erro: error.code === "23505" ? "Essa tomada já está cadastrada." : error.message };
  refresh();
  return { ok: true };
}

/** Remove a tomada do app (não mexe no aparelho). Devolve os dados para o "Desfazer". */
export async function excluirTomada(id: string): Promise<Resultado<{ antes: { nome: string; device_id: string; codigo: string; ambiente_id: string | null } }>> {
  const sb = await createClient();
  const { data } = await sb.from("tomadas").select("nome, device_id, codigo, ambiente_id").eq("id", id).maybeSingle();
  if (!data) return { erro: "Tomada não encontrada." };
  const { error } = await sb.from("tomadas").delete().eq("id", id);
  if (error) return { erro: error.message };
  refresh();
  return { ok: true, antes: data };
}

/** Liga/desliga de verdade (pela nuvem Tuya) e registra o evento. */
export async function alternar(id: string, ligar: boolean): Promise<Resultado<{ estado: EstadoTomada | null }>> {
  const c = await credenciais();
  if (!c) return { erro: "Conecte a conta Tuya primeiro (botão “Conectar”)." };
  const sb = await createClient();
  const { data: t } = await sb.from("tomadas").select("device_id, codigo").eq("id", id).maybeSingle();
  if (!t) return { erro: "Tomada não encontrada." };
  try {
    await comandar(c, t.device_id, t.codigo, ligar);
  } catch (e) {
    return { erro: (e as Error).message };
  }
  let lido: EstadoTomada | null = null;
  try {
    lido = await estado(c, t.device_id, t.codigo);
  } catch {
    lido = null;
  }
  await sb.from("tomada_eventos").insert({ tomada_id: id, ligada: ligar });
  await sb
    .from("tomadas")
    .update({ ligada: lido?.ligada ?? ligar, potencia_w: lido?.potenciaW ?? null, lida_em: new Date().toISOString() })
    .eq("id", id);
  refresh();
  return { ok: true, estado: lido };
}

/** Atualiza o estado de todas as tomadas pela nuvem. */
export async function atualizarEstados(): Promise<Resultado<{ falhas: number }>> {
  const c = await credenciais();
  if (!c) return { erro: "Conecte a conta Tuya primeiro." };
  const sb = await createClient();
  const { data } = await sb.from("tomadas").select("id, device_id, codigo");
  let falhas = 0;
  await Promise.all(
    (data ?? []).map(async (t) => {
      try {
        const e = await estado(c, t.device_id, t.codigo);
        await sb.from("tomadas").update({ ligada: e.ligada, potencia_w: e.potenciaW, lida_em: new Date().toISOString() }).eq("id", t.id);
      } catch {
        falhas++;
      }
    }),
  );
  refresh();
  return { ok: true, falhas };
}
