/**
 * Sacolão de exemplo para sessões de teste (dados de mentira, preços realistas de dez/2026).
 * Preços em centavos POR KG (ou por unidade/maço/bandeja quando `unidadeG` existe), nos três tipos de mercado:
 * C (popular), B (médio) e A (alto padrão). O sacolão vende pelo preço B; o custo é ~55% dele (Ceasa).
 * Referências: cotações Ceasa/Cepea de nov–dez/2026 e pesquisas de varejo (Procon Goiânia, Campo Grande, Maceió).
 */

export type CategoriaSacolao =
  | "Frutas da época"
  | "Frutas fora de época"
  | "Verduras e legumes da época"
  | "Verduras e legumes fora de época"
  | "Básicos do dia a dia";

export interface ItemSacolao {
  nome: string;
  categoria: CategoriaSacolao;
  /** Preço do kg (ou da unidade, se `unidadeG`) nos mercados C, B e A. */
  c: number;
  b: number;
  a: number;
  /** Vendido por unidade/maço/bandeja: peso de uma unidade em gramas. */
  unidadeG?: number;
  unidadeNome?: string;
  /** Quanto sai (1 = normal, 3 = sai muito). */
  giro: number;
  /** Estoque que sobrou depois do mês (1,05 = quase acabando; 1,6 = sobrando). */
  folga: number;
}

export const SACOLAO: ItemSacolao[] = [
  // Frutas da época (verão): mais em conta.
  { nome: "Manga Palmer AAA", categoria: "Frutas da época", c: 899, b: 1099, a: 1499, giro: 1, folga: 1.3 },
  { nome: "Manga Palmer AA", categoria: "Frutas da época", c: 599, b: 699, a: 999, giro: 2, folga: 1.3 },
  { nome: "Manga Palmer A", categoria: "Frutas da época", c: 399, b: 499, a: 699, giro: 2, folga: 1.1 },
  { nome: "Uva Itália AAA", categoria: "Frutas da época", c: 1499, b: 1799, a: 2299, giro: 1, folga: 1.4 },
  { nome: "Uva Itália AA", categoria: "Frutas da época", c: 1099, b: 1299, a: 1699, giro: 2, folga: 1.3 },
  { nome: "Uva Itália A", categoria: "Frutas da época", c: 799, b: 999, a: 1299, giro: 1, folga: 1.2 },
  { nome: "Uva Niágara", categoria: "Frutas da época", c: 999, b: 1199, a: 1599, giro: 1, folga: 1.3 },
  { nome: "Melancia", categoria: "Frutas da época", c: 249, b: 349, a: 499, giro: 3, folga: 1.2 },
  { nome: "Melão amarelo", categoria: "Frutas da época", c: 549, b: 699, a: 899, giro: 1, folga: 1.4 },
  { nome: "Abacaxi pérola", categoria: "Frutas da época", c: 599, b: 799, a: 1199, unidadeG: 1500, unidadeNome: "unidade", giro: 2, folga: 1.2 },
  { nome: "Pêssego", categoria: "Frutas da época", c: 1199, b: 1499, a: 1999, giro: 1, folga: 1.5 },
  { nome: "Ameixa", categoria: "Frutas da época", c: 1099, b: 1399, a: 1799, giro: 1, folga: 1.5 },
  { nome: "Nectarina", categoria: "Frutas da época", c: 1399, b: 1699, a: 2199, giro: 1, folga: 1.6 },
  { nome: "Lichia", categoria: "Frutas da época", c: 1999, b: 2499, a: 3299, giro: 1, folga: 1.05 },
  { nome: "Maracujá azedo", categoria: "Frutas da época", c: 699, b: 899, a: 1199, giro: 1, folga: 1.3 },
  { nome: "Limão taiti", categoria: "Frutas da época", c: 399, b: 499, a: 699, giro: 2, folga: 1.3 },
  // Frutas fora de época: mais caras.
  { nome: "Maçã Gala AAA", categoria: "Frutas fora de época", c: 1299, b: 1599, a: 1999, giro: 1, folga: 1.4 },
  { nome: "Maçã Gala AA", categoria: "Frutas fora de época", c: 999, b: 1199, a: 1499, giro: 2, folga: 1.2 },
  { nome: "Maçã Gala A", categoria: "Frutas fora de época", c: 699, b: 899, a: 1199, giro: 1, folga: 1.1 },
  { nome: "Morango", categoria: "Frutas fora de época", c: 799, b: 999, a: 1399, unidadeG: 250, unidadeNome: "bandeja", giro: 1, folga: 1.05 },
  { nome: "Pera Williams (importada)", categoria: "Frutas fora de época", c: 1399, b: 1699, a: 2199, giro: 1, folga: 1.5 },
  { nome: "Kiwi (importado)", categoria: "Frutas fora de época", c: 1999, b: 2499, a: 2999, giro: 1, folga: 1.6 },
  { nome: "Tangerina Ponkan", categoria: "Frutas fora de época", c: 799, b: 999, a: 1299, giro: 1, folga: 1.3 },
  { nome: "Caqui", categoria: "Frutas fora de época", c: 1199, b: 1499, a: 1899, giro: 1, folga: 1.6 },
  { nome: "Banana prata", categoria: "Frutas fora de época", c: 599, b: 749, a: 999, giro: 3, folga: 1.1 },
  { nome: "Banana nanica", categoria: "Frutas fora de época", c: 449, b: 549, a: 749, giro: 2, folga: 1.2 },
  { nome: "Cereja (importada)", categoria: "Frutas fora de época", c: 5990, b: 6990, a: 8990, giro: 1, folga: 1.3 },
  { nome: "Mirtilo", categoria: "Frutas fora de época", c: 1199, b: 1499, a: 1899, unidadeG: 125, unidadeNome: "bandeja", giro: 1, folga: 1.4 },
  // Verduras e legumes da época.
  { nome: "Tomate italiano", categoria: "Verduras e legumes da época", c: 699, b: 899, a: 1199, giro: 3, folga: 1.2 },
  { nome: "Alface crespa", categoria: "Verduras e legumes da época", c: 299, b: 349, a: 499, unidadeG: 300, unidadeNome: "maço", giro: 3, folga: 1.1 },
  { nome: "Pepino japonês", categoria: "Verduras e legumes da época", c: 399, b: 499, a: 699, giro: 1, folga: 1.3 },
  { nome: "Abobrinha italiana", categoria: "Verduras e legumes da época", c: 449, b: 549, a: 749, giro: 2, folga: 1.3 },
  { nome: "Pimentão verde", categoria: "Verduras e legumes da época", c: 649, b: 799, a: 1099, giro: 1, folga: 1.4 },
  { nome: "Berinjela", categoria: "Verduras e legumes da época", c: 499, b: 599, a: 799, giro: 1, folga: 1.4 },
  { nome: "Jiló", categoria: "Verduras e legumes da época", c: 799, b: 899, a: 1199, giro: 1, folga: 1.5 },
  { nome: "Quiabo", categoria: "Verduras e legumes da época", c: 999, b: 1199, a: 1499, giro: 1, folga: 1.3 },
  // Verduras e legumes fora de época.
  { nome: "Chuchu", categoria: "Verduras e legumes fora de época", c: 699, b: 799, a: 999, giro: 1, folga: 1.05 },
  { nome: "Brócolis ninja", categoria: "Verduras e legumes fora de época", c: 1299, b: 1499, a: 1899, giro: 1, folga: 1.3 },
  { nome: "Couve-flor", categoria: "Verduras e legumes fora de época", c: 1099, b: 1299, a: 1599, giro: 1, folga: 1.4 },
  // Básicos.
  { nome: "Batata", categoria: "Básicos do dia a dia", c: 549, b: 649, a: 849, giro: 3, folga: 1.3 },
  { nome: "Cebola", categoria: "Básicos do dia a dia", c: 599, b: 699, a: 899, giro: 3, folga: 1.2 },
  { nome: "Cenoura", categoria: "Básicos do dia a dia", c: 399, b: 499, a: 699, giro: 2, folga: 1.3 },
  { nome: "Alho", categoria: "Básicos do dia a dia", c: 2999, b: 3499, a: 4299, giro: 1, folga: 1.4 },
  { nome: "Cheiro-verde", categoria: "Básicos do dia a dia", c: 249, b: 299, a: 399, unidadeG: 100, unidadeNome: "maço", giro: 2, folga: 1.1 },
];

