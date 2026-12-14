import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import type { CompraExportada } from "@/lib/db/relatorios";
import { MATRIZ_COMPLETA, MATRIZ_VAZIA, type Matriz } from "@/lib/dominio/permissoes";
import { nomeDoArquivo } from "@/lib/dominio/relatorios";
import { csvDaTabela, pdfDaTabela } from "@/lib/relatorios/arquivos";
import { conferirAcesso, podeVerRelatorio, relatoriosPermitidos } from "@/lib/relatorios/servicos";
import { formaDePagarDaCompra, tabelaDeCompras } from "@/lib/relatorios/tabelas";

// SPEC-030 (etapa 1) — T01: a tabela do relatório "Compras" (CA-01 a CA-03, INV-002, INV-003) e a
// permissão do relatório (OPEN-003).

/** A compra nº 1 do exemplo da seção 1: 100 Embalagens P a 1,20 e 50 G a 2,00, a prazo 1x, paga. */
function compra(c: Partial<CompraExportada> = {}): CompraExportada {
  return {
    numero: 1,
    data: "2026-11-05",
    situacao: "REGISTRADA",
    cancelamento: null,
    fornecedor: "Embalagens Exemplo Ltda",
    numeroDocumento: "1234",
    semNotaFiscal: false,
    produtos: [
      { nome: "Embalagem P", codigo: "EMB-P", arquivado: false, quantidade: 100, custoUnitarioCentavos: 120 },
      { nome: "Embalagem G", codigo: null, arquivado: true, quantidade: 50, custoUnitarioCentavos: 200 },
    ],
    valorProdutosCentavos: 22000,
    freteCentavos: 0,
    outrasDespesasCentavos: 0,
    descontoCentavos: 0,
    totalCentavos: 22000,
    condicao: "A_PRAZO",
    entrada: false,
    parcelas: 1,
    pagoCentavos: 22000,
    aPagarCentavos: 0,
    ...c,
  };
}

const CA01 = [
  compra(),
  compra({ numero: 2, data: "2026-11-10", condicao: "A_VISTA", parcelas: 0, numeroDocumento: null, semNotaFiscal: true, produtos: [], valorProdutosCentavos: 14000, freteCentavos: 1000, totalCentavos: 15000, pagoCentavos: 0, aPagarCentavos: 15000 }),
  compra({
    numero: 3,
    data: "2026-11-12",
    situacao: "CANCELADA",
    cancelamento: { em: new Date("2026-11-13T15:00:00Z"), motivo: "Registrada em dobro" },
    fornecedor: "Outro Fornecedor",
    totalCentavos: 9900,
    pagoCentavos: 0,
    aPagarCentavos: 0,
  }),
];

