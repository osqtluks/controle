import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/datas";

/** Tudo que é seu, tabela por tabela (o RLS garante que só vem o que é do usuário logado). */
const TABELAS = [
  "pessoas",
  "pessoa_anotacoes",
  "produtos",
  "produto_descricoes",
  "modelos_faixas",
  "lotes",
  "movimentos_estoque",
  "consumos",
  "cupons",
  "promocoes",
  "venda_promocoes",
  "vendas",
  "venda_itens",
  "contas",
  "parcelas",
  "pagamentos",
  "alocacoes",
  "conta_eventos",
  "entregas",
  "entregador_creditos",
  "lembretes",
  "lembrete_conclusoes",
  "fin_carteiras",
  "fin_categorias",
  "fin_lancamentos",
  "fin_importados",
  "fin_regras_import",
  "cult_ambientes",
  "cult_plantas",
  "cult_registros",
  "preferencias",
  "historico",
  "exclusoes",
] as const;

const PAGINA = 1000;

/** Baixa um backup em JSON. Fotos não vão junto (ficam guardadas no Supabase); vão os caminhos delas. */
export async function GET() {
  const sb = await createClient();
  const { data: auth } = await sb.auth.getClaims();
  if (!auth?.claims?.sub) return new Response("Entre na sua conta para baixar o backup.", { status: 401 });

  const dados: Record<string, unknown[]> = {};
  const erros: Record<string, string> = {};
  for (const t of TABELAS) {
    const linhas: unknown[] = [];
    for (let de = 0; ; de += PAGINA) {
      const { data, error } = await sb.from(t).select("*").range(de, de + PAGINA - 1);
      if (error) {
        erros[t] = error.message;
        break;
      }
      linhas.push(...(data ?? []));
      if (!data || data.length < PAGINA) break;
    }
    dados[t] = linhas;
  }

  // Marca a data do backup (some o lembrete do Painel por 7 dias).
  const uid = auth.claims.sub;
  const agora = new Date().toISOString();
  const { data: pref } = await sb.from("preferencias").select("owner_id").maybeSingle();
  if (pref) await sb.from("preferencias").update({ ultimo_backup: agora }).eq("owner_id", uid);
  else await sb.from("preferencias").insert({ owner_id: uid, ultimo_backup: agora });

  const corpo = JSON.stringify(
    {
      sistema: "Controle",
      formato: 1,
      gerado_em: new Date().toISOString(),
      observacao: "Valores em centavos e pesos em decigramas (1 dg = 0,1 g). Fotos não incluídas.",
      ...(Object.keys(erros).length ? { erros } : {}),
      tabelas: dados,
    },
    null,
    1,
  );
  return new Response(corpo, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="controle-backup-${hojeISO()}.json"`,
      "cache-control": "no-store",
    },
  });
}
