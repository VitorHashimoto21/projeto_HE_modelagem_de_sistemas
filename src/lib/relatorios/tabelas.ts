import { ROTULO_CATEGORIA } from "@/lib/catalogo/validacao";
import type { ItemExportado } from "@/lib/db/catalogo";
import type { CompraExportada, ContaExportada, LancamentoExportado, VendaExportada } from "@/lib/db/relatorios";
import { diaLocal } from "@/lib/dominio/datas";
import { CATEGORIAS, restanteDaConta } from "@/lib/dominio/financeiro";
import { ROTULO_MOTIVO_DO_ACRESCIMO, ROTULO_MOTIVO_DO_DESCONTO, rotuloDaForma } from "@/lib/dominio/contas";
import { observacaoDaLinha, siglaDaUnidade, type Inventario } from "@/lib/dominio/inventario";
import { diaBrasileiro, quantidadeParaPlanilha as qtd, valorParaPlanilha as valor, type Rentabilidade } from "@/lib/dominio/relatorios";
import { FORMAS_DE_PAGAMENTO } from "@/lib/dominio/venda";

/**
 * Tabelas das exportações (SPEC-013, 5.4): a mesma tabela vira CSV e PDF, então os dois
 * formatos têm sempre as mesmas linhas e totais. Valores sem "R$", vírgula decimal (OPEN-006).
 */

/** `quebrar`: no PDF, o texto que não cabe continua nas linhas de baixo, em vez de ser cortado (SPEC-028). */
export type Coluna = { titulo: string; largura: number; numero?: boolean; quebrar?: boolean };
/** `tamanho`: corpo da fonte no PDF, quando a tabela precisa de menos que o padrão para caber (SPEC-028). */
/** `vazio`: texto do PDF quando não há linhas (SPEC-030, 5.1). */
export type Tabela = { titulo: string; colunas: Coluna[]; linhas: string[][]; totais: string[]; tamanho?: number; vazio?: string };

const dia = (d: Date) => diaBrasileiro(diaLocal(d));
const FORMA: Record<string, string> = { ...FORMAS_DE_PAGAMENTO, CREDITO_TROCA: "Crédito de troca" };
const ORIGEM: Record<string, string> = { VENDA: "Venda", CONTA: "Conta", AVULSO: "Avulso", SALDO_INICIAL: "Saldo inicial", ESTORNO: "Estorno" };
const SITUACAO_CONTA: Record<string, Record<string, string>> = {
  PAGAR: { ABERTA: "A pagar", PARCIAL: "Paga em parte", QUITADA: "Paga", CANCELADA: "Cancelada" },
  RECEBER: { ABERTA: "A receber", PARCIAL: "Recebida em parte", QUITADA: "Recebida", CANCELADA: "Cancelada" },
};

export function tabelaDeVendas(vendas: VendaExportada[]): Tabela {
  const concluidas = vendas.filter((v) => v.status === "CONCLUIDA");
  return {
    titulo: "Vendas",
    colunas: [
      { titulo: "Nº", largura: 0.06, numero: true },
      { titulo: "Data", largura: 0.1 },
      { titulo: "Situação", largura: 0.1 },
      { titulo: "Total", largura: 0.1, numero: true },
      { titulo: "Pagamento", largura: 0.2 },
      { titulo: "Itens", largura: 0.3 },
      { titulo: "Registrada por", largura: 0.14 },
    ],
    linhas: vendas.map((v) => [
      String(v.numero),
      dia(v.data),
      v.status === "CANCELADA" ? "Cancelada" : "Concluída",
      valor(v.totalCentavos),
      v.pagamentos.map((p) => `${FORMA[p.forma] ?? p.forma}${p.parcelas > 1 ? ` ${p.parcelas}x` : ""} ${valor(p.valorCentavos)}`).join(" + "),
      v.itens.map((i) => `${qtd(i.quantidade)} ${i.nome}`).join(", "),
      v.registradaPor,
    ]),
    totais: ["", `${concluidas.length} concluídas`, vendas.length - concluidas.length ? `${vendas.length - concluidas.length} canceladas` : "", valor(concluidas.reduce((s, v) => s + v.totalCentavos, 0)), "", "", ""],
  };
}

