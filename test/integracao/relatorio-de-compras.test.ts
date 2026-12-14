import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { comNegocio } from "@/lib/db/cliente-do-negocio";
import { criarConsultasDeCompras } from "@/lib/db/compras";
import { criarPrismaClient } from "@/lib/db/criar-cliente";
import { criarConsultasFinanceiras } from "@/lib/db/financeiro";
import { FORNECEDOR_SEM_DADOS } from "@/lib/db/fornecedores";
import { criarConsultasDeRelatorios } from "@/lib/db/relatorios";
import { validarCompra } from "@/lib/dominio/compras";
import { hoje as hojeLocal } from "@/lib/dominio/datas";
import { somarDias } from "@/lib/dominio/estoque";
import { MATRIZ_COMPLETA, type Matriz } from "@/lib/dominio/permissoes";
import { exportar, type DependenciasDosRelatorios } from "@/lib/relatorios/servicos";
import { urlDoBancoDeTeste } from "../apoio/banco-de-teste";

// SPEC-030 (etapa 1) — T02 e T03: o relatório "Compras" com o banco real. Compras do período pela data da
// compra (CA-04, INV-001), canceladas fora dos totais (CA-01), pago e a pagar com desconto e estorno (CA-03,
// INV-002), fornecedor anonimizado, outro negócio fora (INV-006), nada alterado (INV-007), plano e
// permissões pela exportação (CA-05, CA-09).

const base: PrismaClient = criarPrismaClient(urlDoBancoDeTeste());
const HOJE = hojeLocal();
// O período do teste: os dias D-40 a D-20; as compras são registradas hoje e levadas a esses dias.
const DE = somarDias(HOJE, -40);
const ATE = somarDias(HOJE, -20);

let usuario: string;
let negocioA: string;
let negocioB: string;
let fornecedor: string;
let outro: string;
let embalagemP: string;
let embalagemG: string;

const cliente = (negocioId = negocioA) => comNegocio(base, { negocioId, usuarioId: usuario });
const compras = (negocioId = negocioA) => criarConsultasDeCompras(cliente(negocioId), negocioId);
const fin = () => criarConsultasFinanceiras(cliente(), negocioA);
const deps = (negocioId = negocioA): DependenciasDosRelatorios => ({
  relatorios: criarConsultasDeRelatorios(cliente(negocioId), negocioId),
  negocio: "Loja A",
  hoje: HOJE,
  agora: new Date(),
});

async function produto(nome: string, negocioId = negocioA, codigo: string | null = null) {
  const i = await base.item.create({
    data: { negocioId, tipo: "PRODUTO_FISICO", nome, nomeChave: nome.toLowerCase(), codigo, codigoChave: codigo, categoria: "PRODUTOS", unidadeMedida: "un", custoBase: 1, quantidadeEstoque: 0 },
  });
  return i.id;
}

/** Registra a compra hoje e a leva ao dia pedido (a tela só aceita até 90 dias atrás, e o teste precisa de datas fixas). */
async function comprar(dia: string, extra: Record<string, unknown>, negocioId = negocioA) {
  const v = validarCompra({ id: randomUUID(), fornecedorId: fornecedor, dia: HOJE, condicao: "A_VISTA", ...extra }, HOJE);
  if (!v.ok) throw new Error(JSON.stringify(v.erros));
  const r = await compras(negocioId).registrar(v.dados, usuario);
  await base.compra.update({ where: { id: r.id }, data: { data: new Date(`${dia}T00:00:00Z`) } });
  return r.id;
}
const contas = (compraId: string) => base.contaPagarReceber.findMany({ where: { compraId }, orderBy: { vencimento: "asc" }, select: { id: true, descricao: true } });

