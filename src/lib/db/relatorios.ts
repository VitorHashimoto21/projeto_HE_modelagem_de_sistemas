import type {
  CategoriaLancamento,
  CondicaoCompra,
  FormaPagamento,
  MotivoAcrescimo,
  MotivoDesconto,
  OrigemLancamento,
  SituacaoCompra,
  StatusConta,
  StatusVenda,
  TipoConta,
  TipoLancamento,
} from "@/generated/prisma/enums";
import { intervaloDoDia } from "@/lib/dominio/datas";
import { centavosDe, restanteDaConta } from "@/lib/dominio/financeiro";
import type { LinhaVendida } from "@/lib/dominio/relatorios";
import { nomeDeExibicao } from "@/lib/dominio/cliente";
import type { FormaDoPagamento } from "@/lib/dominio/contas";
import type { ClienteDoNegocio } from "./cliente-do-negocio";

/**
 * Leituras dos relatórios do plano pago (SPEC-013, 5.3 e 5.4). Só leitura, pelo cliente do
 * negócio; o SQL direto filtra o negocioId à mão (INV-008). Período em dias locais [de, ate].
 */

export type VendaExportada = {
  numero: number;
  data: Date;
  status: StatusVenda;
  totalCentavos: number;
  pagamentos: { forma: FormaPagamento; valorCentavos: number; parcelas: number }[];
  itens: { nome: string; quantidade: number }[];
  registradaPor: string;
};

export type LancamentoExportado = {
  data: Date;
  tipo: TipoLancamento;
  origem: OrigemLancamento;
  categoria: CategoriaLancamento;
  descricao: string | null;
  valorCentavos: number;
  vendaNumero: number | null;
  conta: string | null;
  estornado: boolean;
};

export type ContaExportada = {
  tipo: TipoConta;
  descricao: string | null;
  categoria: CategoriaLancamento;
  vencimento: Date;
  status: StatusConta;
  totalCentavos: number;
  pagoCentavos: number;
  /** SPEC-028: totais dos descontos e dos acréscimos (o restante já os considera). */
  descontoCentavos: number;
  acrescimoCentavos: number;
  /** SPEC-026 (5.7): fornecedor ou cliente (o da venda, nas contas do cartão), nº do documento e pagamentos. */
  pessoa: string | null;
  numeroDocumento: string | null;
  /** SPEC-028 (5.6): cada pagamento com o desconto e o acréscimo, com o motivo, e o estorno, se houve. */
  pagamentos: {
    data: Date;
    forma: FormaDoPagamento | null;
    valorCentavos: number;
    descontoCentavos?: number;
    acrescimoCentavos?: number;
    motivoDesconto?: MotivoDesconto | null;
    motivoAcrescimo?: MotivoAcrescimo | null;
    estornadoEm?: Date | null;
  }[];
};

/** SPEC-030 (5.2): uma compra do período, com os produtos e o pago e o a pagar das contas. */
export type CompraExportada = {
  numero: number;
  /** Data da compra (AAAA-MM-DD). */
  data: string;
  situacao: SituacaoCompra;
  cancelamento: { em: Date; motivo: string } | null;
  fornecedor: string;
  numeroDocumento: string | null;
  semNotaFiscal: boolean;
  /** Nome e código atuais do produto (como na rentabilidade e no inventário). */
  produtos: { nome: string; codigo: string | null; arquivado: boolean; quantidade: number; custoUnitarioCentavos: number }[];
  valorProdutosCentavos: number;
  freteCentavos: number;
  outrasDespesasCentavos: number;
  descontoCentavos: number;
  totalCentavos: number;
  condicao: CondicaoCompra;
  /** Na compra a prazo: se há conta de entrada e quantas parcelas. */
  entrada: boolean;
  parcelas: number;
  /** OPEN-005: das contas não canceladas, o que já saiu do caixa e o que falta (SPEC-028: com descontos e acréscimos). */
  pagoCentavos: number;
  aPagarCentavos: number;
};

const PESSOA = { select: { tipo: true, nome: true, nomeFantasia: true } } as const;

const num = (v: unknown) => Number(String(v));