export const FORNECEDORES_SACOLAO = ["Ceasa – Box do Seu Zé", "Sítio Recanto Verde", "Importadora Frutas do Mundo"];

export const CLIENTES_SACOLAO = [
  "Dona Cida",
  "Seu Antônio",
  "Marlene da padaria",
  "Restaurante Sabor Caseiro",
  "Juliana",
  "Roberto",
  "Lanchonete do Bairro",
  "Tia Neide",
  "Carlos (vizinho)",
  "Fernanda",
  "Pastelaria Oriente",
  "Seu Jorge",
];

/** Gerador pseudoaleatório fixo: o exemplo sai sempre igual. */
export function aleatorio(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const brl = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/** Descrição com a época e a referência dos três tipos de mercado. */
export function descricaoSacolao(i: ItemSacolao): string {
  const un = i.unidadeG ? `/${i.unidadeNome} (~${i.unidadeG} g)` : "/kg";
  const epoca = i.categoria.includes("fora de época") ? "Fora de época em dezembro: oferta baixa, preço alto." : i.categoria.includes("da época") ? "Época em dezembro (verão): oferta alta, preço em conta." : "Básico, tem o ano todo.";
  return `${epoca} Referência dez/2026${un} — mercado C: R$ ${brl(i.c)} · B: R$ ${brl(i.b)} · A: R$ ${brl(i.a)}. O sacolão vende pelo preço B.`;
}
