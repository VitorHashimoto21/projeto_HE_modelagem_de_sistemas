import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { comNegocio } from "@/lib/db/cliente-do-negocio";
import { criarPrismaClient } from "@/lib/db/criar-cliente";
import { criarConsultasFinanceiras } from "@/lib/db/financeiro";
import { criarConsultasDePrecificacao } from "@/lib/db/precificacao";
import { criarConsultasDeVendas } from "@/lib/db/vendas";
import { hoje as hojeLocal, intervaloDoDia } from "@/lib/dominio/datas";
import { somarDias } from "@/lib/dominio/estoque";
import { competenciaDoDia, somarMeses } from "@/lib/dominio/financeiro";
import { vencimentoDaParcela } from "@/lib/dominio/venda";
import * as servicos from "@/lib/vendas/servicos";
import { MENSAGENS_VENDA } from "@/lib/vendas/validacao";
import { urlDoBancoDeTeste } from "../apoio/banco-de-teste";

// SPEC-029 — etapa 1 (seção 12): contas a receber de toda forma, "Recebido agora" com a permissão,
// recebimento automático só dos cartões e a taxa sugerida só neles (T02, T03, T07, parte).
// Etapa 2: venda com data de até 90 dias atrás, com as contas de cartão vencidas recebidas no registro
// (T02, T03, T06, parte). Etapa 3c: o valor ainda não recebido na prévia do cancelamento e da troca (T05).

const base: PrismaClient = criarPrismaClient(urlDoBancoDeTeste());
const HOJE = hojeLocal();
const MES = competenciaDoDia(HOJE);

let usuario: string;
let negocioA: string;
let negocioB: string;

const cliente = (negocioId = negocioA) => comNegocio(base, { negocioId, usuarioId: usuario });
const fin = (negocioId = negocioA) => criarConsultasFinanceiras(cliente(negocioId), negocioId);
const deps = (extra: Partial<servicos.DependenciasDaVenda> = {}, negocioId = negocioA): servicos.DependenciasDaVenda => ({
  vendas: criarConsultasDeVendas(cliente(negocioId), negocioId),
  usuarioId: usuario,
  hoje: HOJE,
  agora: new Date(),
  ...extra,
});
const saldoAtual = async (negocioId = negocioA) => (await fin(negocioId).fluxo({ mes: MES }, HOJE)).saldoAtualCentavos;
const taxaDe = (taxa: number) => base.negocio.update({ where: { id: negocioA }, data: { taxaCartaoMedia: taxa } });
const diaLocal = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

type Pag = { forma: string; valor: number; parcelas?: number; recebimentoEm?: string; recebidoAgora?: boolean };
async function vender(valor: number, pagamentos: Pag[], extra: Partial<servicos.DependenciasDaVenda> = {}, dia?: string) {
  const item = await base.item.create({
    data: { negocioId: negocioA, tipo: "SERVICO", nome: `Serviço ${randomUUID()}`, nomeChave: randomUUID(), categoria: "BELEZA", unidadeMedida: "un", custoBase: 1, precoAtual: valor },
  });
  return servicos.registrarVenda({ carrinho: JSON.stringify({ id: randomUUID(), linhas: [{ itemId: item.id, quantidade: 1 }], pagamentos, ...(dia ? { dia } : {}) }) }, deps(extra));
}
const vendaId = (r: servicos.EstadoDaVenda) => {
  if (r.status !== "registrada") throw new Error(`esperava registrada: ${JSON.stringify(r)}`);
  return r.vendaId;
};
const contasDa = (id: string) =>
  base.contaPagarReceber.findMany({
    where: { parcela: { pagamento: { vendaId: id } } },
    include: { parcela: { include: { pagamento: true } }, lancamentos: true },
    orderBy: [{ vencimento: "asc" }, { descricao: "asc" }],
  });

