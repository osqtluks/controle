/** Horário de uma tomada (espelho dos agendamentos da Tuya). `dias`: 7 dígitos, domingo → sábado; "0000000" = só na `data`. */
export interface HorarioTomada {
  tomadaId: string;
  /** "HH:mm" */
  hora: string;
  ligar: boolean;
  dias: string;
  /** "yyyy-mm-dd" (só quando dias = "0000000") */
  data: string | null;
}

export interface ProximoEvento {
  /** "yyyy-mm-dd" */
  dia: string;
  hora: string;
  ligar: boolean;
  tomadaIds: string[];
}

const somaDias = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const valeNoDia = (h: HorarioTomada, dia: string) =>
  h.dias === "0000000" ? h.data === dia : h.dias[new Date(`${dia}T12:00:00Z`).getUTCDay()] === "1";

/**
 * Próximo liga/desliga a partir de agora (hoje = `dia`, `hora` "HH:mm" em São Paulo), juntando as tomadas
 * que mudam no mesmo minuto. Procura até 8 dias à frente; null se não houver nenhum.
 */
export function proximoEvento(horarios: HorarioTomada[], dia: string, hora: string): ProximoEvento | null {
  for (let i = 0; i <= 8; i++) {
    const d = somaDias(dia, i);
    const doDia = horarios.filter((h) => valeNoDia(h, d) && (i > 0 || h.hora > hora));
    if (!doDia.length) continue;
    const primeiro = doDia.reduce((a, b) => (b.hora < a.hora || (b.hora === a.hora && !b.ligar && a.ligar) ? b : a));
    const juntos = doDia.filter((h) => h.hora === primeiro.hora && h.ligar === primeiro.ligar);
    return { dia: d, hora: primeiro.hora, ligar: primeiro.ligar, tomadaIds: [...new Set(juntos.map((h) => h.tomadaId))] };
  }
  return null;
}
