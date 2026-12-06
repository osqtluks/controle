import { situacaoAcesso } from "../dados";
import { Guarda } from "./guarda";

export async function GuardaAcesso() {
  const s = await situacaoAcesso();
  if (!s || (!s.pin && !s.expira_em)) return null;
  return <Guarda inicial={s} />;
}
