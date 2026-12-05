/**
 * Extrato do Nubank (CSV exportado pelo app). Dois formatos:
 *  - conta:  Data,Valor,Identificador,Descrição   (DD/MM/AAAA, valor com ponto, negativo = saiu)
 *  - cartão: date,title,amount                    (AAAA-MM-DD, positivo = compra, negativo = pagamento/estorno)
 * Tudo puro: o app lê o arquivo, mostra para revisar e só grava o que a pessoa confirmar.
 */
import type { DataISO } from "./contas";
import type { Cents } from "./money";

export type TipoLinhaExtrato = "pix_recebido" | "pix_enviado" | "transferencia_recebida" | "transferencia_enviada" | "debito" | "cartao" | "outro";

export interface LinhaExtrato {
  /** Identificador do banco (conta) ou um gerado a partir da linha (cartão). Evita importar duas vezes. */
  id: string;
  data: DataISO;
  /** Positivo = entrou dinheiro; negativo = saiu. */
  valorCents: Cents;
  descricao: string;
  tipo: TipoLinhaExtrato;
  /** Nome da outra parte (quem mandou/recebeu o Pix, a loja…), se der para tirar da descrição. */
  nome: string | null;
  /** Nome normalizado para aprender e reconhecer (pessoa/categoria) nas próximas vezes. */
  chave: string;
}

/** CSV simples com aspas ("a, b" e "" dentro de aspas). */
export function lerCsv(texto: string): string[][] {
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  const t = texto.replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo);
      campo = "";
      if (linha.some((x) => x.trim() !== "")) linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim() !== "")) linhas.push(linha);
  return linhas;
}

/** "1.234,56" | "1234.56" | "-50.00" → centavos. */
function valorParaCents(v: string): Cents | null {
  let s = v.trim().replace(/\s|R\$/g, "");
  if (!s) return null;
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

function dataParaISO(d: string): DataISO | null {
  const s = d.trim();
  let m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

/** minúsculas, sem acento, sem pontuação/números, espaços simples. */
export function normalizarNome(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function classificar(desc: string): { tipo: TipoLinhaExtrato; nome: string | null } {
  const partes = desc.split(" - ").map((x) => x.trim());
  const cab = normalizarNome(partes[0] ?? "");
  const segundo = partes[1] && !/^[•*.\d\s-]+$/.test(partes[1]) ? partes[1] : null;
  if (cab.includes("pix") && cab.includes("recebid")) return { tipo: "pix_recebido", nome: segundo };
  if (cab.includes("pix") && cab.includes("enviad")) return { tipo: "pix_enviado", nome: segundo };
  if (cab.startsWith("transferencia recebida")) return { tipo: "transferencia_recebida", nome: segundo };
  if (cab.startsWith("transferencia enviada")) return { tipo: "transferencia_enviada", nome: segundo };
  if (cab.includes("debito")) return { tipo: "debito", nome: segundo };
  return { tipo: "outro", nome: segundo };
}

export interface ResultadoExtrato {
  formato: "conta" | "cartao";
  linhas: LinhaExtrato[];
  /** Linhas que não deu para ler (número da linha no arquivo + motivo). */
  erros: { linha: number; motivo: string }[];
}

export function lerExtratoNubank(texto: string): ResultadoExtrato {
  const rows = lerCsv(texto);
  if (!rows.length) throw new Error("arquivo vazio");
  const cab = rows[0]!.map((c) => normalizarNome(c));
  const idx = (...nomes: string[]) => cab.findIndex((c) => nomes.includes(c));
  const conta = { data: idx("data"), valor: idx("valor"), id: idx("identificador"), desc: idx("descricao") };
  const cartao = { data: idx("date"), valor: idx("amount"), desc: idx("title") };
  const ehConta = conta.data >= 0 && conta.valor >= 0 && conta.desc >= 0;
  const ehCartao = !ehConta && cartao.data >= 0 && cartao.valor >= 0 && cartao.desc >= 0;
  if (!ehConta && !ehCartao) {
    throw new Error("não reconheci o arquivo: use o CSV do extrato da conta (Data, Valor, Identificador, Descrição) ou da fatura do cartão (date, title, amount)");
  }
  const linhas: LinhaExtrato[] = [];
  const erros: ResultadoExtrato["erros"] = [];
  const vistos = new Map<string, number>();
  rows.slice(1).forEach((r, k) => {
    const n = k + 2;
    const col = ehConta ? conta : cartao;
    const data = dataParaISO(r[col.data] ?? "");
    let valor = valorParaCents(r[col.valor] ?? "");
    const descricao = (r[col.desc] ?? "").trim();
    if (!data) return void erros.push({ linha: n, motivo: "data ilegível" });
    if (valor === null || valor === 0) return void erros.push({ linha: n, motivo: "valor ilegível" });
    if (ehCartao) valor = -valor; // no cartão, compra vem positiva: para nós é saída
    const c = ehConta ? classificar(descricao) : { tipo: "cartao" as const, nome: descricao || null };
    let id = ehConta && conta.id >= 0 ? (r[conta.id] ?? "").trim() : "";
    if (!id) {
      const base = `${ehConta ? "conta" : "cartao"}|${data}|${valor}|${normalizarNome(descricao)}`;
      const rep = (vistos.get(base) ?? 0) + 1; // duas compras iguais no mesmo dia: 1ª, 2ª…
      vistos.set(base, rep);
      id = `${base}|${rep}`;
    }
    linhas.push({ id, data, valorCents: valor, descricao, tipo: c.tipo, nome: c.nome, chave: normalizarNome(c.nome ?? descricao) });
  });
  return { formato: ehConta ? "conta" : "cartao", linhas, erros };
}

export interface PessoaParaCasar {
  id: string;
  nome: string;
  apelido?: string | null;
}

/**
 * Quem é essa pessoa no sistema? 1) o que já foi aprendido (chave → pessoa); 2) nome ou apelido igual;
 * 3) todas as palavras do nome cadastrado aparecem no nome do banco (ex.: "Joao Silva" em "JOAO PEDRO DA SILVA");
 * 4) nome cadastrado de uma palavra só igual ao primeiro nome, se só uma pessoa bater.
 */
export function casarPessoa(chave: string, pessoas: readonly PessoaParaCasar[], aprendido: ReadonlyMap<string, string>): string | null {
  if (!chave) return null;
  const a = aprendido.get(chave);
  if (a && pessoas.some((p) => p.id === a)) return a;
  const nomes = pessoas.map((p) => ({ id: p.id, n: normalizarNome(p.nome), ap: p.apelido ? normalizarNome(p.apelido) : "" }));
  const igual = nomes.filter((p) => p.n === chave || (p.ap && p.ap === chave));
  if (igual.length === 1) return igual[0]!.id;
  const tokens = new Set(chave.split(" "));
  const contidos = nomes.filter((p) => p.n.includes(" ") && p.n.split(" ").every((t) => tokens.has(t)));
  if (contidos.length === 1) return contidos[0]!.id;
  const primeiro = chave.split(" ")[0];
  const pelos1 = nomes.filter((p) => !p.n.includes(" ") && p.n === primeiro);
  if (pelos1.length === 1) return pelos1[0]!.id;
  return null;
}