export function tabelaDoFluxo(lancamentos: LancamentoExportado[]): Tabela {
  const comSinal = (l: LancamentoExportado) => (l.tipo === "ENTRADA" ? l.valorCentavos : -l.valorCentavos);
  const entradas = lancamentos.filter((l) => l.tipo === "ENTRADA").reduce((s, l) => s + l.valorCentavos, 0);
  const saidas = lancamentos.filter((l) => l.tipo === "SAIDA").reduce((s, l) => s + l.valorCentavos, 0);
  return {
    titulo: "Fluxo de caixa",
    colunas: [
      { titulo: "Data", largura: 0.1 },
      { titulo: "Tipo", largura: 0.08 },
      { titulo: "Origem", largura: 0.11 },
      { titulo: "Categoria", largura: 0.13 },
      { titulo: "Descrição", largura: 0.36 },
      { titulo: "Valor", largura: 0.12, numero: true },
      { titulo: "Estornado", largura: 0.1 },
    ],
    linhas: lancamentos.map((l) => [
      dia(l.data),
      l.tipo === "ENTRADA" ? "Entrada" : "Saída",
      ORIGEM[l.origem] ?? l.origem,
      CATEGORIAS[l.categoria],
      l.descricao ?? (l.vendaNumero !== null ? `Venda nº ${l.vendaNumero}` : (l.conta ?? "")),
      valor(comSinal(l)),
      l.estornado ? "Sim" : "",
    ]),
    totais: ["", "", "", "", `Entradas ${valor(entradas)} · Saídas ${valor(saidas)}`, valor(entradas - saidas), ""],
  };
}

/**
 * Um pagamento da conta (SPEC-026, 5.7; SPEC-028, 5.6): data, forma e valor; o desconto e o acréscimo, com
 * o motivo; e a marca do estorno.
 */
function textoDoPagamento(p: ContaExportada["pagamentos"][number]): string {
  let t = `${dia(p.data)} ${rotuloDaForma(p.forma)} ${valor(p.valorCentavos)}`;
  if (p.descontoCentavos) t += `, desconto ${valor(p.descontoCentavos)}${p.motivoDesconto ? ` (${ROTULO_MOTIVO_DO_DESCONTO[p.motivoDesconto]})` : ""}`;
  if (p.acrescimoCentavos) t += `, acréscimo ${valor(p.acrescimoCentavos)}${p.motivoAcrescimo ? ` (${ROTULO_MOTIVO_DO_ACRESCIMO[p.motivoAcrescimo]})` : ""}`;
  if (p.estornadoEm) t += ` [estornado em ${dia(p.estornadoEm)}]`;
  return t;
}

