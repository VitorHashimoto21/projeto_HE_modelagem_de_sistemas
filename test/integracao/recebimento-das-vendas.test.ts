import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { comNegocio } from "@/lib/db/cliente-do-negocio";
import { criarPrismaClient } from "@/lib/db/criar-cliente";
import { criarConsultasFinanceiras } from "@/lib/db/financeiro";
import { criarConsultasDeVendas } from "@/lib/db/vendas";
import { hoje as hojeLocal, intervaloDoDia } from "@/lib/dominio/datas";
import { somarDias } from "@/lib/dominio/estoque";
import { competenciaDoDia } from "@/lib/dominio/financeiro";
import { vencimentoDaParcela } from "@/lib/dominio/venda";
import * as servicos from "@/lib/vendas/servicos";
import { MENSAGENS_VENDA } from "@/lib/vendas/validacao";
import { urlDoBancoDeTeste } from "../apoio/banco-de-teste";

// SPEC-029 — etapa 1 (seção 12): contas a receber de toda forma, "Recebido agora" com a permissão,
// recebimento automático só dos cartões e a taxa sugerida só neles (T02, T03, T07, parte).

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

describe("isolamento (INV-009)", () => {
  it("as contas da venda são do negócio da venda", async () => {
    const id = vendaId(await vender(100, [{ forma: "PIX", valor: 100 }]));
    expect((await contasDa(id)).map((c) => c.negocioId)).toEqual([negocioA]);
    expect(await cliente(negocioB).contaPagarReceber.count()).toBe(0);
    expect(await cliente(negocioA).contaPagarReceber.count()).toBe(1);
  });
});
