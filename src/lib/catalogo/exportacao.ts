import type { CategoriaItem, TipoItem } from "@/generated/prisma/enums";
import { CATEGORIAS, ROTULO_CATEGORIA } from "@/lib/catalogo/validacao";
import { FILTROS_DE_NCM, SEM_SUBCATEGORIA, type ConsultasDoCatalogo, type FiltroDoCatalogo } from "@/lib/db/catalogo";
import type { ConsultasDoEstoque } from "@/lib/db/estoque";
import { formatarCnpj } from "@/lib/dominio/cnpj";
import { minimoEmVigor } from "@/lib/dominio/estoque";
import { pode, type Matriz } from "@/lib/dominio/permissoes";
import { csvDaTabela, pdfDaTabela } from "@/lib/relatorios/arquivos";
import type { Arquivo } from "@/lib/relatorios/servicos";
import { tabelaDoCatalogo } from "@/lib/relatorios/tabelas";

/**
 * Exportação do Catálogo (SPEC-030, 5.3 e 5.4; RF92): os itens da lista, com a busca e os filtros
 * aplicados, em CSV e PDF, nos dois planos. A guarda do modo suporte fica na rota (5.4, item 3).
 */

/** OPEN-010 (escolha da equipe): Catálogo e Estoque — ver, como o inventário; o estoque sai sempre. */
export const podeExportarCatalogo = (m: Matriz): boolean => pode(m, "catalogo", "ver") && pode(m, "estoque", "ver");

type Busca = Record<string, string | string[] | undefined>;
const texto = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** Filtros da lista do Catálogo lidos do endereço: os mesmos na tela e no arquivo (INV-004). */
export function filtroDaLista(p: Busca): FiltroDoCatalogo & { busca: string; arquivados: boolean } {
  const tipo = (["PRODUTO_FISICO", "SERVICO"] as TipoItem[]).find((t) => t === p.tipo);
  const categoria = CATEGORIAS.find((c) => c === p.categoria) as CategoriaItem | undefined;
  const arquivados = p.arquivados === "1";
  return {
    busca: texto(p.busca),
    tipo,
    categoria,
    subcategoria: categoria ? texto(p.subcategoria) || undefined : undefined,
    arquivados,
    ncm: arquivados ? undefined : FILTROS_DE_NCM.find((f) => f === p.ncm),
    codigo: !arquivados && p.codigo === "sem" ? "sem" : undefined,
  };
}

/** O filtro no cabeçalho do PDF (5.3, item 4): "Itens ativos · Categoria: Acessórios › Brincos". */
export function descricaoDoFiltro(f: FiltroDoCatalogo, subcategorias: { id: string; nome: string }[]): string {
  const subcategoria =
    f.subcategoria === SEM_SUBCATEGORIA ? "sem subcategoria" : subcategorias.find((s) => s.id === f.subcategoria)?.nome;
  const busca = f.busca?.trim();
  return [
    f.arquivados ? "Itens arquivados" : "Itens ativos",
    f.tipo && `Tipo: ${f.tipo === "SERVICO" ? "Serviços" : "Produtos físicos"}`,
    f.categoria && `Categoria: ${ROTULO_CATEGORIA[f.categoria]}${subcategoria ? ` › ${subcategoria}` : ""}`,
    f.ncm && (f.ncm === "sem" ? "Sem NCM" : "NCM fora da tabela vigente"),
    f.codigo && "Sem código",
    busca && `Busca: "${busca.length > 30 ? `${busca.slice(0, 30)}…` : busca}"`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export type DependenciasDaExportacao = {
  catalogo: ConsultasDoCatalogo;
  estoque: ConsultasDoEstoque;
  hoje: string;
  negocio: string;
  cnpj: string | null;
  autor: string;
  agora: Date;
};

/** 5.3: `he-catalogo-AAAA-MM-DD.csv` ou `.pdf`, com a data da geração. */
export async function arquivoDoCatalogo(busca: Busca, deps: DependenciasDaExportacao): Promise<{ ok: true; arquivo: Arquivo } | { ok: false; erro: string }> {
  const formato = busca.formato;
  if (formato !== "csv" && formato !== "pdf") return { ok: false, erro: "Formato inválido." };
  const filtro = filtroDaLista(busca);
  const [itens, sugestoes, subcategorias] = await Promise.all([
    deps.catalogo.exportar(filtro),
    deps.estoque.sugestoesDeMinimo(deps.hoje),
    formato === "pdf" && filtro.subcategoria ? deps.catalogo.subcategorias() : [],
  ]);
  const t = tabelaDoCatalogo(
    itens.map((i) => ({ ...i, minimo: minimoEmVigor(i.minimoManual, sugestoes.get(i.id) ?? null)?.valor ?? null })),
    formato,
  );
  const nome = `he-catalogo-${deps.hoje}.${formato}`;
  if (formato === "csv") return { ok: true, arquivo: { nome, tipo: "text/csv; charset=utf-8", corpo: csvDaTabela(t) } };
  const geradoEm = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(deps.agora);
  const corpo = await pdfDaTabela(t, {
    negocio: deps.cnpj ? `${deps.negocio} · CNPJ ${formatarCnpj(deps.cnpj)}` : deps.negocio,
    rotuloDoPeriodo: "Filtro",
    periodo: descricaoDoFiltro(filtro, subcategorias),
    geradoEm: `${geradoEm} por ${deps.autor}`,
  });
  return { ok: true, arquivo: { nome, tipo: "application/pdf", corpo } };
}
