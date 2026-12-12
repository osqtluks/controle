export interface Situacao {
  /** Já existe celular principal (a proteção está ligada). */
  configurado: boolean;
  /** Pode ver dados agora (liberado e desbloqueado). */
  autorizado: boolean;
  /** Aparelho liberado pelo celular (ou proteção desligada). */
  liberado: boolean;
  tipo: "celular" | "pc" | null;
  expira_em: string | null;
  pc_minutos: number;
  pin: boolean;
  desbloqueado: boolean;
  pin_minutos: number;
  pin_ao_abrir: boolean;
  pin_bloqueado_ate: string | null;
}

export interface Aparelho {
  session_id: string;
  /** Nome da sessão de teste; null = conta principal. */
  conta: string | null;
  /** Pediu acesso nos últimos 10 min e ainda espera. */
  pedindo: boolean;
  tipo: "celular" | "pc";
  aparelho: string | null;
  ip: string | null;
  pedido_em: string;
  aprovado_em: string | null;
  expira_em: string | null;
  created_at: string;
}

/** "Chrome no Windows", "Safari no iPhone"… a partir do user-agent. */
export function descreverAparelho(ua: string | null): string {
  if (!ua) return "Aparelho desconhecido";
  const nav = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  const so = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "outro sistema";
  return `${nav} no ${so}`;
}

/** Tira o código do QR (aceita o link inteiro ou só o código). */
export function codigoDoQr(texto: string): string | null {
  const t = texto.trim();
  try {
    const u = new URL(t);
    const c = u.searchParams.get("c");
    return c && /^[0-9a-f]{32,80}$/.test(c) ? c : null;
  } catch {
    return /^[0-9a-f]{32,80}$/.test(t) ? t : null;
  }
}
