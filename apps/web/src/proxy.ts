import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { descreverAparelho } from "@/modules/acesso/tipos";
import { lerCookiePanico, rotaEscondida } from "@/lib/panico-cookie";
import { MODULOS, href } from "@/modules/registry";

const PUBLICAS = ["/login"];
/** Telas de liberar o aparelho (QR / senha rápida): logado, mas ainda sem acesso aos dados. */
const ENTRADA = "/entrar";
const COOKIE = "ct_ac";

/**
 * Renova a sessão do Supabase a cada requisição e manda quem não está logado para /login.
 * É uma checagem otimista; a proteção real dos dados é o RLS no banco.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const logado = Boolean(data?.claims);
  const { pathname } = request.nextUrl;
  const publica = PUBLICAS.some((p) => pathname.startsWith(p));

  if (!logado && !publica) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  if (logado && publica) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // Modo pânico ligado neste aparelho: telas dos módulos escondidos (e o backup, que leva tudo) não abrem.
  const pan = lerCookiePanico(request.cookies.get("ct_panico")?.value);
  if (logado && pan.ativo && (rotaEscondida(pathname, pan.somem) || pathname.startsWith("/api/backup"))) {
    const internoP = request.headers.has("rsc") || request.headers.has("next-router-prefetch") || request.nextUrl.searchParams.has("_rsc");
    if (internoP || request.method !== "GET" || pathname.startsWith("/api/")) return new NextResponse(null, { status: 404 });
    const fica = MODULOS.find((m) => m.pronto && !pan.somem.has(m.slug));
    const url = request.nextUrl.clone();
    url.pathname = fica ? href(fica) : "/configuracoes";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Aparelho liberado? (QR do celular + senha rápida). A trava de verdade é no banco, em toda requisição;
  // aqui é só para levar à tela certa. Guarda a resposta por 30 s num cookie para não perguntar a cada clique.
  // Só em navegação (GET): server actions (POST) nunca podem receber redirecionamento daqui,
  // senão a tela de entrada para de perceber que foi liberada.
  // Também não em pedidos internos do Next (rsc/prefetch): um redirecionamento ali fica guardado no navegador
  // e depois a tela abre no lugar errado (404). A senha rápida aparece por cima da tela; quem tranca os dados é o banco.
  const interno = request.headers.has("rsc") || request.headers.has("next-router-prefetch") || request.nextUrl.searchParams.has("_rsc");
  if (logado && !publica && request.method === "GET" && !interno) {
    const sid = (data?.claims?.session_id as string | undefined) ?? "";
    const [csid, ate] = (request.cookies.get(COOKIE)?.value ?? "").split("|");
    const emCache = csid === sid && Number(ate) > Date.now();
    const naEntrada = pathname.startsWith(ENTRADA);
    if (!emCache || naEntrada) {
      let { data: s, error } = await supabase.rpc("acesso_situacao");
      // Celular entra sem QR (regra do dono): a sessão vira "celular de confiança" sozinha. A trava fica só no PC.
      const ua = request.headers.get("user-agent") ?? "";
      if (!error && s && !(s as { liberado: boolean }).liberado && /android|iphone|ipod|ipad|mobile/i.test(ua)) {
        const { data: virou } = await supabase.rpc("acesso_celular_auto", { p_ua: ua, p_aparelho: descreverAparelho(ua) });
        if (virou) ({ data: s, error } = await supabase.rpc("acesso_situacao"));
      }
      if (!error && s) {
        const sit = s as { autorizado: boolean; expira_em: string | null };
        if (!sit.autorizado && !naEntrada) {
          const url = request.nextUrl.clone();
          url.pathname = ENTRADA;
          const busca = new URLSearchParams(request.nextUrl.search);
          busca.delete("_rsc");
          const q = busca.toString();
          url.search = `?volta=${encodeURIComponent(pathname + (q ? `?${q}` : ""))}`;
          const r = NextResponse.redirect(url);
          r.cookies.delete(COOKIE);
          return r;
        }
        if (sit.autorizado && naEntrada) {
          const url = request.nextUrl.clone();
          const volta = request.nextUrl.searchParams.get("volta");
          url.pathname = volta && volta.startsWith("/") && !volta.startsWith("//") ? volta.split("?")[0]! : "/";
          url.search = volta?.includes("?") ? volta.slice(volta.indexOf("?")) : "";
          return NextResponse.redirect(url);
        }
        if (sit.autorizado) {
          let ok = Date.now() + 30_000;
          if (sit.expira_em) ok = Math.min(ok, new Date(sit.expira_em).getTime());
          response.cookies.set(COOKIE, `${sid}|${ok}`, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/" });
        }
      }
    }
  }
  return response;
}

export const config = {
  // Tudo, menos arquivos estáticos, ícone e manifesto (o PWA precisa deles sem login).
  // /api/push: chamado pelo agendador do banco (confere segredo lá); sw.js: service worker dos avisos.
  // create: vitrine e páginas criativas estáticas (public/create), abertas sem login e sem acesso a dados.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|icon-192.png|icon-512.png|apple-icon.png|fundo-login.webp|manifest.webmanifest|sw.js|api/push|create$|create/).*)"],
};
