import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { forcaSenha, gerarSenha, senhaAceitavel } from "./senha";

describe("forcaSenha", () => {
  it("senhas curtas ou comuns são fracas", () => {
    expect(forcaSenha("").nivel).toBe(0);
    expect(forcaSenha("abc").nivel).toBe(0);
    expect(forcaSenha("Senha123456!").nivel).toBeLessThanOrEqual(1);
    expect(forcaSenha("aaaaaaaaaaaaaaaa").nivel).toBe(0);
  });
  it("curta não passa de Fraca, mesmo variada", () => {
    expect(forcaSenha("Ab3$xY9!").nivel).toBeLessThanOrEqual(1);
  });
  it("longa e variada é muito forte, sem dicas", () => {
    const f = forcaSenha("tR7#qL2!vX9@mK4%");
    expect(f.nivel).toBe(4);
    expect(f.dicas).toEqual([]);
  });
  it("aponta o que falta", () => {
    const f = forcaSenha("somenteletrasminusculas");
    expect(f.dicas).toContain("Coloque números.");
    expect(f.dicas).toContain("Misture letras maiúsculas e minúsculas.");
  });
  it("aceitável = 12+ caracteres e pelo menos Média", () => {
    expect(senhaAceitavel("Ab3$xY9!")).toBe(false);
    expect(senhaAceitavel("tR7#qL2!vX9@")).toBe(true);
  });
});

describe("gerarSenha", () => {
  it("gera no tamanho pedido, com os 4 grupos e muito forte", () => {
    for (let i = 0; i < 50; i++) {
      const s = gerarSenha(20, (n) => new Uint8Array(randomBytes(n)));
      expect(s).toHaveLength(20);
      expect(s).toMatch(/[A-Z]/);
      expect(s).toMatch(/[a-z]/);
      expect(s).toMatch(/\d/);
      expect(s).toMatch(/[^A-Za-z0-9]/);
      expect(s).not.toMatch(/[0O1lI]/);
      expect(forcaSenha(s).nivel).toBeGreaterThanOrEqual(3);
    }
  });
});