beforeEach(async () => {
  const tabelas = await base.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await base.$executeRawUnsafe(`TRUNCATE ${tabelas.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  usuario = (await base.usuario.create({ data: { id: randomUUID(), nome: "Gisele", email: "gisele@exemplo.com" } })).id;
  negocioA = (await base.negocio.create({ data: { nome: "Studio A" } })).id;
  negocioB = (await base.negocio.create({ data: { nome: "Studio B" } })).id;
  await base.membroNegocio.create({ data: { negocioId: negocioA, usuarioId: usuario, papel: "DONO" } });
});

afterAll(async () => {
  await base.$disconnect();
});

describe("T02 — contas de toda forma (CA-01, CA-04, CA-07, INV-001, INV-002)", () => {
  it("cada pagamento gera a sua conta, com o vencimento da forma, e o caixa não muda sem o recebimento", async () => {
    const combinado = somarDias(HOJE, 9);
    const id = vendaId(
      await vender(500, [
        { forma: "DINHEIRO", valor: 50 },
        { forma: "PIX", valor: 100 },
        { forma: "PIX", valor: 100, recebimentoEm: combinado },
        { forma: "TRANSFERENCIA", valor: 50 },
        { forma: "DEBITO", valor: 100 },
        { forma: "CREDITO", valor: 100, parcelas: 2 },
      ]),
    );
    const contas = await contasDa(id);
    expect(contas.map((c) => [c.parcela?.pagamento.forma, c.descricao, Number(c.valorTotal), diaLocal(c.vencimento), c.status, c.tipo, c.categoria])).toEqual([
      ["DINHEIRO", "Venda nº 1 — Dinheiro", 50, HOJE, "ABERTA", "RECEBER", "VENDAS"],
      ["PIX", "Venda nº 1 — PIX", 100, HOJE, "ABERTA", "RECEBER", "VENDAS"],
      ["TRANSFERENCIA", "Venda nº 1 — Transferência", 50, HOJE, "ABERTA", "RECEBER", "VENDAS"],
      ["DEBITO", "Venda nº 1 — Débito", 100, somarDias(HOJE, 1), "ABERTA", "RECEBER", "VENDAS"],
      ["PIX", "Venda nº 1 — PIX", 100, combinado, "ABERTA", "RECEBER", "VENDAS"],
      ["CREDITO", "Venda nº 1 — parcela 1/2", 50, vencimentoDaParcela(HOJE, 1), "ABERTA", "RECEBER", "VENDAS"],
      ["CREDITO", "Venda nº 1 — parcela 2/2", 50, vencimentoDaParcela(HOJE, 2), "ABERTA", "RECEBER", "VENDAS"],
    ]);
    // A parcela e a conta têm o mesmo vencimento; a soma das contas é o total da venda.
    expect(contas.every((c) => c.parcela?.vencimento.getTime() === c.vencimento.getTime())).toBe(true);
    expect(contas.reduce((s, c) => s + Number(c.valorTotal), 0)).toBe(500);
    // Nenhuma entrada no caixa: nem direta da venda, nem de recebimento.
    expect(await base.lancamentoFinanceiro.count()).toBe(0);
    expect(await saldoAtual()).toBe(0);
  });

  it("confirmar o recebimento no Financeiro quita a conta e leva o valor ao caixa (CA-01)", async () => {
    const id = vendaId(await vender(100, [{ forma: "PIX", valor: 100 }]));
    const [c] = await contasDa(id);
    const pago = await fin().pagar({ contaId: c.id, valorCentavos: 10000, data: new Date(), usuarioId: usuario, forma: "PIX" });
    expect(pago.status).toBe("QUITADA");
    expect(await saldoAtual()).toBe(10000);
  });
});

describe("T02 — \"Recebido agora\" (CA-02, CA-03, INV-003)", () => {
  it("com Financeiro — criar, a conta nasce quitada, com o recebimento na data da venda, pela pessoa e na forma", async () => {
    const id = vendaId(await vender(80, [{ forma: "DINHEIRO", valor: 50, recebidoAgora: true }, { forma: "PIX", valor: 30 }], { podeReceber: true }));
    const [dinheiro, pix] = await contasDa(id);
    expect([dinheiro.status, Number(dinheiro.valorPago), pix.status, Number(pix.valorPago)]).toEqual(["QUITADA", 50, "ABERTA", 0]);
    expect(dinheiro.lancamentos.map((l) => [l.origem, l.tipo, l.categoria, Number(l.valor), l.formaPagamento, l.usuarioId, l.descricao, l.vendaId])).toEqual([
      ["CONTA", "ENTRADA", "VENDAS", 50, "DINHEIRO", usuario, "Venda nº 1 — Dinheiro", null],
    ]);
    const venda = await base.venda.findUniqueOrThrow({ where: { id } });
    expect(dinheiro.lancamentos[0].data.getTime()).toBe(venda.data.getTime());
    expect(await saldoAtual()).toBe(5000);
  });

  it("numa venda com data passada, o recebimento fica na data da venda", async () => {
    const ontem = somarDias(HOJE, -2);
    const id = vendaId(await vender(40, [{ forma: "TRANSFERENCIA", valor: 40, recebidoAgora: true }], { podeReceber: true }, ontem));
    const [c] = await contasDa(id);
    expect([c.status, diaLocal(c.vencimento), diaLocal(c.lancamentos[0].data), c.lancamentos[0].formaPagamento]).toEqual(["QUITADA", ontem, ontem, "TRANSFERENCIA"]);
  });

  it("sem Financeiro — criar, a venda com \"Recebido agora\" é recusada inteira, e nada é gravado", async () => {
    expect(await vender(50, [{ forma: "DINHEIRO", valor: 50, recebidoAgora: true }])).toEqual({ status: "erro", mensagem: MENSAGENS_VENDA.recebidoAgoraSemPermissao });
    expect(await base.venda.count()).toBe(0);
    expect(await base.contaPagarReceber.count()).toBe(0);
    expect(await base.lancamentoFinanceiro.count()).toBe(0);
    // Sem a marcação, a mesma venda passa, com a conta em aberto.
    const id = vendaId(await vender(50, [{ forma: "DINHEIRO", valor: 50 }]));
    expect((await contasDa(id)).map((c) => c.status)).toEqual(["ABERTA"]);
  });

  it("\"Recebido agora\" no cartão é recusado (os cartões são recebidos sozinhos)", async () => {
    expect(await vender(50, [{ forma: "DEBITO", valor: 50, recebidoAgora: true }], { podeReceber: true })).toEqual({ status: "erro", erros: { pagamentos: MENSAGENS_VENDA.recebidoAgoraNoCartao } });
    expect(await base.venda.count()).toBe(0);
  });

  it("a troca também gera contas e respeita a permissão; o PIX não confirmado da original não vira crédito (CA-12)", async () => {
    const original = vendaId(await vender(100, [{ forma: "PIX", valor: 100 }]));
    const item = await base.item.create({
      data: { negocioId: negocioA, tipo: "SERVICO", nome: "Outro", nomeChave: "outro", categoria: "BELEZA", unidadeMedida: "un", custoBase: 1, precoAtual: 100 },
    });
    const campos = (pagamentos: Pag[]) => ({ motivo: "TROCA", carrinho: JSON.stringify({ id: randomUUID(), linhas: [{ itemId: item.id, quantidade: 1 }], pagamentos }) });
    expect(await servicos.trocarVenda(original, campos([{ forma: "PIX", valor: 100, recebidoAgora: true }]), deps())).toEqual({
      status: "erro",
      mensagem: MENSAGENS_VENDA.recebidoAgoraSemPermissao,
    });
    expect((await base.venda.findUniqueOrThrow({ where: { id: original } })).status).toBe("CONCLUIDA");
    // Sem nada recebido na original, o crédito de troca é zero e a troca é paga inteira (OPEN-011).
    const r = await servicos.trocarVenda(original, campos([{ forma: "PIX", valor: 100 }]), deps());
    expect(r).toMatchObject({ status: "cancelada", creditoCentavos: 0, reembolsoCentavos: 0 });
    const troca = r.status === "cancelada" ? r.trocaId! : "";
    expect((await contasDa(original)).map((c) => c.status)).toEqual(["CANCELADA"]);
    expect((await contasDa(troca)).map((c) => [c.descricao, c.status, Number(c.valorTotal)])).toEqual([["Venda nº 2 — PIX", "ABERTA", 100]]);
    expect(await base.lancamentoFinanceiro.count()).toBe(0);
  });
});

describe("T03 — recebimento automático só dos cartões (CA-05, CA-06, INV-004)", () => {
  it("o débito vence no dia seguinte e é recebido sozinho com a taxa, na forma Débito", async () => {
    await taxaDe(2);
    const id = vendaId(await vender(100, [{ forma: "DEBITO", valor: 100 }]));
    const [c] = await contasDa(id);
    expect(diaLocal(c.vencimento)).toBe(somarDias(HOJE, 1));
    // Hoje ainda não vence: nada a receber.
    expect((await fin().conferir(HOJE)).parcelasRecebidas).toBe(0);
    expect((await fin().conferir(somarDias(HOJE, 1))).parcelasRecebidas).toBe(1);
    const d = await fin().detalharConta(c.id, somarDias(HOJE, 1));
    expect(d).toMatchObject({ status: "QUITADA", pagoCentavos: 9800, descontoCentavos: 200, restanteCentavos: 0 });
    expect(d.lancamentos).toEqual([expect.objectContaining({ valorCentavos: 9800, forma: "DEBITO", registradoPor: null, motivoDesconto: "TAXA_MAQUININHA" })]);
  });

  it("Dinheiro, PIX e Transferência vencidos nunca são recebidos sozinhos; o crédito continua sendo", async () => {
    const id = vendaId(
      await vender(400, [
        { forma: "DINHEIRO", valor: 100 },
        { forma: "PIX", valor: 100 },
        { forma: "TRANSFERENCIA", valor: 100 },
        { forma: "CREDITO", valor: 100, parcelas: 1 },
      ]),
    );
    await base.contaPagarReceber.updateMany({ where: { parcela: { pagamento: { vendaId: id } } }, data: { vencimento: intervaloDoDia(somarDias(HOJE, -1)).inicio } });
    expect((await fin().conferir(HOJE)).parcelasRecebidas).toBe(1);
    const contas = await contasDa(id);
    expect(contas.map((c) => [c.parcela?.pagamento.forma, c.status]).sort()).toEqual([
      ["CREDITO", "QUITADA"],
      ["DINHEIRO", "ABERTA"],
      ["PIX", "ABERTA"],
      ["TRANSFERENCIA", "ABERTA"],
    ]);
    const credito = contas.find((c) => c.parcela?.pagamento.forma === "CREDITO")!;
    expect(credito.lancamentos.map((l) => l.formaPagamento)).toEqual(["CREDITO"]);
  });

  it("a taxa só é sugerida nas contas de cartão (débito e crédito)", async () => {
    await taxaDe(3);
    const id = vendaId(await vender(300, [{ forma: "PIX", valor: 100 }, { forma: "DEBITO", valor: 100 }, { forma: "CREDITO", valor: 100, parcelas: 1 }]));
    const sugestoes = await Promise.all((await contasDa(id)).map(async (c) => [c.parcela?.pagamento.forma, (await fin().detalharConta(c.id, HOJE)).taxaSugerida]));
    expect(sugestoes.sort()).toEqual([
      ["CREDITO", { taxa: 3, descontoCentavos: 300 }],
      ["DEBITO", { taxa: 3, descontoCentavos: 300 }],
      ["PIX", null],
    ]);
  });
});

describe("T03 — venda com data antiga: cartões vencidos recebidos no registro (CA-09, OPEN-005, INV-006)", () => {
  it("crédito em 3x de 47 dias atrás: a parcela vencida é recebida na hora, com a taxa, e as outras ficam abertas (CA-09)", async () => {
    await taxaDe(3);
    // Uma venda de hoje primeiro: a venda com data antiga ganha o próximo número (OPEN-008).
    vendaId(await vender(10, [{ forma: "PIX", valor: 10 }]));
    const dia = somarDias(HOJE, -47);
    const id = vendaId(await vender(300, [{ forma: "CREDITO", valor: 300, parcelas: 3 }], {}, dia));
    const venda = await base.venda.findUniqueOrThrow({ where: { id } });
    expect([venda.numero, diaLocal(venda.data)]).toEqual([2, dia]);
    const contas = await contasDa(id);
    expect(contas.map((c) => [c.descricao, diaLocal(c.vencimento), c.status, Number(c.valorPago), Number(c.valorDesconto)])).toEqual([
      ["Venda nº 2 — parcela 1/3", vencimentoDaParcela(dia, 1), "QUITADA", 97, 3],
      ["Venda nº 2 — parcela 2/3", vencimentoDaParcela(dia, 2), "ABERTA", 0, 0],
      ["Venda nº 2 — parcela 3/3", vencimentoDaParcela(dia, 3), "ABERTA", 0, 0],
    ]);
    // O recebimento é o da conferência: na data do vencimento, na forma da venda, sem pessoa e com a taxa.
    expect(contas[0].lancamentos.map((l) => [l.origem, l.tipo, Number(l.valor), diaLocal(l.data), l.formaPagamento, l.usuarioId, Number(l.desconto), l.motivoDesconto])).toEqual([
      ["CONTA", "ENTRADA", 97, vencimentoDaParcela(dia, 1), "CREDITO", null, 3, "TAXA_MAQUININHA"],
    ]);
    expect(await saldoAtual()).toBe(9700);
    // A conferência não recebe de novo a parcela, nem as que ainda vão vencer.
    expect((await fin().conferir(HOJE)).parcelasRecebidas).toBe(0);
    expect(await saldoAtual()).toBe(9700);
  });

  it("débito de ontem vence hoje e é recebido no registro; sem taxa, pelo valor cheio", async () => {
    await taxaDe(2);
    const ontem = somarDias(HOJE, -1);
    const [debito] = await contasDa(vendaId(await vender(100, [{ forma: "DEBITO", valor: 100 }], {}, ontem)));
    expect([diaLocal(debito.vencimento), debito.status, Number(debito.valorPago), Number(debito.valorDesconto), debito.lancamentos[0].formaPagamento]).toEqual([
      HOJE,
      "QUITADA",
      98,
      2,
      "DEBITO",
    ]);
    await taxaDe(0);
    const [semTaxa] = await contasDa(vendaId(await vender(80, [{ forma: "CREDITO", valor: 80, parcelas: 1 }], {}, somarDias(HOJE, -40))));
    expect([semTaxa.status, Number(semTaxa.valorPago), Number(semTaxa.valorDesconto), semTaxa.lancamentos[0].motivoDesconto]).toEqual(["QUITADA", 80, 0, null]);
    expect(await saldoAtual()).toBe(9800 + 8000);
  });

  it("Dinheiro, PIX e Transferência com data passada ficam abertos, a não ser com \"Recebido agora\"", async () => {
    const dia = somarDias(HOJE, -60);
    const id = vendaId(
      await vender(
        90,
        [
          { forma: "DINHEIRO", valor: 30 },
          { forma: "PIX", valor: 30 },
          { forma: "TRANSFERENCIA", valor: 30, recebidoAgora: true },
        ],
        { podeReceber: true },
        dia,
      ),
    );
    const contas = await contasDa(id);
    expect(contas.map((c) => [c.parcela?.pagamento.forma, diaLocal(c.vencimento), c.status])).toEqual([
      ["DINHEIRO", dia, "ABERTA"],
      ["PIX", dia, "ABERTA"],
      ["TRANSFERENCIA", dia, "QUITADA"],
    ]);
    expect(diaLocal(contas[2].lancamentos[0].data)).toBe(dia);
    expect((await fin().conferir(HOJE)).parcelasRecebidas).toBe(0);
    expect(await saldoAtual()).toBe(3000);
  });

  it("a baixa de estoque fica com a data da venda; 91 dias atrás é recusado, e nada é gravado (INV-006)", async () => {
    const produto = await base.item.create({
      data: { negocioId: negocioA, tipo: "PRODUTO_FISICO", nome: "Esmalte", nomeChave: "esmalte", categoria: "BELEZA", unidadeMedida: "un", custoBase: 5, precoAtual: 20, quantidadeEstoque: 4 },
    });
    const registrar = (dia: string) =>
      servicos.registrarVenda({ carrinho: JSON.stringify({ id: randomUUID(), linhas: [{ itemId: produto.id, quantidade: 1 }], pagamentos: [{ forma: "PIX", valor: 20 }], dia }) }, deps());
    expect(await registrar(somarDias(HOJE, -91))).toEqual({ status: "erro", erros: { dia: MENSAGENS_VENDA.dataInvalida } });
    expect(await base.venda.count()).toBe(0);
    const dia = somarDias(HOJE, -90);
    const id = vendaId(await registrar(dia));
    const [mov] = await base.movimentacaoEstoque.findMany({ where: { vendaId: id } });
    expect([mov.tipo, Number(mov.quantidade), Number(mov.saldoAnterior), Number(mov.saldoPosterior), diaLocal(mov.data)]).toEqual(["SAIDA_VENDA", 1, 4, 3, dia]);
  });
});

describe("T06 — venda num mês encerrado (CA-10, CA-14)", () => {
  it("entra no faturamento e no RBT12 do mês da venda, mesmo sem o recebimento", async () => {
    const mesAnterior = somarMeses(MES, -1);
    const dia = `${mesAnterior}-28`;
    vendaId(await vender(250, [{ forma: "PIX", valor: 250 }], {}, dia));
    const historico = await criarConsultasDePrecificacao(cliente(), negocioA).historico(MES);
    expect(historico.porCompetencia[mesAnterior]).toBe(25000);
    expect(await saldoAtual()).toBe(0);
  });
});

describe("cancelamento e vendas antigas (CA-12, CA-13, INV-007, INV-010)", () => {
  it("cancelar: a conta não recebida é cancelada, e o reembolso é só do recebido", async () => {
    const id = vendaId(await vender(150, [{ forma: "DINHEIRO", valor: 50, recebidoAgora: true }, { forma: "PIX", valor: 100 }], { podeReceber: true }));
    expect(await servicos.cancelarVenda(id, { motivo: "DESISTENCIA", formaReembolso: "DINHEIRO" }, deps())).toMatchObject({ status: "cancelada", reembolsoCentavos: 5000 });
    expect((await contasDa(id)).map((c) => [c.parcela?.pagamento.forma, c.status])).toEqual([
      ["DINHEIRO", "QUITADA"],
      ["PIX", "CANCELADA"],
    ]);
    expect(await saldoAtual()).toBe(0);
  });

  it("uma venda registrada antes da SPEC-029, com a entrada direta no caixa, continua sem conta e é reembolsada como antes", async () => {
    const item = await base.item.create({
      data: { negocioId: negocioA, tipo: "SERVICO", nome: "Antigo", nomeChave: "antigo", categoria: "BELEZA", unidadeMedida: "un", custoBase: 1, precoAtual: 60 },
    });
    await base.negocio.update({ where: { id: negocioA }, data: { proximoNumeroVenda: 2 } });
    const venda = await base.venda.create({ data: { negocioId: negocioA, data: new Date(), valorTotal: 60, numero: 1, registradaPorId: usuario } });
    await base.itemVenda.create({ data: { negocioId: negocioA, vendaId: venda.id, itemId: item.id, quantidade: 1, precoUnitario: 60, custoUnitario: 1 } });
    await base.pagamento.create({ data: { negocioId: negocioA, vendaId: venda.id, forma: "PIX", valor: 60, parcelas: 1 } });
    await base.lancamentoFinanceiro.create({
      data: { negocioId: negocioA, vendaId: venda.id, origem: "VENDA", tipo: "ENTRADA", categoria: "VENDAS", valor: 60, descricao: "Venda nº 1 — PIX", data: new Date(), usuarioId: usuario },
    });
    expect((await deps().vendas.detalhar(venda.id)).pagamentos).toEqual([{ forma: "PIX", valor: 60, parcelas: [] }]);
    expect(await servicos.cancelarVenda(venda.id, { motivo: "DESISTENCIA", formaReembolso: "PIX" }, deps())).toMatchObject({ status: "cancelada", reembolsoCentavos: 6000 });
    expect(await base.contaPagarReceber.count()).toBe(0);
    expect(await saldoAtual()).toBe(0);
  });
});

describe("T05 — o valor não recebido antes do cancelamento e da troca (5.8, CA-12)", () => {
  it("CA-12: a prévia mostra os R$ 100,00 do Pix ainda não recebidos; o reembolso e o crédito de troca saem só dos R$ 50,00 recebidos", async () => {
    const pagamentos: Pag[] = [{ forma: "DINHEIRO", valor: 50, recebidoAgora: true }, { forma: "PIX", valor: 100 }];
    const id = vendaId(await vender(150, pagamentos, { podeReceber: true }));
    expect(await deps().vendas.previaDoCancelamento(id)).toMatchObject({
      naoRecebidoCentavos: 10000,
      recebidoCentavos: 5000,
      contasAbertas: { quantidade: 1, restanteCentavos: 10000 },
    });
    // A troca da mesma venda: o crédito é de R$ 50,00, e só a diferença é paga.
    const item = await base.item.create({
      data: { negocioId: negocioA, tipo: "SERVICO", nome: "Outro", nomeChave: "outro", categoria: "BELEZA", unidadeMedida: "un", custoBase: 1, precoAtual: 150 },
    });
    const carrinho = JSON.stringify({ id: randomUUID(), linhas: [{ itemId: item.id, quantidade: 1 }], pagamentos: [{ forma: "PIX", valor: 100 }] });
    expect(await servicos.trocarVenda(id, { motivo: "TROCA", carrinho }, deps())).toMatchObject({ status: "cancelada", creditoCentavos: 5000, reembolsoCentavos: 0 });
    expect((await contasDa(id)).map((c) => [c.parcela?.pagamento.forma, c.status])).toEqual([
      ["DINHEIRO", "QUITADA"],
      ["PIX", "CANCELADA"],
    ]);
  });

  it("entram o restante do Pix recebido em parte e a Transferência; os cartões, que a maquininha estorna, ficam de fora", async () => {
    const id = vendaId(
      await vender(250, [
        { forma: "PIX", valor: 100 },
        { forma: "TRANSFERENCIA", valor: 40 },
        { forma: "DEBITO", valor: 50 },
        { forma: "CREDITO", valor: 60, parcelas: 2 },
      ]),
    );
    const pix = (await contasDa(id)).find((c) => c.parcela?.pagamento.forma === "PIX")!;
    await fin().pagar({ contaId: pix.id, valorCentavos: 3000, data: new Date(), usuarioId: usuario, forma: "PIX" });
    expect(await deps().vendas.previaDoCancelamento(id)).toMatchObject({
      naoRecebidoCentavos: 7000 + 4000,
      recebidoCentavos: 3000,
      contasAbertas: { quantidade: 5, restanteCentavos: 7000 + 4000 + 5000 + 6000 },
    });
  });

  it("sem valor não recebido nas três formas, o valor do aviso é zero", async () => {
    const soCartao = vendaId(await vender(80, [{ forma: "CREDITO", valor: 80, parcelas: 2 }]));
    expect((await deps().vendas.previaDoCancelamento(soCartao)).naoRecebidoCentavos).toBe(0);
    const recebida = vendaId(await vender(30, [{ forma: "DINHEIRO", valor: 30, recebidoAgora: true }], { podeReceber: true }));
    expect((await deps().vendas.previaDoCancelamento(recebida)).naoRecebidoCentavos).toBe(0);
  });
});

describe("isolamento (INV-009)", () => {
  it("as contas da venda são do negócio da venda", async () => {
    const id = vendaId(await vender(100, [{ forma: "PIX", valor: 100 }]));
    expect((await contasDa(id)).map((c) => c.negocioId)).toEqual([negocioA]);
    expect(await cliente(negocioB).contaPagarReceber.count()).toBe(0);
    expect(await cliente(negocioA).contaPagarReceber.count()).toBe(1);
  });
});

describe("T09 — situação no detalhe da venda e forma no recebimento (etapa 3b, 5.4, 5.7)", () => {
  it("o detalhe traz a conta de cada parcela, com o desconto e o último recebimento válido (sem o estornado)", async () => {
    await taxaDe(2);
    const id = vendaId(
      await vender(300, [
        { forma: "PIX", valor: 100 },
        { forma: "DEBITO", valor: 100 },
        { forma: "CREDITO", valor: 100, parcelas: 2 },
      ]),
    );
    const contas = await contasDa(id);
    const pix = contas.find((c) => c.parcela?.pagamento.forma === "PIX")!;
    const debito = contas.find((c) => c.parcela?.pagamento.forma === "DEBITO")!;
    // O PIX recebido em parte e o débito recebido na conferência de amanhã, com a taxa.
    const parte = await fin().pagar({ contaId: pix.id, valorCentavos: 4000, data: new Date(), usuarioId: usuario, forma: "PIX" });
    expect(parte.status).toBe("PARCIAL");
    await fin().conferir(somarDias(HOJE, 1));
    const d = await deps().vendas.detalhar(id);
    const porForma = Object.fromEntries(d.pagamentos.map((p) => [p.forma, p.parcelas]));
    expect(porForma.PIX).toEqual([expect.objectContaining({ contaId: pix.id, status: "PARCIAL", valorPago: 40, valorDesconto: 0, ultimoRecebimento: expect.any(Date) })]);
    expect(porForma.DEBITO).toEqual([expect.objectContaining({ contaId: debito.id, status: "QUITADA", valorPago: 98, valorDesconto: 2 })]);
    expect(diaLocal(porForma.DEBITO[0].ultimoRecebimento!)).toBe(somarDias(HOJE, 1));
    expect(porForma.CREDITO.map((p) => [p.numero, p.status, p.ultimoRecebimento])).toEqual([
      [1, "ABERTA", null],
      [2, "ABERTA", null],
    ]);
    // Estornado o recebimento do PIX, a conta volta a ficar aberta, sem recebimento válido.
    await fin().estornar(parte.lancamentoId, usuario, new Date());
    const [pixDepois] = (await deps().vendas.detalhar(id)).pagamentos.find((p) => p.forma === "PIX")!.parcelas;
    expect([pixDepois.status, pixDepois.valorPago, pixDepois.ultimoRecebimento]).toEqual(["ABERTA", 0, null]);
  });

  it("a conta da venda traz a forma da venda, que vem preenchida no recebimento; a conta manual, não", async () => {
    const id = vendaId(await vender(100, [{ forma: "TRANSFERENCIA", valor: 60 }, { forma: "CREDITO", valor: 40, parcelas: 1 }]));
    const contas = await contasDa(id);
    const formas = await Promise.all(contas.map(async (c) => (await fin().detalharConta(c.id, HOJE)).venda?.forma));
    expect(formas.sort()).toEqual(["CREDITO", "TRANSFERENCIA"]);
    const { id: manual } = await fin().criarConta({ tipo: "RECEBER", descricao: "Aluguel da sala", categoria: "OUTROS", valorCentavos: 1000, vencimento: HOJE }, usuario);
    expect((await fin().detalharConta(manual, HOJE)).venda).toBeNull();
  });
});
