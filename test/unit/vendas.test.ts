import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { somarDias } from "@/lib/dominio/estoque";
import { estaAtrasada } from "@/lib/dominio/financeiro";
import { PREDEFINICOES, pode } from "@/lib/dominio/permissoes";
import {
  avisoDoNaoRecebido,
  AVISO_DO_MES_ENCERRADO,
  dividirEmParcelas,
  ehCartao,
  limiteDoRecebimento,
  mesEncerrado,
  mesPorExtenso,
  naoRecebidoDoCancelamento,
  RECEBIDO_NA_VENDA,
  recebidaNoRegistro,
  recebidoAgoraPorPadrao,
  seloDaSituacao,
  situacaoDoPagamento,
  textoDaSituacao,
  recebimentoValido,
  subtotalEmCentavos,
  totalEmCentavos,
  troco,
  vencimentoDaParcela,
  vencimentosDoPagamento,
} from "@/lib/dominio/venda";
import { menuDoMembro } from "@/lib/equipe/menu";
import { MENSAGENS_VENDA as M, validarCarrinho } from "@/lib/vendas/validacao";

// SPEC-008 — testes unitários (seção 12).

const HOJE = "2026-10-09";
const ID = "11111111-1111-4111-8111-111111111111";
const ITEM = "22222222-2222-4222-8222-222222222222";
const ITEM2 = "33333333-3333-4333-8333-333333333333";

