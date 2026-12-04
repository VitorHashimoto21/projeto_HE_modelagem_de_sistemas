/**
 * Regras puras da venda (SPEC-008; ADR-005: sem framework nem banco). Dinheiro é
 * calculado em centavos inteiros; quantidades, em milésimos (até 3 casas).
 */

import { somarDias } from "@/lib/dominio/estoque";

/** Formas de pagamento da venda, na ordem da tela; Transferência pela SPEC-029 (RF24). */
export const FORMAS_DE_PAGAMENTO = { DINHEIRO: "Dinheiro", PIX: "PIX", TRANSFERENCIA: "Transferência", DEBITO: "Débito", CREDITO: "Crédito" } as const;
export type FormaDePagamento = keyof typeof FORMAS_DE_PAGAMENTO;

/**
 * SPEC-029 (RN09, RN10, RN45): toda forma gera conta a receber. Os cartões seguem a maquininha (o débito
 * vence no dia seguinte, o crédito todo mês) e são recebidos sozinhos no vencimento. As outras formas
 * vencem na data de recebimento escolhida e só são recebidas por uma pessoa: no Financeiro ou, no registro
 * da venda, com "Recebido agora".
 */
export const ehCartao = (f: FormaDePagamento) => f === "DEBITO" || f === "CREDITO";

/** "Recebido agora" marcado por padrão (OPEN-010): só no Dinheiro. */
export const recebidoAgoraPorPadrao = (f: FormaDePagamento) => f === "DINHEIRO";

/** Último dia aceito para o recebimento (SPEC-029, 5.1): 12 meses depois da venda, o horizonte do crédito em 12x. */
export const limiteDoRecebimento = (diaDaVenda: string) => vencimentoDaParcela(diaDaVenda, 12);

