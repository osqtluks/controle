import { situacaoAcesso } from "../dados";
import { Guarda } from "./guarda";

export async function GuardaAcesso() {
  const s = await situacaoAcesso();
  if (!s?.pin) return null;
  return <Guarda pin={s.pin} aoAbrir={s.pin_ao_abrir} />;
}