describe("T01 — tabela do relatório de compras", () => {
  it("CA-01: uma linha por compra com as colunas da seção 5.2; a cancelada com o motivo, fora dos totais", () => {
    const t = tabelaDeCompras(CA01);
    expect(t.colunas.map((c) => c.titulo)).toEqual([
      "Nº",
      "Data",
      "Situação",
      "Fornecedor",
      "Documento",
      "Produtos",
      "Produtos (R$)",
      "Frete",
      "Outras despesas",
      "Desconto",
      "Total",
      "Forma de pagar",
      "Pago",
      "A pagar",
    ]);
    expect(t.colunas.reduce((s, c) => s + c.largura, 0)).toBeCloseTo(1, 5);
    expect(t.linhas[0]).toEqual([
      "1",
      "05/11/2026",
      "Registrada",
      "Embalagens Exemplo Ltda",
      "1234",
      "100 × EMB-P · Embalagem P a 1,20; 50 × Embalagem G (arquivado) a 2,00",
      "220,00",
      "0,00",
      "0,00",
      "0,00",
      "220,00",
      "A prazo 1x",
      "220,00",
      "0,00",
    ]);
    expect(t.linhas[1].slice(2, 6)).toEqual(["Registrada", "Embalagens Exemplo Ltda", "Sem nota fiscal", ""]);
    expect(t.linhas[1].slice(11)).toEqual(["À vista", "0,00", "150,00"]);
    expect(t.linhas[2][2]).toBe("Cancelada em 13/11/2026: Registrada em dobro");
    // Total: 220 + 150 = 370, pago 220 e a pagar 150; a nº 3 fica de fora.
    expect(t.totais).toEqual(["Total", "", "2 registradas", "1 cancelada", "", "", "360,00", "10,00", "0,00", "0,00", "370,00", "", "220,00", "150,00"]);
  });

  it("forma de pagar: à vista, a prazo e entrada mais parcelas", () => {
    expect(formaDePagarDaCompra({ condicao: "A_VISTA", entrada: false, parcelas: 0 })).toBe("À vista");
    expect(formaDePagarDaCompra({ condicao: "A_PRAZO", entrada: false, parcelas: 3 })).toBe("A prazo 3x");
    expect(formaDePagarDaCompra({ condicao: "A_PRAZO", entrada: true, parcelas: 2 })).toBe("Entrada + 2x");
  });

  it("sem compras: CSV só com os títulos e o total zerado; PDF com o aviso", async () => {
    const t = tabelaDeCompras([]);
    expect(csvDaTabela(t).trim().split("\r\n")).toEqual([
      "Nº;Data;Situação;Fornecedor;Documento;Produtos;Produtos (R$);Frete;Outras despesas;Desconto;Total;Forma de pagar;Pago;A pagar",
      "Total;;0 registradas;;;;0,00;0,00;0,00;0,00;0,00;;0,00;0,00",
    ]);
    expect(t.vazio).toBe("Nenhuma compra no período.");
    expect((await PDFDocument.load(await pdfDaTabela(t, { negocio: "Loja", periodo: "-", geradoEm: "-" }))).getPageCount()).toBe(1);
  });

  it("INV-003: CSV e PDF da mesma tabela; no PDF, títulos e valores até 99999,99 cabem na fonte de 7 pt", async () => {
    const t = tabelaDeCompras(CA01);
    const csv = csvDaTabela(t).trim().split("\r\n");
    expect(csv).toHaveLength(1 + CA01.length + 1);
    expect(csv.at(-1)).toBe(t.totais.join(";"));
    const doc = await PDFDocument.create();
    const negrito = await doc.embedFont(StandardFonts.HelveticaBold);
    const util = 842 - 2 * 36;
    const larguraDe = (titulo: string) => {
      const c = t.colunas.find((k) => k.titulo === titulo)!;
      return c.largura * util - 6;
    };
    expect(negrito.widthOfTextAtSize("Sem nota fiscal", 7)).toBeLessThanOrEqual(larguraDe("Documento"));
    expect(negrito.widthOfTextAtSize("Entrada + 12x", 7)).toBeLessThanOrEqual(larguraDe("Forma de pagar"));
    t.colunas.forEach((c) => {
      const largura = c.largura * util - (c.numero ? 14 : 6);
      // Nas colunas que quebram, cada palavra do título cabe; nas outras, o título inteiro.
      for (const pedaco of c.quebrar ? c.titulo.split(" ") : [c.titulo]) expect(negrito.widthOfTextAtSize(pedaco, 7), c.titulo).toBeLessThanOrEqual(largura);
      if (c.numero) expect(negrito.widthOfTextAtSize(c.titulo === "Nº" ? "9999" : "99999,99", 7), c.titulo).toBeLessThanOrEqual(largura);
    });
    // Muitas compras com muitos produtos: várias páginas, sem erro.
    const muitas = Array.from({ length: 60 }, (_, i) => compra({ numero: i + 1, produtos: Array.from({ length: 15 }, () => compra().produtos[0]) }));
    expect((await PDFDocument.load(await pdfDaTabela(tabelaDeCompras(muitas), { negocio: "Loja", periodo: "-", geradoEm: "-" }))).getPageCount()).toBeGreaterThan(1);
  });

  it("nome do arquivo no padrão dos relatórios", () => {
    expect(nomeDoArquivo("compras", "2026-11-01", "2026-11-30", "csv")).toBe("he-compras-2026-11-01-a-2026-11-30.csv");
  });
});

describe("permissão do relatório de compras (OPEN-003, CA-05, CA-09)", () => {
  const com = (estoque: boolean, financeiro: boolean): Matriz => ({
    ...MATRIZ_VAZIA,
    estoque: { ver: estoque, criar: false, editar: false, excluir: false },
    financeiro: { ver: financeiro, criar: false, editar: false, excluir: false },
  });

  it("exige Estoque e Financeiro — ver", () => {
    expect(podeVerRelatorio(com(true, true), "compras")).toBe(true);
    expect(podeVerRelatorio(com(false, true), "compras")).toBe(false);
    expect(podeVerRelatorio(com(true, false), "compras")).toBe(false);
    expect(relatoriosPermitidos(com(true, true))).toEqual(["fluxo", "contas", "compras"]);
    expect(relatoriosPermitidos(MATRIZ_COMPLETA)).toContain("compras");
  });

  it("gratuito recusa pelo plano; pago sem Estoque recusa pela permissão", () => {
    expect(conferirAcesso("GRATUITO", MATRIZ_COMPLETA, "compras")?.motivo).toBe("plano");
    expect(conferirAcesso("PAGO", com(false, true), "compras")?.motivo).toBe("permissao");
    expect(conferirAcesso("PAGO", com(true, true), "compras")).toBeNull();
  });
});