export function tabelaDeContas(contas: ContaExportada[]): Tabela {
  // SPEC-028: o restante já considera os descontos e os acréscimos dos pagamentos.
  const restante = (c: ContaExportada) => (c.status === "CANCELADA" ? 0 : restanteDaConta(c));
  const somar = (tipo: "PAGAR" | "RECEBER") => contas.filter((c) => c.tipo === tipo).reduce((s, c) => s + restante(c), 0);
  return {
    titulo: "Contas a pagar e a receber",
    // SPEC-026 (5.7): fornecedor ou cliente, nº do documento e os pagamentos (data, forma e valor).
    // SPEC-028 (5.6): Descontos e Acréscimos por conta, e o desconto, o acréscimo e o estorno de cada pagamento.
    // Com 13 colunas, o PDF usa a fonte de 7 pt. Larguras medidas nessa fonte: os títulos, "Recebida em parte" e
    // valores até 99.999,99 cabem inteiros. No PDF, os pagamentos continuam nas linhas de baixo, para o desconto,
    // o acréscimo, o motivo e o estorno aparecerem; descrições longas ainda são cortadas e ficam completas no CSV.
    tamanho: 7,
    colunas: [
      { titulo: "Tipo", largura: 0.055 },
      { titulo: "Descrição", largura: 0.1 },
      { titulo: "Fornecedor/Cliente", largura: 0.1 },
      { titulo: "Nº do documento", largura: 0.085 },
      { titulo: "Categoria", largura: 0.07 },
      { titulo: "Vencimento", largura: 0.065 },
      { titulo: "Situação", largura: 0.09 },
      { titulo: "Total", largura: 0.06, numero: true },
      { titulo: "Pago", largura: 0.06, numero: true },
      { titulo: "Descontos", largura: 0.065, numero: true },
      { titulo: "Acréscimos", largura: 0.07, numero: true },
      { titulo: "Restante", largura: 0.065, numero: true },
      { titulo: "Pagamentos", largura: 0.115, quebrar: true },
    ],
    linhas: contas.map((c) => [
      c.tipo === "PAGAR" ? "A pagar" : "A receber",
      c.descricao ?? "",
      c.pessoa ?? "",
      c.numeroDocumento ?? "",
      CATEGORIAS[c.categoria],
      dia(c.vencimento),
      SITUACAO_CONTA[c.tipo][c.status],
      valor(c.totalCentavos),
      valor(c.pagoCentavos),
      valor(c.descontoCentavos),
      valor(c.acrescimoCentavos),
      valor(restante(c)),
      c.pagamentos.map(textoDoPagamento).join(" + "),
    ]),
    // O que falta receber e pagar em células separadas, para caberem no PDF (SPEC-026).
    totais: ["Total", `A receber ${valor(somar("RECEBER"))}`, `A pagar ${valor(somar("PAGAR"))}`, "", "", "", "", "", "", "", "", "", ""],
  };
}

export function tabelaDeRentabilidade(r: Rentabilidade): Tabela {
  const pct = (p: number | null) => (p === null ? "" : `${String(p).replace(".", ",")}%`);
  return {
    titulo: "Rentabilidade por item",
    // SPEC-024 (5.3): o código interno atual do item, em coluna própria.
    colunas: [
      { titulo: "Código", largura: 0.1 },
      { titulo: "Item", largura: 0.24 },
      { titulo: "Quantidade", largura: 0.1, numero: true },
      { titulo: "Faturamento", largura: 0.12, numero: true },
      { titulo: "Custo", largura: 0.12, numero: true },
      { titulo: "Margem", largura: 0.12, numero: true },
      { titulo: "Margem %", largura: 0.1, numero: true },
      { titulo: "Observação", largura: 0.1 },
    ],
    linhas: r.itens.map((i) => [
      i.codigo ?? "",
      i.nome + (i.arquivado ? " (arquivado)" : ""),
      qtd(i.quantidade),
      valor(i.faturamentoCentavos),
      valor(i.custoCentavos),
      valor(i.margemCentavos),
      pct(i.margemPercentual),
      i.linhasSemCusto ? "sem custo" : "",
    ]),
    totais: ["Total", "", qtd(r.totais.quantidade), valor(r.totais.faturamentoCentavos), valor(r.totais.custoCentavos), valor(r.totais.margemCentavos), pct(r.totais.margemPercentual), ""],
  };
}

/**
 * Inventário do estoque numa data (SPEC-025, 5.3 e 5.5): as colunas pedidas pela contabilidade e
 * a observação de cada linha. Custo e valor ficam vazios sem custo (OPEN-006).
 */
export function tabelaDoInventario(inv: Inventario): Tabela {
  return {
    titulo: "Inventário do estoque",
    colunas: [
      // A observação cabe inteira no PDF mesmo com as duas marcas juntas (quantidade negativa e custo do início).
      { titulo: "Código", largura: 0.08 },
      { titulo: "Descrição", largura: 0.23 },
      { titulo: "Unidade", largura: 0.06 },
      { titulo: "NCM", largura: 0.08 },
      { titulo: "Quantidade", largura: 0.08, numero: true },
      { titulo: "Custo unitário", largura: 0.09, numero: true },
      { titulo: "Valor total", largura: 0.08, numero: true },
      { titulo: "Observação", largura: 0.3 },
    ],
    linhas: inv.linhas.map((l) => [
      l.codigo ?? "",
      l.nome + (l.arquivado ? " (arquivado)" : ""),
      siglaDaUnidade(l.unidade),
      l.ncm ?? "",
      qtd(l.quantidade),
      l.valorCentavos === null ? "" : valor(l.custoCentavos),
      l.valorCentavos === null ? "" : valor(l.valorCentavos),
      observacaoDaLinha(l),
    ]),
    totais: ["Total", "", "", "", "", "", valor(inv.totalCentavos), ""],
  };
}

