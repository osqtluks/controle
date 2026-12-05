import { describe, expect, it } from "vitest";
import { casarPessoa, lerCsv, lerExtratoNubank, normalizarNome } from "./extrato";

const CONTA = `Data,Valor,Identificador,Descrição
01/12/2026,1000.00,aaa-1,Transferência recebida pelo Pix - JOÃO PEDRO DA SILVA - •••.123.456-•• - BCO DO BRASIL S.A. (0001) Agência: 1 Conta: 2-3
02/12/2026,-50.00,aaa-2,Transferência enviada pelo Pix - Maria Souza - •••.111.222-•• - NU PAGAMENTOS - IP (0260) Agência: 1 Conta: 9-9
03/12/2026,-23.90,aaa-3,"Compra no débito - PADARIA BOM PÃO, LTDA"
04/12/2026,-500.00,aaa-4,Pagamento de fatura
`;

describe("extrato Nubank", () => {
  it("lê CSV com aspas e vírgula dentro", () => {
    expect(lerCsv('a,"b, c",d\n1,"x ""y""",3')).toEqual([
      ["a", "b, c", "d"],
      ["1", 'x "y"', "3"],
    ]);
  });
  it("conta: valor com sinal, tipo e nome de quem mandou/recebeu o Pix", () => {
    const r = lerExtratoNubank(CONTA);
    expect(r.formato).toBe("conta");
    expect(r.erros).toEqual([]);
    expect(r.linhas.map((l) => [l.id, l.data, l.valorCents, l.tipo, l.nome])).toEqual([
      ["aaa-1", "2026-12-01", 100000, "pix_recebido", "JOÃO PEDRO DA SILVA"],
      ["aaa-2", "2026-12-02", -5000, "pix_enviado", "Maria Souza"],
      ["aaa-3", "2026-12-03", -2390, "debito", "PADARIA BOM PÃO, LTDA"],
      ["aaa-4", "2026-12-04", -50000, "outro", null],
    ]);
    expect(r.linhas[0]!.chave).toBe("joao pedro da silva");
    expect(r.linhas[3]!.chave).toBe("pagamento de fatura");
  });
  it("cartão: compra vira saída, pagamento vira entrada, repetidas no mesmo dia não colidem", () => {
    const r = lerExtratoNubank("date,title,amount\n2026-11-30,Uber *Trip,23.45\n2026-11-30,Uber *Trip,23.45\n2026-12-01,Pagamento recebido,-300.00\n");
    expect(r.formato).toBe("cartao");
    expect(r.linhas.map((l) => l.valorCents)).toEqual([-2345, -2345, 30000]);
    expect(new Set(r.linhas.map((l) => l.id)).size).toBe(3);
  });
  it("arquivo desconhecido avisa", () => {
    expect(() => lerExtratoNubank("x,y\n1,2")).toThrow(/não reconheci/);
  });
  it("linha ruim vira erro, o resto entra", () => {
    const r = lerExtratoNubank("Data,Valor,Identificador,Descrição\n99/99,10.00,a,x\n01/12/2026,abc,b,y\n01/12/2026,10.00,c,z\n");
    expect(r.linhas).toHaveLength(1);
    expect(r.erros.map((e) => e.linha)).toEqual([2, 3]);
  });
  it("normaliza nomes", () => {
    expect(normalizarNome("  JOÃO  Pedro-123 ")).toBe("joao pedro");
  });
  it("casa pessoa: aprendido, igual, palavras contidas, primeiro nome único", () => {
    const ps = [
      { id: "1", nome: "João Silva" },
      { id: "2", nome: "Maria Souza", apelido: "Mari" },
      { id: "3", nome: "Beto" },
      { id: "4", nome: "Ana" },
      { id: "5", nome: "Ana" },
    ];
    expect(casarPessoa("joao pedro da silva", ps, new Map())).toBe("1");
    expect(casarPessoa("maria souza", ps, new Map())).toBe("2");
    expect(casarPessoa("mari", ps, new Map())).toBe("2");
    expect(casarPessoa("beto carvalho", ps, new Map())).toBe("3");
    expect(casarPessoa("ana lima", ps, new Map())).toBeNull(); // duas Anas
    expect(casarPessoa("fulano x", ps, new Map([["fulano x", "4"]]))).toBe("4");
    expect(casarPessoa("ninguem", ps, new Map())).toBeNull();
  });
});
