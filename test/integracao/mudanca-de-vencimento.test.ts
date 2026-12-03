import { randomUUID } from "node:crypto";
import { strFromU8, unzipSync } from "fflate";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { comNegocio } from "@/lib/db/cliente-do-negocio";
import { criarPrismaClient } from "@/lib/db/criar-cliente";
import { ContaNaoEncontrada, criarConsultasFinanceiras } from "@/lib/db/financeiro";
import { criarConsultasDaLgpd } from "@/lib/db/lgpd";
import { criarConsultasDeVendas } from "@/lib/db/vendas";
import { hoje as hojeLocal } from "@/lib/dominio/datas";
import { somarDias } from "@/lib/dominio/estoque";
import { vencimentoDaParcela } from "@/lib/dominio/venda";
import * as financeiro from "@/lib/financeiro/servicos";
import { MENSAGENS_FINANCEIRO } from "@/lib/financeiro/validacao";
import { exportar } from "@/lib/lgpd/servicos";
import * as vendas from "@/lib/vendas/servicos";
import { urlDoBancoDeTeste } from "../apoio/banco-de-teste";

// SPEC-029 — etapa 3a (seção 12, T04 e T07, parte): "Mudar vencimento" da conta de venda, com o registro
// de cada mudança (CA-08, INV-005, INV-008, INV-009).

const base: PrismaClient = criarPrismaClient(urlDoBancoDeTeste());
const HOJE = hojeLocal();
const M = financeiro.MENSAGENS_FLUXO_FINANCEIRO;

let usuario: string;
let negocioA: string;
let negocioB: string;

const cliente = (negocioId = negocioA) => comNegocio(base, { negocioId, usuarioId: usuario });
const fin = (negocioId = negocioA) => criarConsultasFinanceiras(cliente(negocioId), negocioId);
const depsFin = (negocioId = negocioA): financeiro.DependenciasDoFinanceiro => ({ financeiro: fin(negocioId), usuarioId: usuario, hoje: HOJE, agora: new Date() });
const mudar = (contaId: string, vencimento: string, negocioId = negocioA) => financeiro.mudarVencimento(contaId, { vencimento }, depsFin(negocioId));
const diaLocal = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);

type Pag = { forma: string; valor: number; parcelas?: number; recebimentoEm?: string };
async function vender(valor: number, pagamentos: Pag[], dia?: string) {
  const item = await base.item.create({
    data: { negocioId: negocioA, tipo: "SERVICO", nome: `Serviço ${randomUUID()}`, nomeChave: randomUUID(), categoria: "BELEZA", unidadeMedida: "un", custoBase: 1, precoAtual: valor },
  });
  const r = await vendas.registrarVenda(
    { carrinho: JSON.stringify({ id: randomUUID(), linhas: [{ itemId: item.id, quantidade: 1 }], pagamentos, ...(dia ? { dia } : {}) }) },
    { vendas: criarConsultasDeVendas(cliente(), negocioA), usuarioId: usuario, hoje: HOJE, agora: new Date() },
  );
  if (r.status !== "registrada") throw new Error(`esperava registrada: ${JSON.stringify(r)}`);
  return base.contaPagarReceber.findMany({ where: { parcela: { pagamento: { vendaId: r.vendaId } } }, include: { parcela: true }, orderBy: { vencimento: "asc" } });
}
const conta = (id: string) => base.contaPagarReceber.findUniqueOrThrow({ where: { id }, include: { parcela: true } });
const mudancas = () => base.mudancaVencimento.findMany({ orderBy: { criadaEm: "asc" } });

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

