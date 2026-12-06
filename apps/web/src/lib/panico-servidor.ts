import "server-only";
import { cookies } from "next/headers";
import { lerCookiePanico } from "./panico-cookie";

/** Pânico ligado neste aparelho? (cookie posto pelo próprio aparelho ao ligar). */
export async function emPanico(): Promise<boolean> {
  return lerCookiePanico((await cookies()).get("ct_panico")?.value).ativo;
}

/** O módulo está escondido agora? ("" = Painel). Pânico desligado = nada escondido. */
export async function moduloEscondido(slug: string): Promise<boolean> {
  const p = lerCookiePanico((await cookies()).get("ct_panico")?.value);
  return p.ativo && p.somem.has(slug);
}

export async function situacaoPanico() {
  return lerCookiePanico((await cookies()).get("ct_panico")?.value);
}