describe("T01 — total, parcelas, vencimentos e troco", () => {
  it("subtotal arredondado ao centavo por linha, com quantidades decimais", () => {
    expect(subtotalEmCentavos(1800, 2)).toBe(3600);
    expect(subtotalEmCentavos(1290, 1.833)).toBe(2365); // 23,6457 → 23,65
    expect(subtotalEmCentavos(1, 0.5)).toBe(1); // meio centavo arredonda para cima
    expect(subtotalEmCentavos(999_999_999, 9_999_999.999)).toBe(9_999_999_989_000_000); // sem perder precisão
    expect(totalEmCentavos([{ precoCentavos: 1800, quantidade: 2 }, { precoCentavos: 1290, quantidade: 1.833 }])).toBe(5965);
  });

  it("RN11: diferença de centavos na 1ª parcela (CA-04)", () => {
    expect(dividirEmParcelas(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(dividirEmParcelas(20000, 3)).toEqual([6668, 6666, 6666]);
    expect(dividirEmParcelas(1800, 1)).toEqual([1800]);
    expect(dividirEmParcelas(100, 12).reduce((a, b) => a + b, 0)).toBe(100);
    expect(() => dividirEmParcelas(100, 13)).toThrow();
    expect(() => dividirEmParcelas(100, 0)).toThrow();
  });

  it("vencimento: mesmo dia, k meses depois, fim de mês ajustado (OPEN-003)", () => {
    expect(vencimentoDaParcela("2026-10-09", 1)).toBe("2026-11-09");
    expect(vencimentoDaParcela("2026-10-09", 3)).toBe("2027-01-09");
    expect(vencimentoDaParcela("2026-01-31", 1)).toBe("2026-02-28");
    expect(vencimentoDaParcela("2028-01-31", 1)).toBe("2028-02-29");
    expect(vencimentoDaParcela("2026-03-31", 1)).toBe("2026-04-30");
    expect(vencimentoDaParcela("2026-12-15", 12)).toBe("2027-12-15");
  });

  it("troco só quando o recebido cobre o valor em dinheiro (OPEN-004)", () => {
    expect(troco(5000, 3600)).toBe(1400);
    expect(troco(3600, 3600)).toBe(0);
    expect(troco(2000, 3600)).toBeNull();
  });
});

describe("T02 — validação do carrinho (CA-05)", () => {
  const valido = { id: ID, linhas: [{ itemId: ITEM, quantidade: "2" }], pagamentos: [{ forma: "PIX", valor: "36,00" }] };

  it("aceita e normaliza; linhas do mesmo item são somadas; data padrão hoje", () => {
    const r = validarCarrinho({ ...valido, linhas: [{ itemId: ITEM, quantidade: "0,5" }, { itemId: ITEM, quantidade: 1.25, precoVisto: 18 }] }, HOJE);
    expect(r).toEqual({
      ok: true,
      dados: { id: ID, dia: HOJE, clienteId: null, linhas: [{ itemId: ITEM, quantidade: 1.75, precoVistoCentavos: 1800 }], pagamentos: [{ forma: "PIX", valorCentavos: 3600, parcelas: 1, recebimentoEm: HOJE, recebidoAgora: false }] },
    });
  });

  it.each<[string, Record<string, unknown>, string, string]>([
    ["sem itens", { ...valido, linhas: [] }, "itens", M.carrinhoVazio],
    ["quantidade zero", { ...valido, linhas: [{ itemId: ITEM, quantidade: "0" }] }, `quantidade_${ITEM}`, M.quantidadeInvalida],
    ["quantidade com 4 casas", { ...valido, linhas: [{ itemId: ITEM, quantidade: "1,0001" }] }, `quantidade_${ITEM}`, M.quantidadeInvalida],
    ["sem pagamento", { ...valido, pagamentos: [] }, "pagamentos", M.semPagamento],
    ["forma inexistente", { ...valido, pagamentos: [{ forma: "BOLETO", valor: 36 }] }, "pagamentos", M.formaInvalida],
    ["crédito de troca (só SPEC-011)", { ...valido, pagamentos: [{ forma: "CREDITO_TROCA", valor: 36 }] }, "pagamentos", M.formaInvalida],
    ["valor zero", { ...valido, pagamentos: [{ forma: "PIX", valor: 0 }] }, "pagamentos", M.valorInvalido],
    ["valor com 3 casas", { ...valido, pagamentos: [{ forma: "PIX", valor: "36,001" }] }, "pagamentos", M.valorInvalido],
    ["parcelas no PIX", { ...valido, pagamentos: [{ forma: "PIX", valor: 36, parcelas: 2 }] }, "pagamentos", M.parcelasInvalidas],
    ["13 parcelas", { ...valido, pagamentos: [{ forma: "CREDITO", valor: 36, parcelas: 13 }] }, "pagamentos", M.parcelasInvalidas],
    ["data futura", { ...valido, dia: "2026-10-10" }, "dia", M.dataInvalida],
    // SPEC-029 (OPEN-004): o limite passou de 7 para 90 dias.
    ["data com mais de 90 dias", { ...valido, dia: somarDias(HOJE, -91) }, "dia", M.dataInvalida],
    ["cliente inválido", { ...valido, clienteId: "x" }, "cliente", M.clienteInvalido],
    ["carrinho sem id", { ...valido, id: "abc" }, "carrinho", M.carrinhoInvalido],
  ])("recusa %s", (_, carrinho, campo, mensagem) => {
    const r = validarCarrinho(carrinho, HOJE);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erros[campo]).toBe(mensagem);
  });

  it("crédito em 12x e data de 90 dias atrás são aceitos (SPEC-029, OPEN-004)", () => {
    expect(validarCarrinho({ ...valido, dia: somarDias(HOJE, -90), linhas: [{ itemId: ITEM2, quantidade: 1 }], pagamentos: [{ forma: "CREDITO", valor: 36, parcelas: 12 }] }, HOJE).ok).toBe(true);
  });

});

describe("T13 — permissões da venda (SPEC-005)", () => {
  // SPEC-022: o cadastro do cliente saiu de vendas/acoes.ts para clientes/acoes.ts (mesma permissão).
  const acoes = readFileSync("src/lib/vendas/acoes.ts", "utf-8") + readFileSync("src/lib/clientes/acoes.ts", "utf-8");
  it.each(["acaoRegistrarVenda", "acaoCadastrarCliente"])("%s exige Vendas — criar", (nome) => {
    expect(acoes).toMatch(new RegExp(`export const ${nome} = acaoComPermissao\\("vendas", "criar"`));
  });

  it("Colaborador predefinido vende e vê o histórico; menu (CA-12)", () => {
    const c = PREDEFINICOES.COLABORADOR;
    expect([pode(c, "vendas", "ver"), pode(c, "vendas", "criar"), pode(c, "vendas", "excluir")]).toEqual([true, true, false]);
    expect(menuDoMembro("COLABORADOR", c).map((i) => i.rotulo)).toEqual(expect.arrayContaining(["Nova venda", "Vendas"]));
    const soVer = { ...c, vendas: { ver: true, criar: false, editar: false, excluir: false } };
    expect(menuDoMembro("COLABORADOR", soVer).map((i) => i.rotulo)).not.toContain("Nova venda");
  });
});

// SPEC-029 (seção 12, T01): contas de toda forma, data de recebimento e "Recebido agora".
describe("SPEC-029 — T01: vencimentos e validação dos pagamentos", () => {
  const base = { id: ID, linhas: [{ itemId: ITEM, quantidade: "1" }] };

  it("vencimento de cada forma: crédito mensal, débito no dia seguinte, as outras na data de recebimento", () => {
    expect(vencimentosDoPagamento({ forma: "CREDITO", parcelas: 3 }, "2026-12-01")).toEqual(["2027-01-01", "2027-02-01", "2027-03-01"]);
    expect(vencimentosDoPagamento({ forma: "DEBITO", parcelas: 1 }, "2026-12-31")).toEqual(["2027-01-01"]);
    expect(vencimentosDoPagamento({ forma: "PIX", parcelas: 1, recebimentoEm: "2026-12-10" }, "2026-12-01")).toEqual(["2026-12-10"]);
    expect(vencimentosDoPagamento({ forma: "TRANSFERENCIA", parcelas: 1, recebimentoEm: null }, "2026-12-01")).toEqual(["2026-12-01"]);
    // Com "Recebido agora", a data da venda, mesmo que outra data tenha vindo.
    expect(vencimentosDoPagamento({ forma: "DINHEIRO", parcelas: 1, recebimentoEm: "2026-12-10", recebidoAgora: true }, "2026-12-01")).toEqual(["2026-12-01"]);
  });

  it("só os cartões são recebidos sozinhos; o Dinheiro vem com \"Recebido agora\" (OPEN-002, OPEN-010)", () => {
    expect(ehCartao("DEBITO") && ehCartao("CREDITO")).toBe(true);
    expect(ehCartao("PIX") || ehCartao("DINHEIRO") || ehCartao("TRANSFERENCIA")).toBe(false);
    expect(recebidoAgoraPorPadrao("DINHEIRO")).toBe(true);
    expect(recebidoAgoraPorPadrao("PIX") || recebidoAgoraPorPadrao("TRANSFERENCIA")).toBe(false);
  });

  it("data de recebimento do dia da venda a 12 meses depois (5.1)", () => {
    expect(limiteDoRecebimento("2026-12-01")).toBe("2027-12-01");
    expect(recebimentoValido("2026-12-01", "2026-12-01")).toBe(true);
    expect(recebimentoValido("2026-12-01", "2027-12-01")).toBe(true);
    expect(recebimentoValido("2026-12-01", "2027-12-02")).toBe(false);
    expect(recebimentoValido("2026-12-01", "2026-11-30")).toBe(false);
    expect(recebimentoValido("2026-12-01", "2026-13-01")).toBe(false);
  });

  it("aceita Transferência, a data combinada e o \"Recebido agora\"; a mesma forma pode se repetir (CA-04, CA-07)", () => {
    const r = validarCarrinho(
      {
        ...base,
        pagamentos: [
          { forma: "PIX", valor: "50", recebidoAgora: true },
          { forma: "PIX", valor: "50", recebimentoEm: "2026-10-19" },
          { forma: "TRANSFERENCIA", valor: "10" },
          { forma: "DEBITO", valor: "10" },
        ],
      },
      HOJE,
    );
    expect(r.ok && r.dados.pagamentos).toEqual([
      { forma: "PIX", valorCentavos: 5000, parcelas: 1, recebimentoEm: HOJE, recebidoAgora: true },
      { forma: "PIX", valorCentavos: 5000, parcelas: 1, recebimentoEm: "2026-10-19", recebidoAgora: false },
      { forma: "TRANSFERENCIA", valorCentavos: 1000, parcelas: 1, recebimentoEm: HOJE, recebidoAgora: false },
      { forma: "DEBITO", valorCentavos: 1000, parcelas: 1, recebimentoEm: null, recebidoAgora: false },
    ]);
  });

  it.each<[string, Record<string, unknown>, string]>([
    ["recebimento antes da venda", { forma: "PIX", valor: 10, recebimentoEm: "2026-10-08" }, M.recebimentoInvalido],
    ["recebimento depois de 12 meses", { forma: "PIX", valor: 10, recebimentoEm: "2027-10-10" }, M.recebimentoInvalido],
    ["recebimento inválido", { forma: "DINHEIRO", valor: 10, recebimentoEm: "amanhã" }, M.recebimentoInvalido],
    ["\"Recebido agora\" no débito", { forma: "DEBITO", valor: 10, recebidoAgora: true }, M.recebidoAgoraNoCartao],
    ["\"Recebido agora\" no crédito", { forma: "CREDITO", valor: 10, parcelas: 2, recebidoAgora: true }, M.recebidoAgoraNoCartao],
  ])("recusa: %s", (_, pagamento, mensagem) => {
    const r = validarCarrinho({ ...base, pagamentos: [pagamento] }, HOJE);
    expect(r).toEqual({ ok: false, erros: { pagamentos: mensagem } });
  });
});

describe("SPEC-029 — T01: venda com data antiga (etapa 2: CA-09, CA-10, INV-006)", () => {
  const base = { id: ID, linhas: [{ itemId: ITEM, quantidade: "1" }], pagamentos: [{ forma: "PIX", valor: "36,00" }] };

  it("data da venda de hoje até 90 dias atrás; 91 dias, recusada com a mensagem da 5.10", () => {
    expect(M.dataInvalida).toBe("Use uma data entre hoje e 90 dias atrás");
    expect(validarCarrinho({ ...base, dia: somarDias(HOJE, -90) }, HOJE)).toMatchObject({ ok: true, dados: { dia: "2026-07-11" } });
    expect(validarCarrinho({ ...base, dia: somarDias(HOJE, -91) }, HOJE)).toEqual({ ok: false, erros: { dia: M.dataInvalida } });
    // A troca continua com a data de hoje (SPEC-011), mesmo que outra data venha no pedido.
    expect(validarCarrinho({ ...base, dia: somarDias(HOJE, -30) }, HOJE, { troca: true })).toMatchObject({ ok: true, dados: { dia: HOJE } });
  });

  it("no registro, só as contas de cartão vencidas até hoje são recebidas (OPEN-005)", () => {
    expect(recebidaNoRegistro("CREDITO", "2026-11-15", "2026-12-01")).toBe(true);
    expect(recebidaNoRegistro("DEBITO", "2026-12-01", "2026-12-01")).toBe(true);
    expect(recebidaNoRegistro("CREDITO", "2026-12-15", "2026-12-01")).toBe(false);
    expect(recebidaNoRegistro("DEBITO", "2026-12-02", "2026-12-01")).toBe(false);
    for (const forma of ["DINHEIRO", "PIX", "TRANSFERENCIA"] as const) expect(recebidaNoRegistro(forma, "2026-11-15", "2026-12-01")).toBe(false);
  });

  it("mês encerrado: a data é de um mês anterior ao de hoje (OPEN-006)", () => {
    expect(mesEncerrado("2026-11-28", "2026-12-01")).toBe(true);
    expect(mesEncerrado("2025-12-31", "2026-01-02")).toBe(true);
    expect(mesEncerrado("2026-12-01", "2026-12-01")).toBe(false);
    expect(mesEncerrado("2026-12-01", "2026-12-31")).toBe(false);
  });

  it("o diálogo diz o mês por extenso e o efeito nos números do mês (5.10)", () => {
    expect(mesPorExtenso("2026-11-28")).toBe("novembro de 2026");
    expect(mesPorExtenso("2027-03-01")).toBe("março de 2027");
    expect(AVISO_DO_MES_ENCERRADO.titulo("2026-11-28")).toBe("Registrar venda em novembro de 2026?");
    expect(AVISO_DO_MES_ENCERRADO.texto).toBe("Esse mês já terminou. A venda muda o faturamento, o RBT12, o Simples estimado e a Calculadora desse mês.");
    expect(AVISO_DO_MES_ENCERRADO.confirmar).toBe("Registrar mesmo assim");
  });
});

describe("SPEC-029 — T01: situação de cada pagamento no detalhe da venda (etapa 3b, 5.7)", () => {
  const conta = (extra: Partial<Parameters<typeof situacaoDoPagamento>[0]>) =>
    situacaoDoPagamento({ status: "ABERTA", vencimento: "2026-12-10", totalCentavos: 10000, recebidoCentavos: 0, descontoCentavos: 0, ultimoRecebimento: null, ...extra }, "2026-12-05");
  const texto = (extra: Partial<Parameters<typeof situacaoDoPagamento>[0]>) => textoDaSituacao(conta(extra)).replace(/\u00a0/g, " ");

  it("a receber até o vencimento; atrasada depois dele", () => {
    expect(conta({})).toEqual({ tipo: "aReceber", vencimento: "2026-12-10" });
    expect(texto({})).toBe("A receber em 10/12/2026");
    expect(texto({ vencimento: "2026-12-05" })).toBe("A receber em 05/12/2026");
    expect(conta({ vencimento: "2026-12-01" })).toEqual({ tipo: "atrasado", vencimento: "2026-12-01" });
    expect(texto({ vencimento: "2026-12-01" })).toBe("Atrasado desde 01/12/2026");
  });

  it("recebida: a data do último recebimento, o valor e o desconto, se houver", () => {
    expect(texto({ status: "QUITADA", recebidoCentavos: 9800, descontoCentavos: 200, ultimoRecebimento: "2026-12-02" })).toBe("Recebido em 02/12/2026: R$ 98,00, com R$ 2,00 de desconto");
    expect(texto({ status: "QUITADA", recebidoCentavos: 10000, ultimoRecebimento: "2026-12-03" })).toBe("Recebido em 03/12/2026: R$ 100,00");
  });

  it("recebida em parte, com o atraso quando venceu; cancelada; a venda antiga", () => {
    expect(texto({ status: "PARCIAL", recebidoCentavos: 4000 })).toBe("Recebido em parte: R$ 40,00 de R$ 100,00");
    expect(texto({ status: "PARCIAL", recebidoCentavos: 4000, vencimento: "2026-12-01" })).toBe("Recebido em parte: R$ 40,00 de R$ 100,00 · Atrasado desde 01/12/2026");
    expect(texto({ status: "CANCELADA" })).toBe("Cancelado");
    expect(RECEBIDO_NA_VENDA).toBe("Recebido na venda");
  });

  // Etapa 3c (5.8 e 5.10, CA-12): o aviso do valor não recebido no cancelamento e na troca.
  it("T01: o valor não recebido soma só o Dinheiro, o Pix e a Transferência; o aviso traz o texto da 5.10", () => {
    expect(naoRecebidoDoCancelamento([])).toBe(0);
    expect(
      naoRecebidoDoCancelamento([
        { forma: "DINHEIRO", restanteCentavos: 1000 },
        { forma: "PIX", restanteCentavos: 7000 },
        { forma: "TRANSFERENCIA", restanteCentavos: 4000 },
        { forma: "DEBITO", restanteCentavos: 5000 },
        { forma: "CREDITO", restanteCentavos: 3000 },
      ]),
    ).toBe(12000);
    expect(naoRecebidoDoCancelamento([{ forma: "CREDITO", restanteCentavos: 3000 }, { forma: "DEBITO", restanteCentavos: 5000 }])).toBe(0);
    expect(avisoDoNaoRecebido(10000).replace(/\u00a0/g, " ")).toBe(
      "R$ 100,00 desta venda ainda não teve o recebimento confirmado. Se o cliente já pagou, confirme o recebimento no Financeiro antes de cancelar: o que não foi confirmado não entra no reembolso nem no crédito de troca.",
    );
  });

  // Correção da homologação da etapa 3b: "Recebida em parte" era cinza e sem ícone na venda, e amarelo no Financeiro.
  it("o selo é o das contas do Financeiro: para a mesma conta, a mesma situação e o mesmo atraso", () => {
    const hojeT = "2026-12-05";
    for (const status of ["ABERTA", "PARCIAL", "QUITADA", "CANCELADA"] as const) {
      for (const vencimento of ["2026-12-01", hojeT, "2026-12-10"]) {
        const recebidoCentavos = status === "PARCIAL" ? 4000 : status === "QUITADA" ? 10000 : 0;
        const c = { status, vencimento, totalCentavos: 10000, recebidoCentavos, descontoCentavos: 0, ultimoRecebimento: null };
        const financeiro = { status, atrasada: estaAtrasada({ status, vencimento, totalCentavos: 10000, pagoCentavos: recebidoCentavos }, hojeT) };
        expect(seloDaSituacao(situacaoDoPagamento(c, hojeT)), `${status} vencendo em ${vencimento}`).toEqual(financeiro);
      }
    }
    expect(seloDaSituacao({ tipo: "emParte", recebidoCentavos: 4000, totalCentavos: 10000, atrasadoDesde: null })).toEqual({ status: "PARCIAL", atrasada: false });
    expect(seloDaSituacao({ tipo: "atrasado", vencimento: "2026-12-01" })).toEqual({ status: "ABERTA", atrasada: true });
  });
});