describe("T04 — mudar o vencimento da conta de venda (CA-08, INV-005)", () => {
  it("a conta e a parcela passam a vencer na nova data, e a mudança fica registrada e aparece no detalhe", async () => {
    const combinado = somarDias(HOJE, 9);
    const [pix] = await vender(100, [{ forma: "PIX", valor: 100, recebimentoEm: combinado }]);
    const novo = somarDias(HOJE, 14);
    expect(await mudar(pix.id, novo)).toEqual({ status: "salvo", mensagem: M.vencimentoMudado(novo), id: pix.id });
    const c = await conta(pix.id);
    expect([diaLocal(c.vencimento), diaLocal(c.parcela!.vencimento)]).toEqual([novo, novo]);
    const [m] = await mudancas();
    expect([m.negocioId, m.contaId, diaLocal(m.vencimentoAnterior), diaLocal(m.vencimentoNovo), m.usuarioId]).toEqual([negocioA, pix.id, combinado, novo, usuario]);
    const detalhe = await fin().detalharConta(pix.id, HOJE);
    expect(detalhe.vencimento).toBe(novo);
    expect(detalhe.mudancasDeVencimento).toEqual([{ anterior: combinado, novo, em: m.criadaEm, por: "Gisele" }]);
    expect(detalhe.venda).toMatchObject({ dia: HOJE, cartao: false });
  });

  it("mudanças repetidas ficam todas no histórico, na ordem; a conta parcial também muda", async () => {
    const [pix] = await vender(100, [{ forma: "PIX", valor: 100 }]);
    await fin().pagar({ contaId: pix.id, valorCentavos: 4000, data: new Date(), usuarioId: usuario, forma: "PIX" });
    expect((await conta(pix.id)).status).toBe("PARCIAL");
    for (const n of [10, 3, 20]) expect(await mudar(pix.id, somarDias(HOJE, n))).toMatchObject({ status: "salvo" });
    expect((await fin().detalharConta(pix.id, HOJE)).mudancasDeVencimento.map((m) => [m.anterior, m.novo])).toEqual([
      [HOJE, somarDias(HOJE, 10)],
      [somarDias(HOJE, 10), somarDias(HOJE, 3)],
      [somarDias(HOJE, 3), somarDias(HOJE, 20)],
    ]);
    expect(diaLocal((await conta(pix.id)).vencimento)).toBe(somarDias(HOJE, 20));
  });

  it("recusa: data antes da venda ou depois de 12 meses, a mesma data, data inválida, conta quitada ou cancelada e conta que não é de venda", async () => {
    const [pix, outro] = await vender(100, [
      { forma: "PIX", valor: 50 },
      { forma: "PIX", valor: 50, recebimentoEm: somarDias(HOJE, 5) },
    ]);
    expect(await mudar(pix.id, somarDias(HOJE, -1))).toEqual({ status: "erro", erros: { vencimento: M.vencimentoForaDoLimite(HOJE) } });
    expect(await mudar(pix.id, somarDias(vencimentoDaParcela(HOJE, 12), 1))).toEqual({ status: "erro", erros: { vencimento: M.vencimentoForaDoLimite(HOJE) } });
    expect(await mudar(pix.id, HOJE)).toEqual({ status: "erro", erros: { vencimento: M.vencimentoIgual } });
    expect(await mudar(pix.id, "amanhã")).toEqual({ status: "erro", erros: { vencimento: MENSAGENS_FINANCEIRO.vencimentoInvalido } });
    expect(await mudar(pix.id, "")).toEqual({ status: "erro", erros: { vencimento: MENSAGENS_FINANCEIRO.vencimentoObrigatorio } });
    // O limite de 12 meses é aceito.
    expect(await mudar(outro.id, vencimentoDaParcela(HOJE, 12))).toMatchObject({ status: "salvo" });

    await fin().pagar({ contaId: pix.id, valorCentavos: 5000, data: new Date(), usuarioId: usuario, forma: "PIX" });
    expect(await mudar(pix.id, somarDias(HOJE, 3))).toEqual({ status: "erro", mensagem: M.vencimentoDeContaEncerrada });
    await base.contaPagarReceber.update({ where: { id: outro.id }, data: { status: "CANCELADA" } });
    expect(await mudar(outro.id, somarDias(HOJE, 3))).toEqual({ status: "erro", mensagem: M.vencimentoDeContaEncerrada });

    const { id: manual } = await fin().criarConta({ tipo: "RECEBER", descricao: "Aluguel da sala", categoria: "OUTROS", valorCentavos: 10000, vencimento: HOJE }, usuario);
    expect(await mudar(manual, somarDias(HOJE, 3))).toEqual({ status: "erro", mensagem: M.naoEhContaDeVenda });
    expect(await mudar(randomUUID(), somarDias(HOJE, 3))).toEqual({ status: "erro", mensagem: M.contaNaoEncontrada });
    // Só a mudança aceita ficou registrada.
    expect((await mudancas()).length).toBe(1);
  });

  it("o registro nunca é alterado nem apagado, e a nova data é diferente da anterior (banco)", async () => {
    const [pix] = await vender(100, [{ forma: "PIX", valor: 100 }]);
    await mudar(pix.id, somarDias(HOJE, 4));
    const [m] = await mudancas();
    await expect(base.$executeRawUnsafe(`UPDATE "MudancaVencimento" SET "vencimentoNovo" = now()`)).rejects.toThrow(/he_somente_insercao/);
    await expect(base.$executeRawUnsafe(`DELETE FROM "MudancaVencimento"`)).rejects.toThrow(/he_somente_insercao/);
    expect(await base.mudancaVencimento.count({ where: { id: m.id } })).toBe(1);
    await expect(
      base.mudancaVencimento.create({ data: { negocioId: negocioA, contaId: pix.id, vencimentoAnterior: m.vencimentoNovo, vencimentoNovo: m.vencimentoNovo, usuarioId: usuario } }),
    ).rejects.toThrow(/MudancaVencimento_data_diferente/);
  });
});

