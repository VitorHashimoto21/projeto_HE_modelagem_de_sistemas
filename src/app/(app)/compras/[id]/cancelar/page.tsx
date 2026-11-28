import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { rotuloUnidade } from "@/components/catalogo/rotulos";
import { CancelarCompra } from "@/components/compras/cancelar-compra";
import { reais } from "@/components/financeiro/exibicao";
import { AvisoDaPagina } from "@/components/ui/aviso";
import { CabecalhoDePagina } from "@/components/ui/cabecalho-de-pagina";
import { Superficie, TituloDaSuperficie } from "@/components/ui/superficie";
import { qtd } from "@/components/vendas/rotulos";
import { ROTA_SEM_ACESSO } from "@/lib/auth/rotas";
import { exigirPermissao } from "@/lib/auth/servidor";
import { compras } from "@/lib/db";
import { CompraNaoEncontrada } from "@/lib/db/compras";
import { MENSAGENS_COMPRA, podeCancelarCompra } from "@/lib/dominio/compras";

export const metadata: Metadata = { title: "Cancelar compra" };

function Efeito({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="font-medium text-foreground">{titulo}</dt>
      <dd className="text-muted-foreground">{children}</dd>
    </div>
  );
}

// Cancelar compra (SPEC-027, 5.7; OPEN-006): Estoque — excluir e Financeiro — excluir (OPEN-007); nunca no
// modo suporte (RN37). Mostra antes o que vai acontecer no estoque, nas contas, no caixa e no custo.
export default async function CancelarCompraPage({ params }: PageProps<"/compras/[id]/cancelar">) {
  const membro = await exigirPermissao("estoque", "excluir");
  if (!podeCancelarCompra(membro)) redirect(ROTA_SEM_ACESSO);
  const { id } = await params;
  const p = await compras(membro)
    .previaDoCancelamento(id)
    .catch((e) => {
      if (e instanceof CompraNaoEncontrada) notFound();
      throw e;
    });
  if (p.situacao === "CANCELADA") redirect(`/compras/${p.id}`);
  const semSaldo = p.saidas.find((s) => !s.cobre);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <CabecalhoDePagina
        voltar={{ href: `/compras/${p.id}`, rotulo: `Compra nº ${p.numero}` }}
        titulo={`Cancelar a compra nº ${p.numero}`}
        descricao="A compra continua na lista como cancelada, com quem cancelou, quando e o motivo. Ela sai do total comprado, e o nº do documento fica livre."
      />

      <Superficie aria-labelledby="titulo-efeitos">
        <TituloDaSuperficie id="titulo-efeitos" titulo="O que vai acontecer" />
        <dl className="space-y-3 text-sm">
          <Efeito titulo="Estoque que sai">
            {p.saidas.map((s, i) => (
              <span key={s.itemId}>
                {i > 0 && ", "}
                {s.nome}: −{qtd(s.quantidade)} {rotuloUnidade(s.unidadeMedida).toLowerCase()} (saldo atual: {qtd(s.saldoAtual)})
              </span>
            ))}
            .
          </Efeito>
          <Efeito titulo="Contas a pagar">
            {p.contas === 0 ? "Nenhuma a cancelar." : p.contas === 1 ? "A conta da compra fica cancelada." : `As ${p.contas} contas da compra ficam canceladas.`}
          </Efeito>
          <Efeito titulo="Caixa">
            {p.pagamentos.quantidade === 0
              ? "Nada muda: nenhuma conta da compra foi paga."
              : `${p.pagamentos.quantidade === 1 ? "O pagamento" : `Os ${p.pagamentos.quantidade} pagamentos`} das contas (${reais(p.pagamentos.totalCentavos)}) ${p.pagamentos.quantidade === 1 ? "é estornado" : "são estornados"}, na data de cada pagamento.`}
          </Efeito>
          <Efeito titulo="Custo dos produtos">
            {p.custos.length === 0
              ? "Nada muda: a compra não mudou o custo de nenhum produto."
              : p.custos.map((c, i) => (
                  <span key={c.itemId}>
                    {i > 0 && "; "}
                    {c.volta
                      ? `${c.nome} volta de ${reais(c.atualCentavos)} para ${reais(c.anteriorCentavos)}`
                      : `${c.nome} fica em ${reais(c.atualCentavos)}, porque o custo mudou depois desta compra; revise no Catálogo`}
                  </span>
                ))}
            {p.custos.length > 0 && "."}
          </Efeito>
        </dl>
      </Superficie>

      {semSaldo ? (
        <AvisoDaPagina tom="erro">{MENSAGENS_COMPRA.semSaldoParaCancelar(semSaldo.nome)}</AvisoDaPagina>
      ) : (
        <Superficie aria-labelledby="titulo-cancelar" className="ring-1 ring-status-danger/30">
          <TituloDaSuperficie id="titulo-cancelar" titulo="Cancelar a compra" />
          <CancelarCompra compraId={p.id} numero={p.numero} />
        </Superficie>
      )}
    </div>
  );
}
