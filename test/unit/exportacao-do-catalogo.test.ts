import { readFileSync } from "node:fs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { descricaoDoFiltro, filtroDaLista, podeExportarCatalogo } from "@/lib/catalogo/exportacao";
import { MATRIZ_COMPLETA, MATRIZ_VAZIA } from "@/lib/dominio/permissoes";
import { csvDaTabela, pdfDaTabela } from "@/lib/relatorios/arquivos";
import { tabelaDoCatalogo, type ItemDoArquivo } from "@/lib/relatorios/tabelas";

// SPEC-030 (etapa 2) — T04: a tabela do Catálogo (CA-06, INV-003), os filtros da lista (INV-004) e a
// permissão e a guarda da rota (CA-08, CA-10, parte estática).

function item(i: Partial<ItemDoArquivo> = {}): ItemDoArquivo {
  return {
    id: "1",
    tipo: "PRODUTO_FISICO",
    nome: "Embalagem P",
    codigo: "EMB-P",
    categoria: "ACESSORIOS",
    subcategoria: "Brincos",
    unidadeMedida: "un",
    ncm: "48191000",
    custoTotal: 1.2,
    precoAtual: 3.5,
    comissaoPercentual: 2.5,
    saldo: 100,
    minimoManual: null,
    minimo: 14,
    materiais: [],
    arquivado: false,
    ...i,
  };
}

const servico = (i: Partial<ItemDoArquivo> = {}) =>
  item({
    id: "s",
    tipo: "SERVICO",
    nome: "Embrulho para presente",
    codigo: null,
    categoria: "SERVICOS",
    subcategoria: null,
    unidadeMedida: "servico",
    ncm: null,
    custoTotal: 4.4,
    precoAtual: null,
    comissaoPercentual: null,
    saldo: 0,
    minimo: null,
    materiais: [
      { nome: "Embalagem P", quantidade: 1 },
      { nome: "Fita", quantidade: 2 },
    ],
    ...i,
  });

describe("T04 — tabela do Catálogo (CA-06, INV-003)", () => {
  it("CSV com todas as colunas, os materiais do serviço e o total de produtos e serviços", () => {
    const t = tabelaDoCatalogo([item(), item({ id: "2", nome: "Fita", codigo: null, subcategoria: null, ncm: null, arquivado: true, minimo: null }), servico()], "csv");
    expect(t.colunas.map((c) => c.titulo)).toEqual([
      "Código", "Nome", "Tipo", "Categoria", "Subcategoria", "Unidade", "NCM", "Custo", "Preço", "Comissão %", "Estoque", "Mínimo", "Materiais", "Situação",
    ]);
    expect(t.linhas[0]).toEqual(["EMB-P", "Embalagem P", "Produto", "Acessórios", "Brincos", "UN", "48191000", "1,20", "3,50", "2,5", "100", "14", "", "Ativo"]);
    expect(t.linhas[1]).toEqual(["", "Fita", "Produto", "Acessórios", "", "UN", "", "1,20", "3,50", "2,5", "100", "", "", "Arquivado"]);
    // Serviço: custo com os materiais, "Sem preço" (RN23), estoque e mínimo vazios, os materiais só no CSV.
    expect(t.linhas[2]).toEqual(["", "Embrulho para presente", "Serviço", "Serviços", "", "SERVICO", "", "4,40", "Sem preço", "", "", "", "1 × Embalagem P; 2 × Fita", "Ativo"]);
    expect(t.totais.slice(0, 2)).toEqual(["Total", "2 produtos, 1 serviço"]);
    expect(t.totais).toHaveLength(t.colunas.length);
    expect(csvDaTabela(t).split("\r\n").length).toBeGreaterThanOrEqual(5);
  });

  it("PDF sem a coluna de materiais, com as mesmas linhas e o mesmo total (OPEN-008)", () => {
    const itens = [item(), servico()];
    const csv = tabelaDoCatalogo(itens, "csv");
    const pdf = tabelaDoCatalogo(itens, "pdf");
    const k = csv.colunas.findIndex((c) => c.titulo === "Materiais");
    const semMateriais = (l: string[]) => l.filter((_, i) => i !== k);
    expect(pdf.colunas.map((c) => c.titulo)).toEqual(semMateriais(csv.colunas.map((c) => c.titulo)));
    expect(pdf.linhas).toEqual(csv.linhas.map(semMateriais));
    expect(pdf.totais).toEqual(semMateriais(csv.totais));
    expect(pdf.colunas.reduce((s, c) => s + c.largura, 0)).toBeCloseTo(1, 5);
  });

  it("no PDF, os títulos e os valores até 99999,99 cabem na fonte de 7 pt; muitas linhas viram várias páginas", async () => {
    const t = tabelaDoCatalogo([item()], "pdf");
    const doc = await PDFDocument.create();
    const negrito = await doc.embedFont(StandardFonts.HelveticaBold);
    const util = 842 - 2 * 36;
    for (const c of t.colunas) {
      const largura = c.largura * util - (c.numero ? 14 : 6);
      expect(negrito.widthOfTextAtSize(c.titulo, 7), c.titulo).toBeLessThanOrEqual(largura);
      if (c.numero) expect(negrito.widthOfTextAtSize("99999,99", 7), c.titulo).toBeLessThanOrEqual(largura);
    }
    expect(negrito.widthOfTextAtSize("Sem preço", 7)).toBeLessThanOrEqual(t.colunas[8].largura * util - 14);
    const muitos = Array.from({ length: 120 }, (_, n) => item({ id: String(n), nome: `Item ${n}` }));
    const arquivo = await pdfDaTabela(tabelaDoCatalogo(muitos, "pdf"), { negocio: "Loja", rotuloDoPeriodo: "Filtro", periodo: "Itens ativos", geradoEm: "-" });
    expect((await PDFDocument.load(arquivo)).getPageCount()).toBeGreaterThan(1);
  });

  it("lista vazia: só os títulos e o total zerado", () => {
    const t = tabelaDoCatalogo([], "csv");
    expect(t.linhas).toEqual([]);
    expect(t.totais[1]).toBe("0 produtos, 0 serviços");
  });
});

