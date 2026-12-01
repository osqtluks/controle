/** Força de senha para arquivos protegidos (PDF do cardápio). Puro, sem dependências. */

export type NivelSenha = 0 | 1 | 2 | 3 | 4;

export interface ForcaSenha {
  nivel: NivelSenha;
  rotulo: "Muito fraca" | "Fraca" | "Média" | "Forte" | "Muito forte";
  /** Entropia estimada em bits (tamanho × log2 do alfabeto usado, com penalidades). */
  bits: number;
  /** O que falta para melhorar (vazio quando já está muito forte). */
  dicas: string[];
}

export const SENHA_MINIMA = 12;

const ROTULOS: ForcaSenha["rotulo"][] = ["Muito fraca", "Fraca", "Média", "Forte", "Muito forte"];
const COMUNS = ["senha", "password", "123456", "qwerty", "abc123", "admin", "cardapio", "menu", "111111", "000000"];

export function forcaSenha(s: string): ForcaSenha {
  const dicas: string[] = [];
  const temMin = /[a-z]/.test(s);
  const temMai = /[A-Z]/.test(s);
  const temNum = /\d/.test(s);
  const temSim = /[^A-Za-z0-9]/.test(s);
  let alfabeto = (temMin ? 26 : 0) + (temMai ? 26 : 0) + (temNum ? 10 : 0) + (temSim ? 33 : 0);
  if (alfabeto === 0) alfabeto = 1;

  // Caracteres repetidos em sequência e sequências óbvias valem menos.
  let efetivo = 0;
  for (let i = 0; i < s.length; i++) {
    const rep = i > 0 && s[i] === s[i - 1];
    const seq = i > 0 && Math.abs(s.charCodeAt(i) - s.charCodeAt(i - 1)) === 1;
    efetivo += rep ? 0.25 : seq ? 0.5 : 1;
  }
  let bits = efetivo * Math.log2(alfabeto);
  const baixa = s.toLowerCase();
  if (COMUNS.some((c) => baixa.includes(c))) {
    bits = Math.min(bits, 28);
    dicas.push("Evite palavras e sequências comuns.");
  }

  if (s.length < SENHA_MINIMA) dicas.push(`Use pelo menos ${SENHA_MINIMA} caracteres.`);
  if (!temMai || !temMin) dicas.push("Misture letras maiúsculas e minúsculas.");
  if (!temNum) dicas.push("Coloque números.");
  if (!temSim) dicas.push("Coloque símbolos (ex.: ! # % * -).");

  let nivel: NivelSenha = bits < 40 ? 0 : bits < 56 ? 1 : bits < 72 ? 2 : bits < 90 ? 3 : 4;
  if (s.length < SENHA_MINIMA && nivel > 1) nivel = 1;
  // Só um tipo de caractere (ex.: só letras minúsculas) cai rápido em ataque de dicionário.
  const tipos = [temMin, temMai, temNum, temSim].filter(Boolean).length;
  if (tipos <= 1 && nivel > 2) nivel = 2;
  bits = Math.round(bits);
  return { nivel, rotulo: ROTULOS[nivel]!, bits, dicas: nivel === 4 ? [] : dicas };
}

/** Pode proteger o arquivo com essa senha? (mínimo de tamanho e pelo menos "Média"). */
export function senhaAceitavel(s: string): boolean {
  return s.length >= SENHA_MINIMA && forcaSenha(s).nivel >= 2;
}

const ALFABETO_GERADO = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#%*+-=?@";

/**
 * Gera uma senha aleatória com letras, números e símbolos (sem caracteres confusos como 0/O, 1/l).
 * `aleatorio` deve devolver bytes criptograficamente seguros (crypto.getRandomValues).
 */
export function gerarSenha(tamanho: number, aleatorio: (n: number) => Uint8Array): string {
  const n = ALFABETO_GERADO.length;
  const limite = 256 - (256 % n); // descarta bytes que enviesariam a escolha
  const grupos = [/[A-Z]/, /[a-z]/, /\d/, /[^A-Za-z0-9]/];
  for (;;) {
    let s = "";
    while (s.length < tamanho) {
      for (const b of aleatorio(tamanho * 2)) {
        if (b < limite && s.length < tamanho) s += ALFABETO_GERADO[b % n];
      }
    }
    if (grupos.every((g) => g.test(s))) return s;
  }
}
