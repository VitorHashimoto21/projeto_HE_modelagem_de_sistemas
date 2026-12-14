import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { arquivoDoCatalogo, filtroDaLista } from "@/lib/catalogo/exportacao";
import * as servicos from "@/lib/catalogo/servicos";
import { criarConsultasDoCatalogo } from "@/lib/db/catalogo";
import { comNegocio } from "@/lib/db/cliente-do-negocio";
import { criarPrismaClient } from "@/lib/db/criar-cliente";
import { criarConsultasDoEstoque } from "@/lib/db/estoque";
import { hoje as hojeLocal } from "@/lib/dominio/datas";
import { urlDoBancoDeTeste } from "../apoio/banco-de-teste";

// SPEC-030 (etapa 2) — T05: a exportação do Catálogo no banco, com os filtros da lista, arquivados,
// o mínimo em vigor, o isolamento e nada alterado (CA-06, CA-07, INV-004, INV-006, INV-007).

const base: PrismaClient = criarPrismaClient(urlDoBancoDeTeste());
const HOJE = hojeLocal();

let usuario: string;
let negocioA: string;
let negocioB: string;

const cliente = (negocioId: string) => comNegocio(base, { negocioId, usuarioId: usuario });
const catalogoDe = (negocioId: string) => criarConsultasDoCatalogo(cliente(negocioId), negocioId);
const estoqueDe = (negocioId: string) => criarConsultasDoEstoque(cliente(negocioId), negocioId);

async function criar(campos: Record<string, string>, negocioId = negocioA) {
  const r = await servicos.criarItem(campos, { catalogo: catalogoDe(negocioId), usuarioId: usuario });
  if (r.status !== "salvo") throw new Error(`esperava salvo: ${JSON.stringify(r)}`);
  return r.itemId;
}
const produto = (nome: string, extra: Record<string, string> = {}) => ({ tipo: "PRODUTO_FISICO", nome, categoria: "ACESSORIOS", unidadeMedida: "un", custoBase: "10", ...extra });

async function csv(busca: Record<string, string>, negocioId = negocioA) {
  const r = await arquivoDoCatalogo(
    { ...busca, formato: "csv" },
    { catalogo: catalogoDe(negocioId), estoque: estoqueDe(negocioId), hoje: HOJE, negocio: "Loja", cnpj: null, autor: "Gisele", agora: new Date() },
  );
  if (!r.ok) throw new Error(r.erro);
  expect(r.arquivo.nome).toBe(`he-catalogo-${HOJE}.csv`);
  // Linhas sem o BOM e sem os títulos; a última é o total.
  return (r.arquivo.corpo as string).replace(/^﻿/, "").trim().split("\r\n").slice(1).map((l) => l.split(";"));
}
const nomes = (linhas: string[][]) => linhas.slice(0, -1).map((l) => l[1]);