async function csv(permissoes: Matriz = MATRIZ_COMPLETA, negocioId = negocioA) {
  const r = await exportar({ relatorio: "compras", formato: "csv", de: DE, ate: ATE }, { plano: "PAGO", permissoes }, deps(negocioId));
  if (!r.ok) throw new Error(r.recusa.mensagem);
  // Células com ";" vêm entre aspas (os produtos).
  return String(r.arquivo.corpo).trim().split("\r\n").map((l) => (l.match(/("[^"]*"|[^;]*)(;|$)/g) ?? []).slice(0, -1).map((c) => c.replace(/;$/, "").replace(/^"(.*)"$/, "$1")));
}

beforeEach(async () => {
  const tabelas = await base.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await base.$executeRawUnsafe(`TRUNCATE ${tabelas.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  usuario = (await base.usuario.create({ data: { id: randomUUID(), nome: "Gisele", email: "gisele@exemplo.com", consentimentoLgpdEm: new Date(), versaoTermosAceita: "2026-11-01" } })).id;
  negocioA = (await base.negocio.create({ data: { nome: "Loja A" } })).id;
  negocioB = (await base.negocio.create({ data: { nome: "Loja B" } })).id;
  await base.membroNegocio.create({ data: { negocioId: negocioA, usuarioId: usuario, papel: "DONO" } });
  await base.membroNegocio.create({ data: { negocioId: negocioB, usuarioId: usuario, papel: "DONO" } });
  fornecedor = (await base.fornecedor.create({ data: { negocioId: negocioA, tipo: "PESSOA_JURIDICA", nome: "Embalagens Exemplo Ltda" } })).id;
  outro = (await base.fornecedor.create({ data: { negocioId: negocioA, tipo: "PESSOA_FISICA", nome: "Outra Fornecedora" } })).id;
  embalagemP = await produto("Embalagem P", negocioA, "EMB-P");
  embalagemG = await produto("Embalagem G");
});

afterAll(async () => {
  await base.$disconnect();
});

describe("T02 — compras do período no banco", () => {
  it("CA-01, CA-02, CA-04, INV-001: só as do período, em ordem; a cancelada com o motivo e fora dos totais", async () => {
    await comprar(somarDias(DE, -1), { numeroDocumento: "FORA", linhas: [{ itemId: embalagemP, quantidade: 1, custoUnitario: 5 }] });
    // Nº 2: o exemplo da seção 1, a prazo 1x, paga.
    const n2 = await comprar(DE, {
      numeroDocumento: "1234",
      linhas: [
        { itemId: embalagemP, quantidade: 100, custoUnitario: 1.2 },
        { itemId: embalagemG, quantidade: 50, custoUnitario: 2 },
      ],
      condicao: "A_PRAZO",
      parcelas: [{ vencimento: somarDias(HOJE, 30) }],
    });
    await fin().pagar({ contaId: (await contas(n2))[0].id, valorCentavos: 22000, data: new Date(), usuarioId: usuario, forma: "PIX" });
    // Nº 3: à vista, sem nota, com frete, a pagar.
    await comprar(somarDias(DE, 5), { semNotaFiscal: true, linhas: [{ itemId: embalagemG, quantidade: 70, custoUnitario: 2 }], frete: 10 });
    // Nº 4: de outro fornecedor, cancelada.
    const n4 = await comprar(ATE, { fornecedorId: outro, numeroDocumento: "77", linhas: [{ itemId: embalagemP, quantidade: 10, custoUnitario: 1 }] });
    await compras().cancelar(n4, "Registrada em dobro", usuario, new Date());
    await comprar(somarDias(ATE, 1), { numeroDocumento: "DEPOIS", linhas: [{ itemId: embalagemP, quantidade: 1, custoUnitario: 5 }] });

    const linhas = await csv();
    expect(linhas).toHaveLength(1 + 3 + 1);
    expect(linhas.slice(1, 4).map((l) => l[0])).toEqual(["2", "3", "4"]);
    expect(linhas[1]).toEqual([
      "2",
      `${DE.slice(8, 10)}/${DE.slice(5, 7)}/${DE.slice(0, 4)}`,
      "Registrada",
      "Embalagens Exemplo Ltda",
      "1234",
      "50 × Embalagem G a 2,00; 100 × EMB-P · Embalagem P a 1,20",
      "220,00",
      "0,00",
      "0,00",
      "0,00",
      "220,00",
      "A prazo 1x",
      "220,00",
      "0,00",
    ]);
    expect(linhas[2].slice(4, 14)).toEqual(["Sem nota fiscal", "70 × Embalagem G a 2,00", "140,00", "10,00", "0,00", "0,00", "150,00", "À vista", "0,00", "150,00"]);
    expect(linhas[3][2]).toMatch(/^Cancelada em \d{2}\/\d{2}\/\d{4}: Registrada em dobro$/);
    expect(linhas[3][3]).toBe("Outra Fornecedora");
    expect(linhas[3].slice(12)).toEqual(["0,00", "0,00"]);
    expect(linhas[4]).toEqual(["Total", "", "2 registradas", "1 cancelada", "", "", "360,00", "10,00", "0,00", "0,00", "370,00", "", "220,00", "150,00"]);
  });

  it("CA-03, INV-002: entrada paga com desconto, parcela paga e estornada; pago + a pagar = total − descontos", async () => {
    const id = await comprar(DE, {
      numeroDocumento: "300",
      linhas: [{ itemId: embalagemP, quantidade: 100, custoUnitario: 3 }],
      condicao: "A_PRAZO",
      entrada: 100,
      parcelas: [{ vencimento: somarDias(HOJE, 30) }, { vencimento: somarDias(HOJE, 60) }],
    });
    const [entrada, parcela1] = await contas(id);
    await fin().pagar({ contaId: entrada.id, valorCentavos: 9500, descontoCentavos: 500, motivoDesconto: "DESCONTO_COMBINADO", data: new Date(), usuarioId: usuario, forma: "PIX" });
    const pago = await fin().pagar({ contaId: parcela1.id, valorCentavos: 5000, data: new Date(), usuarioId: usuario, forma: "PIX" });
    await fin().estornar(pago.lancamentoId, usuario, new Date());

    const linha = (await csv())[1];
    expect(linha.slice(10)).toEqual(["300,00", "Entrada + 2x", "95,00", "200,00"]);
  });

  it("fornecedor anonimizado como nas telas; INV-006: outro negócio fora; INV-007: nada alterado", async () => {
    await comprar(DE, { numeroDocumento: "1", linhas: [{ itemId: embalagemP, quantidade: 1, custoUnitario: 5 }] });
    await base.fornecedor.update({ where: { id: fornecedor }, data: { ...FORNECEDOR_SEM_DADOS, anonimizadoEm: new Date() } });
    const fornecedorB = (await base.fornecedor.create({ data: { negocioId: negocioB, nome: "Fornecedor B" } })).id;
    const produtoB = await produto("Produto B", negocioB);
    const v = validarCompra({ id: randomUUID(), fornecedorId: fornecedorB, dia: HOJE, condicao: "A_VISTA", numeroDocumento: "B1", linhas: [{ itemId: produtoB, quantidade: 1, custoUnitario: 9 }] }, HOJE);
    if (!v.ok) throw new Error("compra B");
    const rb = await compras(negocioB).registrar(v.dados, usuario);
    await base.compra.update({ where: { id: rb.id }, data: { data: new Date(`${DE}T00:00:00Z`) } });

    const antes = JSON.stringify(await base.compra.findMany({ orderBy: { id: "asc" }, include: { itens: true, contas: true } }));
    const a = await csv();
    expect(a).toHaveLength(3);
    expect(a[1][3]).toBe("Fornecedor anonimizado");
    const b = await csv(MATRIZ_COMPLETA, negocioB);
    expect(b.slice(1, -1).map((l) => l[3])).toEqual(["Fornecedor B"]);
    expect(JSON.stringify(await base.compra.findMany({ orderBy: { id: "asc" }, include: { itens: true, contas: true } }))).toBe(antes);
  });
});

describe("T03 — plano e permissões do relatório de compras", () => {
  const sem = (modulo: "estoque" | "financeiro"): Matriz => ({ ...MATRIZ_COMPLETA, [modulo]: { ver: false, criar: false, editar: false, excluir: false } });
  const busca = (formato: string) => ({ relatorio: "compras", formato, de: DE, ate: ATE });

  it("CA-05, CA-09: gratuito recusa pelo plano; sem Estoque ou sem Financeiro recusa pela permissão", async () => {
    expect(await exportar(busca("csv"), { plano: "GRATUITO", permissoes: MATRIZ_COMPLETA }, deps())).toMatchObject({ ok: false, recusa: { motivo: "plano" } });
    expect(await exportar(busca("csv"), { plano: "PAGO", permissoes: sem("estoque") }, deps())).toMatchObject({ ok: false, recusa: { motivo: "permissao" } });
    expect(await exportar(busca("pdf"), { plano: "PAGO", permissoes: sem("financeiro") }, deps())).toMatchObject({ ok: false, recusa: { motivo: "permissao" } });
  });

  it("PDF sem compras: arquivo he-compras-… válido", async () => {
    const r = await exportar(busca("pdf"), { plano: "PAGO", permissoes: MATRIZ_COMPLETA }, deps());
    if (!r.ok) throw new Error(r.recusa.mensagem);
    expect(r.arquivo).toMatchObject({ nome: `he-compras-${DE}-a-${ATE}.pdf`, tipo: "application/pdf" });
    expect(Buffer.from(r.arquivo.corpo as Uint8Array).subarray(0, 5).toString()).toBe("%PDF-");
  });
});
