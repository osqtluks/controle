import "server-only";
import { cookies } from "next/headers";

/** O aparelho que pediu está com o modo pânico ligado? (cookie posto pelo próprio aparelho ao ligar). */
export async function emPanico(): Promise<boolean> {
  return (await cookies()).get("ct_panico")?.value === "1";
}