describe("T04 — cartão com o vencimento mudado e a conferência (5.5, item 5)", () => {
  it("o débito adiado só é recebido na nova data; o crédito antecipado para hoje é recebido pela conferência da própria mudança", async () => {
    await base.negocio.update({ where: { id: negocioA }, data: { taxaCartaoMedia: 2 } });
    const [debito] = await vender(100, [{ forma: "DEBITO", valor: 100 }]);
    const novo = somarDias(HOJE, 10);
    await mudar(debito.id, novo);
    expect((await fin().conferir(somarDias(HOJE, 1))).parcelasRecebidas).toBe(0);
    expect((await conta(debito.id)).status).toBe("ABERTA");
    expect((await fin().conferir(novo)).parcelasRecebidas).toBe(1);
    expect(await conta(debito.id)).toMatchObject({ status: "QUITADA" });
    expect(Number((await conta(debito.id)).valorDesconto)).toBe(2);

    const [p1] = await vender(200, [{ forma: "CREDITO", valor: 200, parcelas: 2 }]);
    expect((await fin().conferir(HOJE)).parcelasRecebidas).toBe(0);
    // Correção da homologação da etapa 3a: a conferência roda na própria mudança, e a seguinte não recebe de novo.
    await mudar(p1.id, HOJE);
    expect((await fin().conferir(HOJE)).parcelasRecebidas).toBe(0);
    const recebida = await base.contaPagarReceber.findUniqueOrThrow({ where: { id: p1.id }, include: { lancamentos: true } });
    expect([recebida.status, Number(recebida.valorPago), Number(recebida.valorDesconto), diaLocal(recebida.lancamentos[0].data)]).toEqual(["QUITADA", 98, 2, HOJE]);
  });
});

describe("Correção da faixa do caixa (homologação da etapa 3a): a conferência roda na própria mudança", () => {
  // A faixa do caixa é montada junto com a página, depois da ação. Se a conta só fosse recebida pela
  // conferência da página, a faixa leria o saldo de antes. Por isso, aqui não há conferência depois da ação.
  it("com a nova data hoje, a conta de cartão já está recebida quando a ação termina, e o saldo já inclui o recebimento", async () => {
    await base.negocio.update({ where: { id: negocioA }, data: { taxaCartaoMedia: 2 } });
    const [debito] = await vender(100, [{ forma: "DEBITO", valor: 100 }]);
    const antes = await fin().saldoAtual(HOJE);
    expect((await mudar(debito.id, HOJE)).status).toBe("salvo");
    const recebida = await base.contaPagarReceber.findUniqueOrThrow({ where: { id: debito.id }, include: { lancamentos: true } });
    expect(recebida.status).toBe("QUITADA");
    expect([recebida.status, Number(recebida.valorPago), Number(recebida.valorDesconto), diaLocal(recebida.lancamentos[0].data)]).toEqual(["QUITADA", 98, 2, HOJE]);
    expect(await fin().saldoAtual(HOJE)).toBe(antes + 9800);
  });

  it("com a nova data antes de hoje, a parcela de cartão é recebida na nova data, já na ação", async () => {
    await base.negocio.update({ where: { id: negocioA }, data: { taxaCartaoMedia: 3 } });
    const dia = somarDias(HOJE, -47);
    const [, p2] = await vender(300, [{ forma: "CREDITO", valor: 300, parcelas: 3 }], dia);
    expect(p2.status).toBe("ABERTA");
    const antes = await fin().saldoAtual(HOJE);
    const ontem = somarDias(HOJE, -1);
    expect((await mudar(p2.id, ontem)).status).toBe("salvo");
    const recebida = await base.contaPagarReceber.findUniqueOrThrow({ where: { id: p2.id }, include: { lancamentos: true } });
    expect(recebida.status).toBe("QUITADA");
    expect([recebida.status, Number(recebida.valorPago), Number(recebida.valorDesconto), diaLocal(recebida.lancamentos[0].data)]).toEqual(["QUITADA", 97, 3, ontem]);
    expect(await fin().saldoAtual(HOJE)).toBe(antes + 9700);
  });

  it("com a nova data depois de hoje, nada é recebido; o PIX antecipado para hoje continua a confirmar", async () => {
    await base.negocio.update({ where: { id: negocioA }, data: { taxaCartaoMedia: 2 } });
    const [debito] = await vender(100, [{ forma: "DEBITO", valor: 100 }]);
    const [pix] = await vender(50, [{ forma: "PIX", valor: 50, recebimentoEm: somarDias(HOJE, 5) }]);
    const antes = await fin().saldoAtual(HOJE);
    expect((await mudar(debito.id, somarDias(HOJE, 3))).status).toBe("salvo");
    expect((await mudar(pix.id, HOJE)).status).toBe("salvo");
    expect([(await conta(debito.id)).status, (await conta(pix.id)).status]).toEqual(["ABERTA", "ABERTA"]);
    expect(await fin().saldoAtual(HOJE)).toBe(antes);
  });

  it("uma falha na conferência não desfaz a mudança: a conta fica com a nova data e é recebida na próxima conferência", async () => {
    await base.negocio.update({ where: { id: negocioA }, data: { taxaCartaoMedia: 2 } });
    const [debito] = await vender(100, [{ forma: "DEBITO", valor: 100 }]);
    const comFalha: financeiro.DependenciasDoFinanceiro = {
      ...depsFin(),
      financeiro: {
        ...fin(),
        conferir: async () => {
          throw new Error("falha simulada");
        },
      },
    };
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect((await financeiro.mudarVencimento(debito.id, { vencimento: HOJE }, comFalha)).status).toBe("salvo");
      expect(log).toHaveBeenCalledWith("[financeiro] conferência depois da mudança de vencimento falhou:", "Error");
    } finally {
      log.mockRestore();
    }
    const depois = await conta(debito.id);
    expect([depois.status, diaLocal(depois.vencimento)]).toEqual(["ABERTA", HOJE]);
    expect((await fin().conferir(HOJE)).parcelasRecebidas).toBe(1);
  });
});

