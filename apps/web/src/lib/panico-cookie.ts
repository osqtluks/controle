/** Lê o cookie do pânico deste aparelho: "1~vendas.produtos..." ("painel" = Painel). Usado no proxy e no servidor. */
export function lerCookiePanico(v: string | undefined): { ativo: boolean; somem: Set<string> } {
  if (!v || !v.startsWith("1")) return { ativo: false, somem: new Set() };
  const lista = decodeURIComponent(v).split("~")[1] ?? "";
  return { ativo: true, somem: new Set(lista.split(".").filter(Boolean).map((x) => (x === "painel" ? "" : x))) };
}

/** A rota pertence a um módulo escondido? */
export function rotaEscondida(pathname: string, somem: Set<string>): boolean {
  for (const s of somem) if (s === "" ? pathname === "/" : pathname === `/${s}` || pathname.startsWith(`/${s}/`)) return true;
  return false;
}