beforeEach(async () => {
  const tabelas = await base.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await base.$executeRawUnsafe(`TRUNCATE ${tabelas.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
  usuario = (await base.usuario.create({ data: { id: randomUUID(), nome: "Gisele", email: "gisele@exemplo.com", consentimentoLgpdEm: new Date(), versaoTermosAceita: "2026-11-01" } })).id;
  negocioA = (await base.negocio.create({ data: { nome: "Semijoias A" } })).id;
  negocioB = (await base.negocio.create({ data: { nome: "Semijoias B" } })).id;
});

afterAll(async () => {
  await base.$disconnect();
});

describe("T05 — exportação do Catálogo no banco", () => {
  it("CA-06: todos os itens ativos, com custo do serviço, preço, comissão, estoque e mínimo", async () => {
    const fita = await criar(produto("Fita", { codigo: "FT-1", custoBase: "0,50", preco: "1", comissaoPercentual: "5", estoqueMinimo: "3" }));
    await criar(produto("Caixa", { custoBase: "2" }));
    await criar({ tipo: "SERVICO", nome: "Embrulho", categoria: "SERVICOS", unidadeMedida: "atend", custoBase: "1", materiais: JSON.stringify([{ materialId: fita, quantidade: 2 }]) });
    await estoqueDe(negocioA).registrar({ itemId: fita, tipo: "ENTRADA", quantidade: 10, data: new Date(), usuarioId: usuario, motivo: null });
    const linhas = await csv({});
    expect(nomes(linhas)).toEqual(["Caixa", "Embrulho", "Fita"]);
    const [caixa, embrulho, fitaL, total] = linhas;
    expect(caixa.slice(7, 12)).toEqual(["2,00", "Sem preço", "", "0", ""]);
    expect(embrulho.slice(2, 3)).toEqual(["Serviço"]);
    expect(embrulho.slice(7, 13)).toEqual(["2,00", "Sem preço", "", "", "", "2 × Fita"]);
    expect(fitaL).toEqual(["FT-1", "Fita", "Produto", "Acessórios", "", "UN", "", "0,50", "1,00", "5", "10", "3", "", "Ativo"]);
    expect(total.slice(0, 2)).toEqual(["Total", "2 produtos, 1 serviço"]);
  });

  it("o mínimo sugerido é o mesmo da tela do Estoque", async () => {
    const brinco = await criar(produto("Brinco"));
    const e = estoqueDe(negocioA);
    await e.registrar({ itemId: brinco, tipo: "ENTRADA", quantidade: 30, data: new Date(Date.now() - 3 * 86_400_000), usuarioId: usuario, motivo: null });
    await e.registrar({ itemId: brinco, tipo: "SAIDA_MANUAL", quantidade: 6, data: new Date(Date.now() - 86_400_000), usuarioId: usuario, motivo: "PERDA" });
    const [naTela] = await e.listar({}, HOJE);
    expect(naTela.minimo?.origem).toBe("sugerido");
    const [linha] = await csv({});
    expect(linha[11]).toBe(String(naTela.minimo!.valor));
  });

  it("CA-07 e INV-004: os mesmos itens da lista com os filtros, além do limite da tela; arquivados à parte", async () => {
    for (let n = 0; n < 12; n++) await criar(produto(`Brinco ${String(n).padStart(2, "0")}`));
    await criar(produto("Pulseira", { categoria: "VESTUARIO" }));
    const arquivado = await criar(produto("Brinco antigo"));
    await servicos.arquivarItem(arquivado, true, { catalogo: catalogoDe(negocioA), usuarioId: usuario });
    const c = catalogoDe(negocioA);
    for (const busca of [{}, { categoria: "ACESSORIOS" }, { busca: "brinco 1" }, { tipo: "SERVICO" }, { codigo: "sem" }, { arquivados: "1" }] as Record<string, string>[]) {
      const naTela = (await c.listar(filtroDaLista(busca))).map((i) => i.nome);
      expect(nomes(await csv(busca)), JSON.stringify(busca)).toEqual(naTela);
    }
    expect(nomes(await csv({ categoria: "ACESSORIOS" }))).toHaveLength(12);
    const arquivados = await csv({ arquivados: "1" });
    expect(arquivados.slice(0, -1).map((l) => [l[1], l[13]])).toEqual([["Brinco antigo", "Arquivado"]]);
  });

  it("INV-006 e INV-007: só os itens do próprio negócio, e nada muda no banco", async () => {
    await criar(produto("Anel"));
    await criar(produto("Colar"), negocioB);
    const antes = await base.item.findMany({ orderBy: { id: "asc" } });
    expect(nomes(await csv({}))).toEqual(["Anel"]);
    expect(nomes(await csv({}, negocioB))).toEqual(["Colar"]);
    expect(await base.item.findMany({ orderBy: { id: "asc" } })).toEqual(antes);
  });

  it("formato inválido é recusado; o PDF sai", async () => {
    const deps = { catalogo: catalogoDe(negocioA), estoque: estoqueDe(negocioA), hoje: HOJE, negocio: "Loja", cnpj: null, autor: "Gisele", agora: new Date() };
    expect(await arquivoDoCatalogo({ formato: "xlsx" }, deps)).toEqual({ ok: false, erro: "Formato inválido." });
    await criar(produto("Anel"));
    const r = await arquivoDoCatalogo({ formato: "pdf" }, deps);
    expect(r.ok && r.arquivo.nome).toBe(`he-catalogo-${HOJE}.pdf`);
  });
});