export function criarConsultasDeRelatorios(cliente: ClienteDoNegocio, negocioId: string) {
  const periodo = (de: string, ate: string) => ({ gte: intervaloDoDia(de).inicio, lt: intervaloDoDia(ate).fim });

  return {
    /** Itens vendidos no período, só vendas concluídas (RF70, RN25). */
    async rentabilidade(de: string, ate: string): Promise<LinhaVendida[]> {
      const p = periodo(de, ate);
      const linhas = await cliente.$queryRaw<
        { itemId: string; nome: string; codigo: string | null; arquivado: boolean; quantidade: unknown; faturamento: unknown; custo: unknown; semCusto: bigint }[]
      >`
        SELECT i.id AS "itemId", i.nome, i.codigo, (i."arquivadoEm" IS NOT NULL) AS arquivado,
               SUM(iv.quantidade) AS quantidade,
               SUM(ROUND(iv."precoUnitario" * iv.quantidade, 2)) AS faturamento,
               SUM(ROUND(iv."custoUnitario" * iv.quantidade, 2)) AS custo,
               COUNT(*) FILTER (WHERE iv."custoUnitario" = 0) AS "semCusto"
        FROM "ItemVenda" iv
        JOIN "Venda" v ON v.id = iv."vendaId"
        JOIN "Item" i ON i.id = iv."itemId"
        WHERE v."negocioId" = ${negocioId}::uuid AND v.status = 'CONCLUIDA' AND v."data" >= ${p.gte} AND v."data" < ${p.lt}
        GROUP BY i.id, i.nome, i.codigo, i."arquivadoEm"`;
      return linhas.map((l) => ({
        itemId: l.itemId,
        nome: l.nome,
        codigo: l.codigo,
        arquivado: l.arquivado,
        quantidade: num(l.quantidade),
        faturamentoCentavos: centavosDe(l.faturamento),
        custoCentavos: centavosDe(l.custo),
        linhasSemCusto: Number(l.semCusto),
      }));
    },

    /** Vendas do período, canceladas inclusive (marcadas na exportação — INV-007). */
    async vendas(de: string, ate: string): Promise<VendaExportada[]> {
      const lista = await cliente.venda.findMany({
        where: { data: periodo(de, ate) },
        orderBy: [{ data: "asc" }, { numero: "asc" }],
        select: {
          numero: true,
          data: true,
          status: true,
          valorTotal: true,
          registradaPor: { select: { nome: true } },
          pagamentos: { select: { forma: true, valor: true, parcelas: true } },
          itens: { select: { quantidade: true, item: { select: { nome: true } } } },
        },
      });
      return lista.map((v) => ({
        numero: v.numero,
        data: v.data,
        status: v.status,
        totalCentavos: centavosDe(v.valorTotal),
        pagamentos: v.pagamentos.map((p) => ({ forma: p.forma, valorCentavos: centavosDe(p.valor), parcelas: p.parcelas })),
        itens: v.itens.map((i) => ({ nome: i.item.nome, quantidade: num(i.quantidade) })),
        registradaPor: v.registradaPor.nome,
      }));
    },

    /** Lançamentos do período (o mesmo extrato do fluxo de caixa — INV-007). */
    async lancamentos(de: string, ate: string): Promise<LancamentoExportado[]> {
      const lista = await cliente.lancamentoFinanceiro.findMany({
        where: { data: periodo(de, ate) },
        orderBy: [{ data: "asc" }, { id: "asc" }],
        select: {
          data: true,
          tipo: true,
          origem: true,
          categoria: true,
          descricao: true,
          valor: true,
          venda: { select: { numero: true } },
          conta: { select: { descricao: true } },
          estornadoPor: { select: { id: true } },
        },
      });
      return lista.map((l) => ({
        data: l.data,
        tipo: l.tipo,
        origem: l.origem,
        categoria: l.categoria,
        descricao: l.descricao,
        valorCentavos: centavosDe(l.valor),
        vendaNumero: l.venda?.numero ?? null,
        conta: l.conta?.descricao ?? null,
        estornado: l.estornadoPor !== null,
      }));
    },

    /** Contas com vencimento no período, em qualquer situação. */
    async contas(de: string, ate: string): Promise<ContaExportada[]> {
      const lista = await cliente.contaPagarReceber.findMany({
        where: { vencimento: periodo(de, ate) },
        orderBy: [{ vencimento: "asc" }, { id: "asc" }],
        select: {
          tipo: true,
          descricao: true,
          categoria: true,
          vencimento: true,
          status: true,
          valorTotal: true,
          valorPago: true,
          valorDesconto: true,
          valorAcrescimo: true,
          numeroDocumento: true,
          fornecedor: PESSOA,
          cliente: PESSOA,
          parcela: { select: { pagamento: { select: { venda: { select: { cliente: PESSOA } } } } } },
          // SPEC-028 (5.6): os pagamentos, com os estornados marcados; os próprios estornos ficam de fora.
          lancamentos: {
            where: { origem: "CONTA" },
            orderBy: { data: "asc" },
            select: {
              data: true,
              formaPagamento: true,
              valor: true,
              desconto: true,
              acrescimo: true,
              motivoDesconto: true,
              motivoAcrescimo: true,
              estornadoPor: { select: { data: true, registradoEm: true } },
            },
          },
        },
      });
      return lista.map((c) => {
        const pessoa = c.fornecedor ?? c.cliente ?? c.parcela?.pagamento.venda.cliente ?? null;
        return {
          tipo: c.tipo,
          descricao: c.descricao,
          categoria: c.categoria,
          vencimento: c.vencimento,
          status: c.status,
          totalCentavos: centavosDe(c.valorTotal),
          pagoCentavos: centavosDe(c.valorPago),
          descontoCentavos: centavosDe(c.valorDesconto),
          acrescimoCentavos: centavosDe(c.valorAcrescimo),
          pessoa: pessoa && nomeDeExibicao(pessoa),
          numeroDocumento: c.numeroDocumento,
          pagamentos: c.lancamentos.map((l) => ({
            data: l.data,
            forma: l.formaPagamento,
            valorCentavos: centavosDe(l.valor),
            descontoCentavos: centavosDe(l.desconto),
            acrescimoCentavos: centavosDe(l.acrescimo),
            motivoDesconto: l.motivoDesconto,
            motivoAcrescimo: l.motivoAcrescimo,
            // Quando o estorno foi feito (SPEC-028, etapa 4); nos anteriores, a própria data do estorno.
            estornadoEm: l.estornadoPor ? (l.estornadoPor.registradoEm ?? l.estornadoPor.data) : null,
          })),
        };
      });
    },

    /** SPEC-030 (5.1): compras com a data da compra no período, canceladas inclusive, numa ida ao banco. */
    async compras(de: string, ate: string): Promise<CompraExportada[]> {
      const lista = await cliente.compra.findMany({
        // A data da compra é um dia (@db.Date), sem fuso.
        where: { data: { gte: new Date(`${de}T00:00:00Z`), lte: new Date(`${ate}T00:00:00Z`) } },
        orderBy: [{ data: "asc" }, { numero: "asc" }],
        select: {
          numero: true,
          data: true,
          situacao: true,
          canceladaEm: true,
          motivoCancelamento: true,
          numeroDocumento: true,
          semNotaFiscal: true,
          valorProdutos: true,
          frete: true,
          outrasDespesas: true,
          desconto: true,
          total: true,
          condicao: true,
          valorEntrada: true,
          fornecedor: PESSOA,
          itens: {
            orderBy: { item: { nome: "asc" } },
            select: { quantidade: true, custoUnitario: true, item: { select: { nome: true, codigo: true, arquivadoEm: true } } },
          },
          contas: { select: { status: true, valorTotal: true, valorPago: true, valorDesconto: true, valorAcrescimo: true } },
        },
      });
      return lista.map((c) => {
        const abertas = c.contas.filter((k) => k.status !== "CANCELADA");
        const valores = abertas.map((k) => ({
          totalCentavos: centavosDe(k.valorTotal),
          pagoCentavos: centavosDe(k.valorPago),
          descontoCentavos: centavosDe(k.valorDesconto),
          acrescimoCentavos: centavosDe(k.valorAcrescimo),
        }));
        const entrada = c.condicao === "A_PRAZO" && c.valorEntrada !== null && centavosDe(c.valorEntrada) > 0;
        return {
          numero: c.numero,
          data: c.data.toISOString().slice(0, 10),
          situacao: c.situacao,
          cancelamento: c.situacao === "CANCELADA" && c.canceladaEm ? { em: c.canceladaEm, motivo: c.motivoCancelamento ?? "" } : null,
          fornecedor: nomeDeExibicao(c.fornecedor),
          numeroDocumento: c.numeroDocumento,
          semNotaFiscal: c.semNotaFiscal,
          produtos: c.itens.map((i) => ({
            nome: i.item.nome,
            codigo: i.item.codigo,
            arquivado: i.item.arquivadoEm !== null,
            quantidade: num(i.quantidade),
            custoUnitarioCentavos: centavosDe(i.custoUnitario),
          })),
          valorProdutosCentavos: centavosDe(c.valorProdutos),
          freteCentavos: centavosDe(c.frete),
          outrasDespesasCentavos: centavosDe(c.outrasDespesas),
          descontoCentavos: centavosDe(c.desconto),
          totalCentavos: centavosDe(c.total),
          condicao: c.condicao,
          entrada,
          // As contas da compra a prazo são a entrada (se houver) e as parcelas, inclusive as canceladas.
          parcelas: c.condicao === "A_PRAZO" ? c.contas.length - (entrada ? 1 : 0) : 0,
          pagoCentavos: valores.reduce((s, k) => s + k.pagoCentavos, 0),
          aPagarCentavos: valores.reduce((s, k) => s + restanteDaConta(k), 0),
        };
      });
    },
  };
}

export type ConsultasDeRelatorios = ReturnType<typeof criarConsultasDeRelatorios>;
