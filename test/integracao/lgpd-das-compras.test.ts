import { randomUUID } from "node:crypto";
import { strFromU8, unzipSync } from "fflate";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { comNegocio } from "@/lib/db/cliente-do-negocio";
import { criarConsultasDeCompras } from "@/lib/db/compras";
import { criarPrismaClient } from "@/lib/db/criar-cliente";
import { criarConsultasDeFornecedores } from "@/lib/db/fornecedores";
import { criarConsultasDaLgpd } from "@/lib/db/lgpd";
import { validarCompra, type DadosDaCompra } from "@/lib/dominio/compras";
import { hoje as hojeLocal } from "@/lib/dominio/datas";
import { FORNECEDOR_ANONIMO, NOME_ANONIMO } from "@/lib/dominio/lgpd";
import * as fornecedores from "@/lib/fornecedores/servicos";
import { exportar } from "@/lib/lgpd/servicos";
import { urlDoBancoDeTeste } from "../apoio/banco-de-teste";

// SPEC-027 (etapa 3c) — T11 (CA-16, 5.10): a exportação dos dados traz as compras e os produtos de cada
// compra; excluir um fornecedor com compras o anonimiza, e as compras ficam com os mesmos valores e o nº
// do documento (RN42); excluir a conta do único Dono anonimiza os fornecedores, e as compras continuam,
// sem identificação (RN27).

const base: PrismaClient = criarPrismaClient(urlDoBancoDeTeste());
const lgpd = criarConsultasDaLgpd(base);
const HOJE = hojeLocal();

let gisele: string;
let bruno: string;
let loja: string; // Gisele é a Dona
let oficina: string; // Bruno é o Dono; Gisele é colaboradora

const compras = (negocioId: string, usuarioId: string) => criarConsultasDeCompras(comNegocio(base, { negocioId, usuarioId }), negocioId);
const forn = (negocioId = loja, usuarioId = gisele) => criarConsultasDeFornecedores(comNegocio(base, { negocioId, usuarioId }), negocioId, "completa");

async function usuario(nome: string, email: string) {
  return (await base.usuario.create({ data: { id: randomUUID(), nome, email, consentimentoLgpdEm: new Date(), versaoTermosAceita: "2026-11-07" } })).id;
}
async function fornecedor(negocioId: string, nome: string) {
  return (await base.fornecedor.create({ data: { negocioId, tipo: "PESSOA_FISICA", nome, documento: "52998224725", email: "contato@exemplo.com", telefone: "11999990000" } })).id;
}
async function produto(negocioId: string, nome: string, custo: number) {
  const i = await base.item.create({
    data: { negocioId, tipo: "PRODUTO_FISICO", nome, nomeChave: nome.toLowerCase(), categoria: "PRODUTOS", unidadeMedida: "un", custoBase: custo, quantidadeEstoque: 0 },
  });
  await base.historicoCusto.create({ data: { negocioId, itemId: i.id, custo, vigenteDesde: new Date(Date.now() - 86_400_000) } });
  return i.id;
}
/** Uma compra à vista (a conta vence no dia), com uma linha por produto. */
function compra(fornecedorId: string, numeroDocumento: string, linhas: { itemId: string; quantidade: number; custoUnitario: number }[]): DadosDaCompra {
  const v = validarCompra({ id: randomUUID(), fornecedorId, numeroDocumento, dia: HOJE, linhas, condicao: "A_VISTA" }, HOJE);
  if (!v.ok) throw new Error(JSON.stringify(v.erros));
  return v.dados;
}
/** O que a compra grava e não pode mudar quando o fornecedor é excluído: a compra e os produtos dela. */
async function retrato(compraId: string) {
  const c = await base.compra.findUniqueOrThrow({ where: { id: compraId } });
  const itens = await base.itemCompra.findMany({ where: { compraId }, orderBy: { itemId: "asc" } });
  const contas = await base.contaPagarReceber.findMany({ where: { compraId }, select: { fornecedorId: true, numeroDocumento: true, valorTotal: true, status: true } });
  return JSON.stringify({ c, itens, contas });
}

