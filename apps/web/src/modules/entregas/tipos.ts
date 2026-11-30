export type ModoEntrega = "retirada" | "entrega";

export interface Entrega {
  id: string;
  venda_id: string;
  modo: ModoEntrega;
  entregador_id: string | null;
  status: "pendente" | "feita";
  feita_em: string | null;
  nota: number | null;
  detalhes: string | null;
  custo_entregador_cents: number;
  conta_id: string | null;
  proximo_aviso: string | null;
  avisos: number;
  created_at: string;
  venda: {
    numero: number;
    data: string;
    total_cents: number;
    frete_cents: number;
    pagamento: "pago" | "fiado";
    cancelada_em: string | null;
    cliente: { id: string; nome: string; telefone: string | null; endereco: string | null; referencia: string | null } | null;
  };
  entregador: { nome: string } | null;
  /** Situação do pagamento ao entregador (da conta a pagar). */
  conta: { restante_cents: number; pago_cents: number } | null;
}

export interface SaldoEntregador {
  pessoa_id: string;
  nome: string;
  devendo_cents: number;
  credito_cents: number;
  entregas_feitas: number;
  nota_media: number | null;
}

export const ROTULO_MODO: Record<ModoEntrega, string> = { retirada: "Retirada", entrega: "Entrega" };

/** Situação de pagamento ao entregador. */
export function situacaoPagamento(e: Pick<Entrega, "status" | "modo" | "custo_entregador_cents" | "conta">): "pago" | "haver" | "sem_custo" | null {
  if (e.status !== "feita" || e.modo !== "entrega") return null;
  if (!e.custo_entregador_cents || !e.conta) return "sem_custo";
  return e.conta.restante_cents > 0 ? "haver" : "pago";
}