/** Forma de pagar da compra (SPEC-030, 5.2): "À vista", "A prazo 3x" ou "Entrada + 2x". */
export function formaDePagarDaCompra(c: Pick<CompraExportada, "condicao" | "entrada" | "parcelas">): string {
  if (c.condicao === "A_VISTA") return "À vista";
  return c.entrada ? `Entrada + ${c.parcelas}x` : `A prazo ${c.parcelas}x`;
}

/** Um produto da compra (SPEC-030, 5.2): "100 × EMB-P · Embalagem P a 1,20", com o nome e o código atuais. */
const textoDoProduto = (p: CompraExportada["produtos"][number]) =>
  `${qtd(p.quantidade)} × ${p.codigo ? `${p.codigo} · ` : ""}${p.nome}${p.arquivado ? " (arquivado)" : ""} a ${valor(p.custoUnitarioCentavos)}`;

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * Relatório "Compras" (SPEC-030, 5.1 e 5.2; RF71): uma linha por compra, com os produtos numa coluna
 * (OPEN-002); a cancelada com o motivo e fora dos totais (OPEN-004); o pago e o a pagar das contas (OPEN-005).
 */
export function tabelaDeCompras(compras: CompraExportada[]): Tabela {
  const registradas = compras.filter((c) => c.situacao === "REGISTRADA");
  const canceladas = compras.length - registradas.length;
  const soma = (campo: (c: CompraExportada) => number) => valor(registradas.reduce((s, c) => s + campo(c), 0));
  return {
    titulo: "Compras",
    vazio: "Nenhuma compra no período.",
    // Com 14 colunas, o PDF usa a fonte de 7 pt, como o relatório de Contas. A situação (com o motivo do
    // cancelamento) e os produtos continuam nas linhas de baixo; o CSV traz tudo inteiro. Larguras medidas
    // nessa fonte: títulos, "Sem nota fiscal", "Entrada + 12x" e valores até 99999,99 cabem (teste T01).
    tamanho: 7,
    colunas: [
      { titulo: "Nº", largura: 0.04, numero: true },
      { titulo: "Data", largura: 0.055 },
      { titulo: "Situação", largura: 0.08, quebrar: true },
      { titulo: "Fornecedor", largura: 0.09 },
      { titulo: "Documento", largura: 0.075 },
      { titulo: "Produtos", largura: 0.184, quebrar: true },
      // Títulos longos em duas linhas no PDF, para sobrar espaço para os produtos.
      { titulo: "Produtos (R$)", largura: 0.06, numero: true, quebrar: true },
      { titulo: "Frete", largura: 0.057, numero: true },
      { titulo: "Outras despesas", largura: 0.06, numero: true, quebrar: true },
      { titulo: "Desconto", largura: 0.06, numero: true },
      { titulo: "Total", largura: 0.057, numero: true },
      { titulo: "Forma de pagar", largura: 0.068, quebrar: true },
      { titulo: "Pago", largura: 0.057, numero: true },
      { titulo: "A pagar", largura: 0.057, numero: true },
    ],
    linhas: compras.map((c) => [
      String(c.numero),
      diaBrasileiro(c.data),
      c.situacao === "REGISTRADA" ? "Registrada" : c.cancelamento ? `Cancelada em ${dia(c.cancelamento.em)}: ${c.cancelamento.motivo}` : "Cancelada",
      c.fornecedor,
      c.semNotaFiscal ? "Sem nota fiscal" : (c.numeroDocumento ?? ""),
      c.produtos.map(textoDoProduto).join("; "),
      valor(c.valorProdutosCentavos),
      valor(c.freteCentavos),
      valor(c.outrasDespesasCentavos),
      valor(c.descontoCentavos),
      valor(c.totalCentavos),
      formaDePagarDaCompra(c),
      valor(c.pagoCentavos),
      valor(c.aPagarCentavos),
    ]),
    totais: [
      "Total",
      "",
      plural(registradas.length, "registrada", "registradas"),
      canceladas ? plural(canceladas, "cancelada", "canceladas") : "",
      "",
      "",
      soma((c) => c.valorProdutosCentavos),
      soma((c) => c.freteCentavos),
      soma((c) => c.outrasDespesasCentavos),
      soma((c) => c.descontoCentavos),
      soma((c) => c.totalCentavos),
      "",
      soma((c) => c.pagoCentavos),
      soma((c) => c.aPagarCentavos),
    ],
  };
}

