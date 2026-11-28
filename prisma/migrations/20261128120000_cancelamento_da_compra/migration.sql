-- SPEC-027 (etapa 3b): cancelamento da compra (OPEN-006). A saída do estoque pelo cancelamento é um tipo
-- novo de movimentação, fora do consumo do mínimo sugerido (RF20), e os estornos dos pagamentos das
-- contas da compra ficam ligados a ela. Nada do que existe muda.

ALTER TYPE "TipoMovimentacao" ADD VALUE 'SAIDA_ESTORNO';

ALTER TABLE "LancamentoFinanceiro" ADD COLUMN     "compraId" UUID;

CREATE INDEX "LancamentoFinanceiro_compraId_idx" ON "LancamentoFinanceiro"("compraId");

ALTER TABLE "LancamentoFinanceiro" ADD CONSTRAINT "LancamentoFinanceiro_compraId_fkey" FOREIGN KEY ("compraId") REFERENCES "Compra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- As ligações com a compra: a entrada da compra e a saída do cancelamento; a saída do cancelamento sempre
-- aponta para a compra. O valor novo é comparado como texto: na mesma migração, o banco não o aceita como enum.
ALTER TABLE "MovimentacaoEstoque" DROP CONSTRAINT "MovimentacaoEstoque_compra";
ALTER TABLE "MovimentacaoEstoque" ADD CONSTRAINT "MovimentacaoEstoque_compra" CHECK (
  ("compraId" IS NULL OR ("tipo"::text IN ('ENTRADA', 'SAIDA_ESTORNO') AND "vendaId" IS NULL))
  AND ("tipo"::text <> 'SAIDA_ESTORNO' OR "compraId" IS NOT NULL)
);

-- Só o estorno de um pagamento de conta aponta para a compra (5.7): o pagamento em si tem a origem de conta.
ALTER TABLE "LancamentoFinanceiro" ADD CONSTRAINT "LancamentoFinanceiro_compra"
  CHECK ("compraId" IS NULL OR ("origem" = 'ESTORNO' AND "contaId" IS NOT NULL AND "estornoDeId" IS NOT NULL));

-- Isolamento (SPEC-001, INV-010): a compra do lançamento é do mesmo negócio.
DROP TRIGGER he_mesmo_negocio ON "LancamentoFinanceiro";
CREATE TRIGGER he_mesmo_negocio BEFORE INSERT OR UPDATE ON "LancamentoFinanceiro"
  FOR EACH ROW EXECUTE FUNCTION he_verificar_mesmo_negocio('Venda', 'vendaId', 'ContaPagarReceber', 'contaId', 'LancamentoFinanceiro', 'estornoDeId', 'Compra', 'compraId');