/** O recebimento fica entre o dia da venda e 12 meses depois (dias locais AAAA-MM-DD). */
export const recebimentoValido = (diaDaVenda: string, recebimento: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(recebimento) && !Number.isNaN(Date.parse(`${recebimento}T00:00:00Z`)) && recebimento >= diaDaVenda && recebimento <= limiteDoRecebimento(diaDaVenda);

/**
 * Vencimentos das contas de um pagamento (SPEC-029, 5.2), um por parcela: no crédito, mensais (OPEN-003 da
 * SPEC-008); no débito, o dia seguinte; nas outras formas, a data de recebimento (o dia da venda quando
 * "Recebido agora").
 */
export function vencimentosDoPagamento(p: { forma: FormaDePagamento; parcelas: number; recebimentoEm?: string | null; recebidoAgora?: boolean }, diaDaVenda: string): string[] {
  if (p.forma === "CREDITO") return Array.from({ length: p.parcelas }, (_, i) => vencimentoDaParcela(diaDaVenda, i + 1));
  if (p.forma === "DEBITO") return [somarDias(diaDaVenda, 1)];
  return [p.recebidoAgora ? diaDaVenda : (p.recebimentoEm ?? diaDaVenda)];
}

export const MAX_PARCELAS = 12;
/** SPEC-029 (OPEN-004): a venda aceita a data de até 90 dias atrás, como o Financeiro, o Estoque e as Compras (antes, 7 dias). */
export const DIAS_RETROATIVOS = 90;

/**
 * SPEC-029 (5.3, OPEN-005): na venda com data passada, as contas de cartão com vencimento até hoje são
 * recebidas no próprio registro, cada uma na data do vencimento e com a taxa da maquininha. As outras
 * formas ficam em aberto, a não ser que tenham "Recebido agora".
 */
export const recebidaNoRegistro = (forma: FormaDePagamento, vencimento: string, hoje: string) => ehCartao(forma) && vencimento <= hoje;

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Mês por extenso de um dia AAAA-MM-DD: "novembro de 2026". */
export const mesPorExtenso = (dia: string) => `${MESES[Number(dia.slice(5, 7)) - 1]} de ${dia.slice(0, 4)}`;

/** SPEC-029 (5.6, OPEN-006): a data da venda é de um mês que já terminou (dias locais AAAA-MM-DD). */
export const mesEncerrado = (diaDaVenda: string, hoje: string) => diaDaVenda.slice(0, 7) < hoje.slice(0, 7);

/**
 * Situação de uma conta da venda no detalhe da venda (SPEC-029, 5.7): a receber, atrasada, recebida (na
 * data do último recebimento válido, com o valor e o desconto), recebida em parte ou cancelada.
 */
export type SituacaoDoPagamento =
  | { tipo: "aReceber"; vencimento: string }
  | { tipo: "atrasado"; vencimento: string }
  | { tipo: "recebido"; data: string | null; recebidoCentavos: number; descontoCentavos: number }
  | { tipo: "emParte"; recebidoCentavos: number; totalCentavos: number; atrasadoDesde: string | null }
  | { tipo: "cancelado" };

export function situacaoDoPagamento(
  c: { status: "ABERTA" | "PARCIAL" | "QUITADA" | "CANCELADA"; vencimento: string; totalCentavos: number; recebidoCentavos: number; descontoCentavos: number; ultimoRecebimento: string | null },
  hoje: string,
): SituacaoDoPagamento {
  if (c.status === "CANCELADA") return { tipo: "cancelado" };
  if (c.status === "QUITADA") return { tipo: "recebido", data: c.ultimoRecebimento, recebidoCentavos: c.recebidoCentavos, descontoCentavos: c.descontoCentavos };
  const atrasada = c.vencimento < hoje;
  if (c.status === "PARCIAL") return { tipo: "emParte", recebidoCentavos: c.recebidoCentavos, totalCentavos: c.totalCentavos, atrasadoDesde: atrasada ? c.vencimento : null };
  return atrasada ? { tipo: "atrasado", vencimento: c.vencimento } : { tipo: "aReceber", vencimento: c.vencimento };
}

const diaBr = (dia: string) => dia.split("-").reverse().join("/");

/** Os textos da 5.7. A venda anterior à SPEC-029, sem conta, mostra "Recebido na venda". */
export function textoDaSituacao(s: SituacaoDoPagamento): string {
  switch (s.tipo) {
    case "aReceber":
      return `A receber em ${diaBr(s.vencimento)}`;
    case "atrasado":
      return `Atrasado desde ${diaBr(s.vencimento)}`;
    case "recebido":
      return `${s.data ? `Recebido em ${diaBr(s.data)}` : "Recebido"}: ${reaisDeCentavos(s.recebidoCentavos)}${s.descontoCentavos > 0 ? `, com ${reaisDeCentavos(s.descontoCentavos)} de desconto` : ""}`;
    case "emParte":
      return `Recebido em parte: ${reaisDeCentavos(s.recebidoCentavos)} de ${reaisDeCentavos(s.totalCentavos)}${s.atrasadoDesde ? ` · Atrasado desde ${diaBr(s.atrasadoDesde)}` : ""}`;
    case "cancelado":
      return "Cancelado";
  }
}

/**
 * O selo de cada situação é o das contas do Financeiro (`SeloDaConta`): a mesma situação, o mesmo selo, com os
 * mesmos tons e ícones (correção da homologação da etapa 3b). A conta atrasada mostra a situação e "Atrasada".
 */
export function seloDaSituacao(s: SituacaoDoPagamento): { status: "ABERTA" | "PARCIAL" | "QUITADA" | "CANCELADA"; atrasada: boolean } {
  switch (s.tipo) {
    case "aReceber":
      return { status: "ABERTA", atrasada: false };
    case "atrasado":
      return { status: "ABERTA", atrasada: true };
    case "recebido":
      return { status: "QUITADA", atrasada: false };
    case "emParte":
      return { status: "PARCIAL", atrasada: s.atrasadoDesde !== null };
    case "cancelado":
      return { status: "CANCELADA", atrasada: false };
  }
}

export const RECEBIDO_NA_VENDA = "Recebido na venda";

/** Diálogo da venda num mês que já terminou (SPEC-029, 5.10). */
export const AVISO_DO_MES_ENCERRADO = {
  titulo: (diaDaVenda: string) => `Registrar venda em ${mesPorExtenso(diaDaVenda)}?`,
  texto: "Esse mês já terminou. A venda muda o faturamento, o RBT12, o Simples estimado e a Calculadora desse mês.",
  confirmar: "Registrar mesmo assim",
};

/**
 * Cancelamento e troca (SPEC-029, 5.8): o valor ainda não recebido em Dinheiro, Pix e Transferência. As contas
 * da venda em aberto ficam canceladas, e esse valor não entra no reembolso nem no crédito de troca (OPEN-011).
 * As contas dos cartões (débito e parcelas do crédito) ficam de fora: a maquininha estorna.
 */
export const FORMAS_DO_AVISO_DE_CANCELAMENTO: readonly string[] = ["DINHEIRO", "PIX", "TRANSFERENCIA"];

/** Soma o restante das contas em aberto ou parciais da venda nas formas do aviso (5.8). */
export function naoRecebidoDoCancelamento(contasEmAberto: { forma: string; restanteCentavos: number }[]): number {
  return contasEmAberto.filter((c) => FORMAS_DO_AVISO_DE_CANCELAMENTO.includes(c.forma)).reduce((s, c) => s + Math.max(0, c.restanteCentavos), 0);
}

/** Aviso antes de confirmar o cancelamento ou a troca (SPEC-029, 5.10). */
export const avisoDoNaoRecebido = (valorCentavos: number) =>
  `${reaisDeCentavos(valorCentavos)} desta venda ainda não teve o recebimento confirmado. Se o cliente já pagou, confirme o recebimento no Financeiro antes de cancelar: o que não foi confirmado não entra no reembolso nem no crédito de troca.`;

export const paraCentavos = (reais: number) => Math.round(reais * 100);
export const paraReais = (centavos: number) => centavos / 100;

/**
 * Subtotal da linha em centavos: preço × quantidade, arredondado ao centavo (meio para
 * cima). Inteiros grandes: preço (até 999.999.999 centavos) × milésimos não cabem em
 * Number sem perder precisão, por isso BigInt.
 */
export function subtotalEmCentavos(precoCentavos: number, quantidade: number): number {
  const milesimos = BigInt(Math.round(quantidade * 1000));
  const produto = BigInt(precoCentavos) * milesimos; // centavos × 1000
  return Number((produto + BigInt(500)) / BigInt(1000));
}

/** Total da venda = Σ subtotais arredondados por linha (INV-003). */
export function totalEmCentavos(linhas: { precoCentavos: number; quantidade: number }[]): number {
  return linhas.reduce((soma, l) => soma + subtotalEmCentavos(l.precoCentavos, l.quantidade), 0);
}

/** RN11: valor ÷ N truncado em centavos; a diferença vai para a 1ª parcela. */
export function dividirEmParcelas(valorCentavos: number, n: number): number[] {
  if (!Number.isInteger(n) || n < 1 || n > MAX_PARCELAS) throw new Error("Número de parcelas inválido.");
  const base = Math.floor(valorCentavos / n);
  const parcelas = Array.from({ length: n }, () => base);
  parcelas[0] += valorCentavos - base * n;
  return parcelas;
}

/**
 * Vencimento da parcela k (OPEN-003): o mesmo dia da venda, k meses depois; se o mês não
 * tem esse dia, o último dia do mês. Dias locais AAAA-MM-DD.
 */
export function vencimentoDaParcela(diaDaVenda: string, k: number): string {
  const [ano, mes, dia] = diaDaVenda.split("-").map(Number);
  const alvo = new Date(Date.UTC(ano, mes - 1 + k, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(dia, ultimo));
  return alvo.toISOString().slice(0, 10);
}

/** Troco do pagamento em dinheiro (OPEN-004): só exibido, nunca gravado. */
export function troco(recebidoCentavos: number, valorEmDinheiroCentavos: number): number | null {
  return recebidoCentavos >= valorEmDinheiroCentavos ? recebidoCentavos - valorEmDinheiroCentavos : null;
}

/** "R$ 1.234,56" a partir de centavos. */
export const reaisDeCentavos = (centavos: number) =>
  paraReais(centavos).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// ---------- Cancelamento e troca (SPEC-011) ----------

/** Motivos do cancelamento (OPEN-002); o detalhe é obrigatório em "Outro". */
export const MOTIVOS_CANCELAMENTO = {
  ERRO_REGISTRO: "Erro no registro",
  DEVOLUCAO: "Devolução",
  TROCA: "Troca",
  DESISTENCIA: "Desistência do cliente",
  OUTRO: "Outro",
} as const;
export type MotivoDeCancelamento = keyof typeof MOTIVOS_CANCELAMENTO;

/** Como o dinheiro é devolvido (OPEN-003). */
export const FORMAS_DE_REEMBOLSO = { DINHEIRO: "Dinheiro", PIX: "PIX", DEBITO: "Débito", ESTORNO_CARTAO: "Estorno no cartão" } as const;
export type FormaDeReembolso = keyof typeof FORMAS_DE_REEMBOLSO;

/**
 * Acerto do cancelamento (RN25, RN26, INV-004): crédito de troca = min(valor da troca,
 * recebido); reembolso = recebido − crédito; restante da troca = troca − crédito (pago em
 * formas normais). Sem troca, tudo o que foi recebido é reembolsado.
 */
export function acertoDoCancelamento(recebidoCentavos: number, trocaCentavos: number | null) {
  const creditoCentavos = trocaCentavos === null ? 0 : Math.min(trocaCentavos, Math.max(0, recebidoCentavos));
  return {
    creditoCentavos,
    reembolsoCentavos: Math.max(0, recebidoCentavos) - creditoCentavos,
    restanteCentavos: trocaCentavos === null ? 0 : trocaCentavos - creditoCentavos,
  };
}

// ---------- Ajustes na venda (SPEC-017) ----------

/** Motivo do ajuste de preço: obrigatório e curto (OPEN-006). */
export const MAX_MOTIVO_AJUSTE = 120;

const milesimos = (v: number) => Math.round(v * 1000) / 1000;

/**
 * Quantidades padrão dos materiais na linha: quantidade do catálogo × quantidade do serviço
 * (RN05), em milésimos — o mesmo arredondamento da baixa sem ajuste (SPEC-008).
 */
export function materiaisPadraoDaLinha(materiais: { materialId: string; quantidade: number }[], quantidadeDaLinha: number) {
  return materiais.map((m) => ({ materialId: m.materialId, quantidade: milesimos(quantidadeDaLinha * m.quantidade) }));
}

/**
 * Custo unitário da linha com os materiais informados na venda (INV-005): custo próprio +
 * Σ (custo do material × quantidade usada na linha) ÷ quantidade da linha, em reais com 2 casas.
 */
export function custoUnitarioComMateriais(custoBase: number, materiais: { custo: number; quantidade: number }[], quantidadeDaLinha: number): number {
  const materiaisNaLinha = materiais.reduce((s, m) => s + m.custo * m.quantidade, 0);
  return Math.round((custoBase + materiaisNaLinha / quantidadeDaLinha) * 100) / 100;
}
