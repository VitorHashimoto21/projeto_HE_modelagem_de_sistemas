import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { comNegocio } from "@/lib/db/cliente-do-negocio";
import { CompraJaCancelada, CompraNaoEncontrada, criarConsultasDeCompras, SaldoInsuficienteParaCancelar } from "@/lib/db/compras";
import { criarPrismaClient } from "@/lib/db/criar-cliente";
import { NegocioSuspenso, SomenteLeituraNoSuporte } from "@/lib/db/erros";
import { criarConsultasDoEstoque, movimentar } from "@/lib/db/estoque";
import { criarConsultasFinanceiras } from "@/lib/db/financeiro";
import { MENSAGENS_COMPRA, validarCompra, type DadosDaCompra } from "@/lib/dominio/compras";
import { hoje as hojeLocal } from "@/lib/dominio/datas";
import { SEM_FILTROS_DE_COMPRA } from "@/lib/dominio/lista-de-compras";
import { somarDias } from "@/lib/dominio/estoque";
import * as fluxo from "@/lib/compras/servicos";
import * as financeiro from "@/lib/financeiro/servicos";
import { urlDoBancoDeTeste } from "../apoio/banco-de-teste";

// SPEC-027 (etapa 3b) — T07 (CA-12, INV-008): o cancelamento da compra inteira, numa transação: o estoque
// sai num estorno fora do consumo, as contas são canceladas, os pagamentos são estornados no caixa e o
// custo volta ao anterior quando ainda é o que a compra gravou. INV-009 no cancelamento: o suporte e o
// negócio suspenso não cancelam. CA-14: a cancelada libera o nº do documento.

const base: PrismaClient = criarPrismaClient(urlDoBancoDeTeste());
const HOJE = hojeLocal();

let usuario: string;
let negocioA: string;
let negocioB: string;
let fornecedor: string;
let embalagemP: string;
let embalagemG: string;

const cliente = (negocioId = negocioA, suporte = false) => comNegocio(base, { negocioId, usuarioId: usuario, modoSuporte: suporte });
const compras = (negocioId = negocioA, suporte = false) => criarConsultasDeCompras(cliente(negocioId, suporte), negocioId);
const fin = () => criarConsultasFinanceiras(cliente(), negocioA);
const depsFin = (): financeiro.DependenciasDoFinanceiro => ({ financeiro: fin(), usuarioId: usuario, hoje: HOJE, agora: new Date() });
const caixa = () => fin().saldoAtual(HOJE);

async function produto(nome: string, custo: number, saldo: number) {
  const i = await base.item.create({
    data: { negocioId: negocioA, tipo: "PRODUTO_FISICO", nome, nomeChave: nome.toLowerCase(), categoria: "PRODUTOS", unidadeMedida: "un", custoBase: custo, quantidadeEstoque: saldo },
  });
  await base.historicoCusto.create({ data: { negocioId: negocioA, itemId: i.id, custo, vigenteDesde: new Date(Date.now() - 86_400_000) } });
  return i.id;
}

/** O exemplo da seção 1 (100 P a R$ 1,20 e 50 G a R$ 2,00, nota 1234), com entrada de R$ 20,00 e 2 parcelas. */
function exemplo(extra: Record<string, unknown> = {}): DadosDaCompra {
  const v = validarCompra(
    {
      id: randomUUID(),
      fornecedorId: fornecedor,
      numeroDocumento: "1234",
      dia: HOJE,
      linhas: [
        { itemId: embalagemP, quantidade: 100, custoUnitario: 1.2 },
        { itemId: embalagemG, quantidade: 50, custoUnitario: 2 },
      ],
      condicao: "A_PRAZO",
      entrada: 20,
      parcelas: [{ vencimento: somarDias(HOJE, 30) }, { vencimento: somarDias(HOJE, 60) }],
      ...extra,
    },
    HOJE,
  );
  if (!v.ok) throw new Error(JSON.stringify(v.erros));
  return v.dados;
}

const item = (id: string) => base.item.findUniqueOrThrow({ where: { id }, select: { quantidadeEstoque: true, custoBase: true } }).then((i) => [Number(i.quantidadeEstoque), Number(i.custoBase)]);
const contasDa = (compraId: string) =>
  base.contaPagarReceber.findMany({ where: { compraId }, orderBy: { descricao: "asc" }, select: { id: true, descricao: true, status: true, valorPago: true, valorDesconto: true, valorAcrescimo: true } });