/** Item do Catálogo no arquivo, com o mínimo em vigor (manual ou sugerido) do produto (SPEC-030, 5.3). */
export type ItemDoArquivo = ItemExportado & { minimo: number | null };

const reaisParaPlanilha = (reais: number) => valor(Math.round(reais * 100));

/**
 * Exportação do Catálogo (SPEC-030, 5.3; RF92): as colunas completas (OPEN-007), com o estoque sempre
 * (OPEN-010). O PDF fica sem os materiais, para caber na página deitada (OPEN-008); o resto é igual.
 */
export function tabelaDoCatalogo(itens: ItemDoArquivo[], formato: "csv" | "pdf"): Tabela {
  const comMateriais = formato === "csv";
  const servicos = itens.filter((i) => i.tipo === "SERVICO").length;
  // `csv`: a coluna só entra no CSV (OPEN-008).
  const colunas: (Coluna & { csv?: true })[] = [
    { titulo: "Código", largura: 0.075 },
    { titulo: "Nome", largura: 0.19 },
    { titulo: "Tipo", largura: 0.055 },
    { titulo: "Categoria", largura: 0.08 },
    { titulo: "Subcategoria", largura: 0.095 },
    { titulo: "Unidade", largura: 0.05 },
    { titulo: "NCM", largura: 0.065 },
    { titulo: "Custo", largura: 0.065, numero: true },
    { titulo: "Preço", largura: 0.065, numero: true },
    { titulo: "Comissão %", largura: 0.075, numero: true },
    { titulo: "Estoque", largura: 0.06, numero: true },
    { titulo: "Mínimo", largura: 0.06, numero: true },
    { titulo: "Materiais", largura: 0, csv: true },
    { titulo: "Situação", largura: 0.065 },
  ];
  const linha = (i: ItemDoArquivo) => {
    const produto = i.tipo === "PRODUTO_FISICO";
    return [
      i.codigo ?? "",
      i.nome,
      produto ? "Produto" : "Serviço",
      ROTULO_CATEGORIA[i.categoria],
      i.subcategoria ?? "",
      siglaDaUnidade(i.unidadeMedida),
      (produto && i.ncm) || "",
      reaisParaPlanilha(i.custoTotal),
      i.precoAtual === null ? "Sem preço" : reaisParaPlanilha(i.precoAtual),
      i.comissaoPercentual === null ? "" : qtd(i.comissaoPercentual),
      produto ? qtd(i.saldo) : "",
      produto && i.minimo !== null ? qtd(i.minimo) : "",
      produto ? "" : i.materiais.map((m) => `${qtd(m.quantidade)} × ${m.nome}`).join("; "),
      i.arquivado ? "Arquivado" : "Ativo",
    ];
  };
  // Total (5.3, item 5): quantos produtos e quantos serviços; sem soma de valores (o valor fica com o inventário).
  const totais = ["Total", `${plural(itens.length - servicos, "produto", "produtos")}, ${plural(servicos, "serviço", "serviços")}`, ...colunas.slice(2).map(() => "")];
  const manter = colunas.map((c) => comMateriais || !c.csv);
  const filtrar = <T>(l: T[]) => l.filter((_, k) => manter[k]);
  return {
    titulo: "Catálogo",
    vazio: "Nenhum item na lista.",
    tamanho: 7,
    colunas: filtrar(colunas).map((c) => ({ titulo: c.titulo, largura: c.largura, numero: c.numero })),
    linhas: itens.map((i) => filtrar(linha(i))),
    totais: filtrar(totais),
  };
}