describe("T07 — isolamento, negócio suspenso e exportação (INV-008, INV-009)", () => {
  it("outro negócio não encontra a conta, e nada muda", async () => {
    const [pix] = await vender(100, [{ forma: "PIX", valor: 100 }]);
    expect(await mudar(pix.id, somarDias(HOJE, 3), negocioB)).toEqual({ status: "erro", mensagem: M.contaNaoEncontrada });
    await expect(fin(negocioB).detalharConta(pix.id, HOJE)).rejects.toBeInstanceOf(ContaNaoEncontrada);
    expect(diaLocal((await conta(pix.id)).vencimento)).toBe(HOJE);
    expect(await cliente(negocioB).mudancaVencimento.count()).toBe(0);
    // O banco recusa o registro que aponta para a conta de outro negócio.
    await expect(
      base.mudancaVencimento.create({ data: { negocioId: negocioB, contaId: pix.id, vencimentoAnterior: new Date(), vencimentoNovo: new Date(Date.now() + 86_400_000), usuarioId: usuario } }),
    ).rejects.toThrow(/he_mesmo_negocio|negócio/);
  });

  it("no negócio suspenso, o vencimento não muda", async () => {
    const [pix] = await vender(100, [{ forma: "PIX", valor: 100 }]);
    const admin = await base.usuario.create({ data: { id: randomUUID(), nome: "Admin", email: "admin@exemplo.com", administradorEm: new Date() } });
    await base.$executeRaw`UPDATE "Negocio" SET "suspensoEm" = now(), "suspensoPorId" = ${admin.id}::uuid, "motivoSuspensao" = 'USO_INDEVIDO', "descricaoSuspensao" = 'Teste' WHERE id = ${negocioA}::uuid`;
    expect(await mudar(pix.id, somarDias(HOJE, 3))).toMatchObject({ status: "erro" });
    expect(diaLocal((await conta(pix.id)).vencimento)).toBe(HOJE);
    expect(await base.mudancaVencimento.count()).toBe(0);
  });

  it("a exportação dos dados do Dono traz as mudanças de vencimento", async () => {
    const [pix] = await vender(100, [{ forma: "PIX", valor: 100 }]);
    await mudar(pix.id, somarDias(HOJE, 6));
    const zip = unzipSync((await exportar({ lgpd: criarConsultasDaLgpd(base), usuarioId: usuario, agora: new Date(), hoje: HOJE }))!.corpo);
    expect(Object.keys(zip)).toContain("mudancas-vencimento.csv");
    expect(strFromU8(zip["LEIA-ME.txt"])).toContain("mudancas-vencimento.csv");
    const tabelas = JSON.parse(strFromU8(zip["dados.json"])).negociosComoDono[0].tabelas;
    expect(tabelas.mudancasVencimento).toEqual([expect.objectContaining({ contaId: pix.id, usuarioId: usuario })]);
  });
});
