import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { exigirMembroForaDoSuporte } from "@/lib/auth/servidor";
import { ROTA_SEM_ACESSO } from "@/lib/auth/rotas";
import { arquivoDoCatalogo, podeExportarCatalogo } from "@/lib/catalogo/exportacao";
import { catalogo, consultasDeAcesso, estoque, negocios } from "@/lib/db";
import { hoje } from "@/lib/dominio/datas";

// Arquivo do Catálogo (SPEC-030, 5.3 e 5.4): Catálogo e Estoque — ver, nos dois planos (OPEN-006 e
// OPEN-010), e nunca no modo suporte. O formato inválido volta para a lista com os mesmos filtros.
export async function GET(req: NextRequest) {
  const membro = await exigirMembroForaDoSuporte();
  if (!podeExportarCatalogo(membro.permissoes)) redirect(ROTA_SEM_ACESSO);
  const busca = Object.fromEntries(req.nextUrl.searchParams);
  const [negocio, perfil] = await Promise.all([negocios().dadosFiscais(membro.negocioId), consultasDeAcesso().perfil(membro.usuarioId)]);
  const r = await arquivoDoCatalogo(busca, {
    catalogo: catalogo(membro),
    estoque: estoque(membro),
    hoje: hoje(),
    negocio: negocio?.nome ?? "Negócio",
    cnpj: negocio?.cnpj ?? null,
    autor: perfil?.nome ?? "—",
    agora: new Date(),
  });
  if (!r.ok) {
    const q = new URLSearchParams(req.nextUrl.searchParams);
    q.delete("formato");
    redirect(q.size ? `/catalogo?${q}` : "/catalogo");
  }
  const corpo = typeof r.arquivo.corpo === "string" ? r.arquivo.corpo : Buffer.from(r.arquivo.corpo);
  return new Response(corpo, {
    headers: {
      "Content-Type": r.arquivo.tipo,
      "Content-Disposition": `attachment; filename="${r.arquivo.nome}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