const custosDaCompra = (compraId: string, itemId: string) => base.historicoCusto.findMany({ where: { compraId, itemId }, orderBy: { vigenteDesde: "asc" }, select: { custo: true } });

beforeEach(async () => {
  const tabelas = await base.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await base.$executeRawUnsafe(`TRUNCATE ${tabelas.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  usuario = (await base.usuario.create({ data: { id: randomUUID(), nome: "Gisele", email: "gisele@exemplo.com", consentimentoLgpdEm: new Date(), versaoTermosAceita: "2026-11-01" } })).id;
  negocioA = (await base.negocio.create({ data: { nome: "Loja A" } })).id;
  negocioB = (await base.negocio.create({ data: { nome: "Loja B" } })).id;
  await base.membroNegocio.create({ data: { negocioId: negocioA, usuarioId: usuario, papel: "DONO" } });
  fornecedor = (await base.fornecedor.create({ data: { negocioId: negocioA, tipo: "PESSOA_JURIDICA", nome: "Embalagens Exemplo Ltda" } })).id;
  embalagemP = await produto("Embalagem P", 1, 20);
  embalagemG = await produto("Embalagem G", 2, 0);
});

afterAll(async () => {
  await base.$disconnect();
});

describe("T07 — cancelamento da compra (CA-12, INV-008)", () => {
  it("CA-12: estoque de volta ao saldo de antes, contas canceladas, custo de volta, compra cancelada e fora do total; caixa igual", async () => {
    const caixaAntes = await caixa();
    const r = await compras().registrar(exemplo(), usuario);
    expect(await item(embalagemP)).toEqual([120, 1.17]);
    const agora = new Date();

    expect(await compras().cancelar(r.id, "Registrada em dobro", usuario, agora)).toEqual({ numero: 1, custosQueNaoVoltaram: [] });

    expect(await item(embalagemP)).toEqual([20, 1]);
    expect(await item(embalagemG)).toEqual([0, 2]);
    expect((await contasDa(r.id)).map((k) => k.status)).toEqual(["CANCELADA", "CANCELADA", "CANCELADA"]);
    expect(await caixa()).toBe(caixaAntes);
    const c = await base.compra.findUniqueOrThrow({ where: { id: r.id } });
    expect(c).toMatchObject({ situacao: "CANCELADA", documentoChave: null, numeroDocumento: "1234", canceladaPorId: usuario, canceladaEm: agora, motivoCancelamento: "Registrada em dobro" });
    // A saída é um estorno ligado à compra, com a quantidade da compra.
    const saidas = await base.movimentacaoEstoque.findMany({ where: { compraId: r.id, tipo: "SAIDA_ESTORNO" }, orderBy: { quantidade: "asc" } });
    expect(saidas.map((m) => [Number(m.quantidade), Number(m.saldoAnterior), Number(m.saldoPosterior), m.observacao])).toEqual([
      [50, 50, 0, "Cancelamento da compra nº 1"],
      [100, 120, 20, "Cancelamento da compra nº 1"],
    ]);
    // O custo da Embalagem P volta, com um registro no histórico ligado à compra (INV-006); o da G não tinha mudado.
    expect((await custosDaCompra(r.id, embalagemP)).map((h) => Number(h.custo))).toEqual([1.17, 1]);
    expect(await custosDaCompra(r.id, embalagemG)).toEqual([]);
    // Fora do total da lista.
    expect(await compras().listar({ filtros: SEM_FILTROS_DE_COMPRA })).toMatchObject({ quantidade: 0, totalCentavos: 0, canceladas: 1 });
    expect((await compras().detalhar(r.id, HOJE)).custosQueNaoVoltaram).toEqual([]);
  });

  it("os pagamentos das contas são estornados no caixa, na data de cada pagamento, ligados à compra", async () => {
    const caixaAntes = await caixa();
    const r = await compras().registrar(exemplo(), usuario);
    const [entrada, parcela1] = await contasDa(r.id);
    const ontem = somarDias(HOJE, -1);
    expect(await financeiro.registrarPagamento(entrada.id, { valor: "20", data: ontem, forma: "PIX" }, depsFin())).toMatchObject({ status: "salvo" });
    expect(await financeiro.registrarPagamento(parcela1.id, { valor: "40", data: HOJE, forma: "BOLETO", desconto: "2", motivoDesconto: "DESCONTO_COMBINADO" }, depsFin())).toMatchObject({ status: "salvo" });
    expect(await caixa()).toBe(caixaAntes - 6000);

    await compras().cancelar(r.id, "Nota errada", usuario);

    expect(await caixa()).toBe(caixaAntes);
    const estornos = await base.lancamentoFinanceiro.findMany({ where: { compraId: r.id }, orderBy: { valor: "asc" }, include: { estornoDe: true } });
    expect(estornos.map((l) => [l.origem, l.tipo, Number(l.valor), l.estornoDe!.data.getTime() === l.data.getTime(), l.contaId === l.estornoDe!.contaId])).toEqual([
      ["ESTORNO", "ENTRADA", 20, true, true],
      ["ESTORNO", "ENTRADA", 40, true, true],
    ]);
    // As contas ficam canceladas, sem o pago, o desconto e o acréscimo dos pagamentos estornados.
    expect((await contasDa(r.id)).map((k) => [k.status, Number(k.valorPago), Number(k.valorDesconto)])).toEqual([
      ["CANCELADA", 0, 0],
      ["CANCELADA", 0, 0],
      ["CANCELADA", 0, 0],
    ]);
    const d = await compras().detalhar(r.id, HOJE);
    expect(d.contas.flatMap((k) => k.pagamentos.map((g) => g.estornado))).toEqual([true, true]);
    // Só os dois estornos do cancelamento existem.
    expect(await base.lancamentoFinanceiro.count({ where: { origem: "ESTORNO" } })).toBe(2);
  });

  it("um pagamento já estornado pelo Financeiro não é estornado de novo", async () => {
    const caixaAntes = await caixa();
    const r = await compras().registrar(exemplo(), usuario);
    const [entrada] = await contasDa(r.id);
    await financeiro.registrarPagamento(entrada.id, { valor: "20", data: HOJE, forma: "PIX" }, depsFin());
    const pagamento = await base.lancamentoFinanceiro.findFirstOrThrow({ where: { contaId: entrada.id, origem: "CONTA" } });
    await fin().estornar(pagamento.id, usuario, new Date());
    await compras().cancelar(r.id, "Nota errada", usuario);
    expect(await base.lancamentoFinanceiro.count({ where: { estornoDeId: pagamento.id } })).toBe(1);
    expect(await base.lancamentoFinanceiro.count({ where: { compraId: r.id } })).toBe(0);
    expect(await caixa()).toBe(caixaAntes);
  });

  it("o custo que mudou depois da compra fica como está, e o detalhe avisa", async () => {
    const r = await compras().registrar(exemplo(), usuario);
    // Alguém edita o custo da Embalagem P no Catálogo depois da compra.
    await base.item.update({ where: { id: embalagemP }, data: { custoBase: 1.5 } });
    const p = await compras().previaDoCancelamento(r.id);
    expect(p.custos).toEqual([{ itemId: embalagemP, nome: "Embalagem P", atualCentavos: 150, anteriorCentavos: 100, volta: false }]);

    expect(await compras().cancelar(r.id, "Nota errada", usuario)).toEqual({ numero: 1, custosQueNaoVoltaram: [{ itemId: embalagemP, nome: "Embalagem P" }] });
    expect(await item(embalagemP)).toEqual([20, 1.5]);
    expect(await custosDaCompra(r.id, embalagemP)).toHaveLength(1);
    expect((await compras().detalhar(r.id, HOJE)).custosQueNaoVoltaram).toEqual([{ itemId: embalagemP, nome: "Embalagem P" }]);
  });

  it("CA-12: sem saldo para a saída, o cancelamento é recusado com o nome do produto, e nada muda", async () => {
    const r = await compras().registrar(exemplo(), usuario);
    // 110 Embalagens P saem depois da compra: o saldo (10) não cobre as 100 da compra.
    await movimentar(cliente(), negocioA, { itemId: embalagemP, tipo: "SAIDA_MANUAL", motivo: "PERDA", quantidade: 110, usuarioId: usuario, data: new Date() });
    expect((await compras().previaDoCancelamento(r.id)).saidas.map((s) => [s.nome, s.cobre])).toEqual([
      ["Embalagem G", true],
      ["Embalagem P", false],
    ]);

    await expect(compras().cancelar(r.id, "Nota errada", usuario)).rejects.toEqual(new SaldoInsuficienteParaCancelar("Embalagem P"));

    expect(await item(embalagemP)).toEqual([10, 1.17]);
    expect(await item(embalagemG)).toEqual([50, 2]);
    expect(await base.compra.findUniqueOrThrow({ where: { id: r.id }, select: { situacao: true, documentoChave: true } })).toEqual({ situacao: "REGISTRADA", documentoChave: "1234" });
    expect((await contasDa(r.id)).map((k) => k.status)).toEqual(["ABERTA", "ABERTA", "ABERTA"]);
    expect(await base.movimentacaoEstoque.count({ where: { tipo: "SAIDA_ESTORNO" } })).toBe(0);
  });

  it("já cancelada, ou dois cancelamentos ao mesmo tempo: só um acontece", async () => {
    const r = await compras().registrar(exemplo(), usuario);
    const resultados = await Promise.allSettled([compras().cancelar(r.id, "A", usuario), compras().cancelar(r.id, "B", usuario)]);
    expect(resultados.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect((resultados.find((x) => x.status === "rejected") as PromiseRejectedResult).reason).toBeInstanceOf(CompraJaCancelada);
    expect(await item(embalagemP)).toEqual([20, 1]);
    expect(await base.movimentacaoEstoque.count({ where: { tipo: "SAIDA_ESTORNO" } })).toBe(2);
    await expect(compras().cancelar(r.id, "C", usuario)).rejects.toBeInstanceOf(CompraJaCancelada);
  });

  it("CA-14: depois do cancelamento, a fornecedora pode registrar o mesmo nº de novo", async () => {
    const r = await compras().registrar(exemplo(), usuario);
    await compras().cancelar(r.id, "Quantidade errada", usuario);
    expect(await compras().registrar(exemplo(), usuario)).toMatchObject({ numero: 2 });
  });

  it("produto arquivado depois da compra: a saída acontece mesmo assim", async () => {
    const r = await compras().registrar(exemplo(), usuario);
    await base.item.update({ where: { id: embalagemG }, data: { arquivadoEm: new Date() } });
    await compras().cancelar(r.id, "Nota errada", usuario);
    expect(await item(embalagemG)).toEqual([0, 2]);
  });

  it("a saída do cancelamento fica fora do consumo do mínimo sugerido (RF20) e entra no inventário", async () => {
    const estoque = criarConsultasDoEstoque(cliente(), negocioA);
    const r = await compras().registrar(exemplo(), usuario);
    await compras().cancelar(r.id, "Nota errada", usuario);
    // Só a entrada da compra e o estorno: sem consumo, o ciclo não fecha e não há sugestão.
    expect((await estoque.situacaoDoProduto(embalagemP, HOJE))!.sugestao).toBeNull();
    // O inventário de ontem não vê a entrada nem a saída de hoje: o saldo era 20.
    const ontem = (await estoque.inventario(somarDias(HOJE, -1))).find((i) => i.itemId === embalagemP)!;
    expect(ontem.quantidade).toBe(20);
    // Uma saída manual, sim, é consumo.
    await movimentar(cliente(), negocioA, { itemId: embalagemP, tipo: "SAIDA_MANUAL", motivo: "PERDA", quantidade: 2, usuarioId: usuario, data: new Date() });
    expect((await estoque.situacaoDoProduto(embalagemP, HOJE))!.sugestao).not.toBeNull();
  });

  it("compra de outro negócio, inexistente ou id inválido: não encontrada (INV-010)", async () => {
    const r = await compras().registrar(exemplo(), usuario);
    for (const [negocioId, id] of [[negocioB, r.id], [negocioA, randomUUID()], [negocioA, "nao-e-uuid"]]) {
      await expect(compras(negocioId).cancelar(id, "x", usuario)).rejects.toBeInstanceOf(CompraNaoEncontrada);
      await expect(compras(negocioId).previaDoCancelamento(id)).rejects.toBeInstanceOf(CompraNaoEncontrada);
    }
  });

  it("a prévia: o estoque que sai, as contas, os pagamentos a estornar e o custo que volta", async () => {
    const r = await compras().registrar(exemplo(), usuario);
    const [entrada] = await contasDa(r.id);
    await financeiro.registrarPagamento(entrada.id, { valor: "20", data: HOJE, forma: "PIX" }, depsFin());
    expect(await compras().previaDoCancelamento(r.id)).toEqual({
      id: r.id,
      numero: 1,
      situacao: "REGISTRADA",
      saidas: [
        { itemId: embalagemG, nome: "Embalagem G", unidadeMedida: "un", quantidade: 50, saldoAtual: 50, cobre: true },
        { itemId: embalagemP, nome: "Embalagem P", unidadeMedida: "un", quantidade: 100, saldoAtual: 120, cobre: true },
      ],
      contas: 3,
      pagamentos: { quantidade: 1, totalCentavos: 2000 },
      custos: [{ itemId: embalagemP, nome: "Embalagem P", atualCentavos: 117, anteriorCentavos: 100, volta: true }],
    });
  });
});

describe("T10 (parte) — o suporte e o negócio suspenso não cancelam (CA-15, INV-009)", () => {
  it("o suporte nunca cancela: nada muda", async () => {
    const r = await compras().registrar(exemplo(), usuario);
    await expect(compras(negocioA, true).cancelar(r.id, "x", usuario)).rejects.toBeInstanceOf(SomenteLeituraNoSuporte);
    expect(await item(embalagemP)).toEqual([120, 1.17]);
    expect((await base.compra.findUniqueOrThrow({ where: { id: r.id } })).situacao).toBe("REGISTRADA");
  });

  it("negócio suspenso: o cancelamento é recusado, e nada muda", async () => {
    const r = await compras().registrar(exemplo(), usuario);
    await base.negocio.update({ where: { id: negocioA }, data: { suspensoEm: new Date(), suspensoPorId: usuario, motivoSuspensao: "ORDEM_JUDICIAL", descricaoSuspensao: "Teste" } });
    await expect(compras().cancelar(r.id, "x", usuario)).rejects.toBeInstanceOf(NegocioSuspenso);
    expect(await item(embalagemP)).toEqual([120, 1.17]);
    expect((await base.compra.findUniqueOrThrow({ where: { id: r.id } })).situacao).toBe("REGISTRADA");
  });
});

describe("fluxo da tela: cancelar (5.7, 5.11)", () => {
  const deps = () => ({ compras: compras(), usuarioId: usuario, agora: new Date() });

  it("o motivo é obrigatório, até 200 caracteres; as recusas com as mensagens da 5.11", async () => {
    const r = await compras().registrar(exemplo(), usuario);
    expect(await fluxo.cancelarCompra(r.id, { motivo: "  " }, deps())).toEqual({ status: "erro", erros: { motivo: MENSAGENS_COMPRA.semMotivo } });
    expect(await fluxo.cancelarCompra(r.id, { motivo: "x".repeat(201) }, deps())).toEqual({ status: "erro", erros: { motivo: MENSAGENS_COMPRA.motivoLongo } });
    expect(await fluxo.cancelarCompra(randomUUID(), { motivo: "x" }, deps())).toEqual({ status: "erro", mensagem: fluxo.MENSAGENS_FLUXO_COMPRA.compraNaoEncontrada });

    await movimentar(cliente(), negocioA, { itemId: embalagemG, tipo: "SAIDA_MANUAL", motivo: "PERDA", quantidade: 1, usuarioId: usuario, data: new Date() });
    expect(await fluxo.cancelarCompra(r.id, { motivo: "Nota errada" }, deps())).toEqual({ status: "erro", mensagem: "Não dá para cancelar: o saldo de Embalagem G é menor que a quantidade da compra." });

    await movimentar(cliente(), negocioA, { itemId: embalagemG, tipo: "ENTRADA", quantidade: 1, usuarioId: usuario, data: new Date() });
    expect(await fluxo.cancelarCompra(r.id, { motivo: " Nota errada " }, deps())).toEqual({ status: "cancelada", numero: 1 });
    expect((await base.compra.findUniqueOrThrow({ where: { id: r.id } })).motivoCancelamento).toBe("Nota errada");
    expect(await fluxo.cancelarCompra(r.id, { motivo: "De novo" }, deps())).toEqual({ status: "erro", mensagem: MENSAGENS_COMPRA.jaCancelada });
  });
});