beforeEach(async () => {
  const tabelas = await base.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await base.$executeRawUnsafe(`TRUNCATE ${tabelas.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  await base.$executeRawUnsafe(`DELETE FROM auth.users`);
  gisele = await usuario("Gisele Original Souza", "gisele.original@exemplo.com");
  bruno = await usuario("Bruno", "bruno@exemplo.com");
  loja = (await base.negocio.create({ data: { nome: "Loja da Gisele" } })).id;
  oficina = (await base.negocio.create({ data: { nome: "Oficina do Bruno" } })).id;
  await base.membroNegocio.createMany({
    data: [
      { usuarioId: gisele, negocioId: loja, papel: "DONO" },
      { usuarioId: bruno, negocioId: oficina, papel: "DONO" },
      { usuarioId: gisele, negocioId: oficina, papel: "COLABORADOR" },
    ],
  });
});

afterAll(async () => {
  await base.$disconnect();
});

describe("T11 — LGPD das compras (CA-16)", () => {
  it("a exportação do Dono traz as compras e os produtos de cada compra, no JSON e no CSV; de outro negócio, só as compras que a pessoa registrou", async () => {
    const bia = await fornecedor(loja, "Bia Embalagens");
    const [p, g] = [await produto(loja, "Embalagem P", 1), await produto(loja, "Embalagem G", 2)];
    const r = await compras(loja, gisele).registrar(
      compra(bia, "1234", [
        { itemId: p, quantidade: 100, custoUnitario: 1.2 },
        { itemId: g, quantidade: 50, custoUnitario: 2 },
      ]),
      gisele,
    );
    const doBruno = await fornecedor(oficina, "Ferragens do Bruno");
    const parafuso = await produto(oficina, "Parafuso", 0.5);
    const daGisele = await compras(oficina, gisele).registrar(compra(doBruno, "80", [{ itemId: parafuso, quantidade: 10, custoUnitario: 0.5 }]), gisele);
    await compras(oficina, bruno).registrar(compra(doBruno, "999", [{ itemId: parafuso, quantidade: 7, custoUnitario: 0.5 }]), bruno);

    const zip = unzipSync((await exportar({ lgpd, usuarioId: gisele, agora: new Date(), hoje: HOJE }))!.corpo);
    expect(Object.keys(zip)).toEqual(expect.arrayContaining(["compras.csv", "itens-compra.csv", "outros-negocios-compras-registradas.csv"]));
    expect(strFromU8(zip["LEIA-ME.txt"])).toContain("compras.csv, itens-compra.csv");

    const d = JSON.parse(strFromU8(zip["dados.json"]));
    const tabelas = d.negociosComoDono[0].tabelas;
    expect(tabelas.compras).toEqual([expect.objectContaining({ id: r.id, numero: 1, fornecedorId: bia, numeroDocumento: "1234", total: "220", condicao: "A_VISTA", registradaPorId: gisele })]);
    expect(tabelas.itensCompra.map((i: { itemId: string; quantidade: string; custoUnitario: string }) => [i.itemId, i.quantidade, i.custoUnitario]).sort()).toEqual(
      [
        [p, "100", "1.2"],
        [g, "50", "2"],
      ].sort(),
    );
    expect(tabelas.itensCompra.every((i: { compraId: string }) => i.compraId === r.id)).toBe(true);
    // As entradas no estoque e a conta da compra trazem a ligação com ela.
    expect(tabelas.movimentacoesEstoque.filter((m: { compraId: string | null }) => m.compraId === r.id)).toHaveLength(2);
    expect(tabelas.contasPagarReceber).toEqual([expect.objectContaining({ compraId: r.id, fornecedorId: bia, numeroDocumento: "1234" })]);

    const csv = strFromU8(zip["compras.csv"]).split("\n");
    expect(csv[0]).toContain("fornecedorId");
    expect(csv[0]).toContain("numeroDocumento");
    expect(csv[1]).toContain("Loja da Gisele");
    expect(csv[1]).toContain("1234");
    expect(strFromU8(zip["itens-compra.csv"]).split("\n")[0]).toContain("custoUnitario");

    // Na Oficina, onde é colaboradora: só a compra que ela registrou, sem a do Bruno.
    expect(d.registrosEmOutrosNegocios[0].tabelas.comprasRegistradas).toEqual([expect.objectContaining({ id: daGisele.id, numeroDocumento: "80" })]);
    expect(strFromU8(zip["dados.json"])).not.toContain('"numeroDocumento": "999"');
    expect(strFromU8(zip["outros-negocios-compras-registradas.csv"])).toContain("Oficina do Bruno");

    // O Bruno não leva as compras da Loja.
    const dele = JSON.parse(strFromU8(unzipSync((await exportar({ lgpd, usuarioId: bruno, agora: new Date(), hoje: HOJE }))!.corpo)["dados.json"]));
    expect(dele.negociosComoDono[0].tabelas.compras.map((c: { numeroDocumento: string }) => c.numeroDocumento).sort()).toEqual(["80", "999"]);
    expect(JSON.stringify(dele)).not.toContain(r.id);
  });

  it("excluir um fornecedor com compras o anonimiza; as compras e as contas ficam com os mesmos valores e o nº do documento", async () => {
    const bia = await fornecedor(loja, "Bia Embalagens");
    const p = await produto(loja, "Embalagem P", 1);
    const r = await compras(loja, gisele).registrar(compra(bia, "1234", [{ itemId: p, quantidade: 100, custoUnitario: 1.2 }]), gisele);
    expect(await forn().vinculos(bia)).toEqual({ contas: 1, despesas: 0, compras: 1 });
    const antes = await retrato(r.id);

    expect(await fornecedores.excluirFornecedor(bia, { fornecedores: forn() })).toBe("anonimizado");

    expect(await base.fornecedor.findUniqueOrThrow({ where: { id: bia } })).toMatchObject({ nome: FORNECEDOR_ANONIMO, documento: null, email: null, telefone: null, anonimizadoEm: expect.any(Date) });
    expect(await retrato(r.id)).toBe(antes);
    expect(await base.compra.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({ fornecedorId: bia, numeroDocumento: "1234", situacao: "REGISTRADA" });
  });

  it("com compras e sem contas (dados forçados), também anonimiza: a compra prende o fornecedor no banco", async () => {
    const bia = await fornecedor(loja, "Bia Embalagens");
    // Toda compra gera contas do mesmo fornecedor; aqui a compra é gravada direto no banco, sem contas,
    // para provar que a exclusão conta as compras, e não só as contas.
    const c = await base.compra.create({
      data: { negocioId: loja, numero: 1, fornecedorId: bia, numeroDocumento: "55", documentoChave: "55", data: new Date(`${HOJE}T00:00:00Z`), valorProdutos: 10, total: 10, condicao: "A_VISTA", registradaPorId: gisele },
    });
    expect(await forn().vinculos(bia)).toEqual({ contas: 0, despesas: 0, compras: 1 });

    expect(await fornecedores.excluirFornecedor(bia, { fornecedores: forn() })).toBe("anonimizado");

    expect(await base.fornecedor.findUniqueOrThrow({ where: { id: bia } })).toMatchObject({ nome: FORNECEDOR_ANONIMO, documento: null });
    expect(await base.compra.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({ fornecedorId: bia, numeroDocumento: "55", total: expect.anything() });
  });

  it("excluir a conta do único Dono anonimiza os fornecedores, e as compras continuam com os mesmos valores, sem identificação (RN27)", async () => {
    const bia = await fornecedor(loja, "Bia Embalagens");
    const p = await produto(loja, "Embalagem P", 1);
    const r = await compras(loja, gisele).registrar(compra(bia, "1234", [{ itemId: p, quantidade: 100, custoUnitario: 1.2 }]), gisele);
    const antes = await retrato(r.id);

    await lgpd.excluirConta(gisele, new Date());

    expect(await base.fornecedor.findUniqueOrThrow({ where: { id: bia } })).toMatchObject({ nome: FORNECEDOR_ANONIMO, documento: null, email: null, telefone: null });
    expect(await retrato(r.id)).toBe(antes);
    // Quem registrou continua ligado à compra, mas sem o nome e o e-mail.
    expect(await base.usuario.findUniqueOrThrow({ where: { id: gisele } })).toMatchObject({ nome: NOME_ANONIMO });
    expect(JSON.stringify(await base.compra.findUniqueOrThrow({ where: { id: r.id }, include: { fornecedor: true, registradaPor: true } }))).not.toMatch(/Bia Embalagens|Gisele Original|52998224725/);
  });
});