describe("filtros da lista e do arquivo (INV-004, OPEN-009)", () => {
  it("lê os mesmos filtros da tela; arquivados sem os filtros de NCM e de código", () => {
    expect(filtroDaLista({ busca: "emb", tipo: "SERVICO", categoria: "ACESSORIOS", subcategoria: "sem", ncm: "sem", codigo: "sem" })).toEqual({
      busca: "emb", tipo: "SERVICO", categoria: "ACESSORIOS", subcategoria: "sem", arquivados: false, ncm: "sem", codigo: "sem",
    });
    expect(filtroDaLista({ arquivados: "1", ncm: "sem", codigo: "sem", subcategoria: "x", tipo: "OUTRO" })).toEqual({
      busca: "", tipo: undefined, categoria: undefined, subcategoria: undefined, arquivados: true, ncm: undefined, codigo: undefined,
    });
  });

  it("descreve o filtro no cabeçalho do PDF", () => {
    expect(descricaoDoFiltro(filtroDaLista({}), [])).toBe("Itens ativos");
    const subs = [{ id: "a0000000-0000-4000-8000-00000000000a", nome: "Brincos" }];
    expect(descricaoDoFiltro(filtroDaLista({ categoria: "ACESSORIOS", subcategoria: subs[0].id, busca: "prata" }), subs)).toBe(
      'Itens ativos · Categoria: Acessórios › Brincos · Busca: "prata"',
    );
    expect(descricaoDoFiltro(filtroDaLista({ arquivados: "1", tipo: "SERVICO" }), [])).toBe("Itens arquivados · Tipo: Serviços");
  });
});

describe("permissão e guarda da rota (CA-08, CA-10)", () => {
  it("exige ver o Catálogo e o Estoque (OPEN-010)", () => {
    expect(podeExportarCatalogo(MATRIZ_COMPLETA)).toBe(true);
    expect(podeExportarCatalogo({ ...MATRIZ_COMPLETA, estoque: { ...MATRIZ_COMPLETA.estoque, ver: false } })).toBe(false);
    expect(podeExportarCatalogo({ ...MATRIZ_COMPLETA, catalogo: { ...MATRIZ_COMPLETA.catalogo, ver: false } })).toBe(false);
    expect(podeExportarCatalogo(MATRIZ_VAZIA)).toBe(false);
  });

  it("a rota recusa o modo suporte e confere a permissão no servidor; a tela esconde os botões", () => {
    const rota = readFileSync("src/app/(app)/catalogo/exportar/route.ts", "utf-8");
    expect(rota).toMatch(/await exigirMembroForaDoSuporte\(\)/);
    expect(rota).toMatch(/if \(!podeExportarCatalogo\(membro\.permissoes\)\) redirect\(ROTA_SEM_ACESSO\)/);
    const tela = readFileSync("src/app/(app)/catalogo/page.tsx", "utf-8");
    expect(tela).toMatch(/!membro\.modoSuporte && podeExportarCatalogo\(membro\.permissoes\)/);
  });
});
