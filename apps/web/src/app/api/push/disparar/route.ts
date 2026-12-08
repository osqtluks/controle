import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { processarTomadas, type Envio, type TarefasTomadas } from "@/lib/tomadas-cron";

/**
 * Chamado pelo agendador do banco (pg_cron) a cada minuto quando há aviso vencido.
 * O segredo vem no cabeçalho e é conferido NO BANCO (push_pendentes); este endpoint não guarda segredo.
 */
export async function POST(req: Request) {
  const segredo = req.headers.get("x-segredo");
  if (!segredo) return new Response("negado", { status: 401 });

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("push_pendentes", { p_segredo: segredo });
  if (error) return new Response("negado", { status: 401 });

  const r = data as { vapid: { publica: string; privada: string; assunto: string }; envios: Envio[] };
  const envios = [...r.envios];

  // Tomadas: conferir se ligou/desligou, reler horários, avisar se a Tuya caiu. Falha aqui não derruba os outros avisos.
  try {
    const { data: t, error: et } = await supabase.rpc("tomadas_tarefas", { p_segredo: segredo });
    if (!et && t) envios.push(...(await processarTomadas(supabase, segredo, t as TarefasTomadas)));
  } catch {
    /* segue com os outros avisos */
  }

  if (!envios.length) return Response.json({ enviados: 0 });
  webpush.setVapidDetails(r.vapid.assunto, r.vapid.publica, r.vapid.privada);

  let enviados = 0;
  await Promise.all(
    envios.map(async (e) => {
      try {
        await webpush.sendNotification(
          { endpoint: e.endpoint, keys: { p256dh: e.p256dh, auth: e.auth } },
          JSON.stringify({ titulo: e.titulo, corpo: e.corpo, url: e.url, tag: e.tag }),
          { TTL: 600, urgency: "high" },
        );
        enviados++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        // Inscrição que não existe mais (app desinstalado, permissão tirada): limpa.
        if (status === 404 || status === 410) await supabase.rpc("push_remover", { p_segredo: segredo, p_endpoint: e.endpoint });
      }
    }),
  );
  return Response.json({ enviados });
}
