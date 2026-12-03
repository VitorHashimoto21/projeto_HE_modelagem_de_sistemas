-- SPEC-029 — etapa 3a: "Mudar vencimento" da conta de venda, com o registro de cada mudança (5.5,
-- OPEN-003; INV-005, RNF05). Nenhum dado existente muda (OPEN-012).

-- CreateTable
CREATE TABLE "MudancaVencimento" (
    "id" UUID NOT NULL,
    "negocioId" UUID NOT NULL,
    "contaId" UUID NOT NULL,
    "vencimentoAnterior" TIMESTAMP(3) NOT NULL,
    "vencimentoNovo" TIMESTAMP(3) NOT NULL,
    "usuarioId" UUID NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MudancaVencimento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MudancaVencimento_negocioId_idx" ON "MudancaVencimento"("negocioId");

-- CreateIndex
CREATE INDEX "MudancaVencimento_contaId_criadaEm_idx" ON "MudancaVencimento"("contaId", "criadaEm");

-- AddForeignKey
ALTER TABLE "MudancaVencimento" ADD CONSTRAINT "MudancaVencimento_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "Negocio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MudancaVencimento" ADD CONSTRAINT "MudancaVencimento_contaId_fkey" FOREIGN KEY ("contaId") REFERENCES "ContaPagarReceber"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MudancaVencimento" ADD CONSTRAINT "MudancaVencimento_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A nova data é diferente da anterior (seção 7).
ALTER TABLE "MudancaVencimento" ADD CONSTRAINT "MudancaVencimento_data_diferente" CHECK ("vencimentoNovo" <> "vencimentoAnterior");

-- INV-005 (RNF05): o registro só recebe inserções; alterar ou apagar é recusado pelo banco.
CREATE TRIGGER he_somente_insercao BEFORE UPDATE OR DELETE ON "MudancaVencimento"
  FOR EACH ROW EXECUTE FUNCTION he_somente_insercao();

-- Isolamento (SPEC-001, INV-009): o registro só aponta para uma conta do mesmo negócio.
CREATE TRIGGER he_mesmo_negocio BEFORE INSERT ON "MudancaVencimento"
  FOR EACH ROW EXECUTE FUNCTION he_verificar_mesmo_negocio('ContaPagarReceber', 'contaId');

-- ---------- Negócio suspenso (SPEC-019, RN39; INV-008): somente leitura ----------
-- O mesmo laço da migração 20261122120000, com a tabela nova (a lista completa é a referência do teste).
DO $$
DECLARE
  tabela text;
BEGIN
  FOREACH tabela IN ARRAY ARRAY[
    'Cliente', 'Fornecedor', 'Item', 'Subcategoria', 'MaterialServico', 'MovimentacaoEstoque', 'HistoricoPreco',
    'HistoricoCusto', 'DespesaFixa', 'Venda', 'ItemVenda', 'Pagamento', 'Parcela', 'LancamentoFinanceiro', 'ContaPagarReceber',
    'Compra', 'ItemCompra', 'MudancaVencimento'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS he_negocio_suspenso ON %I', tabela);
    EXECUTE format('CREATE TRIGGER he_negocio_suspenso BEFORE INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION he_recusar_no_negocio_suspenso()', tabela);
  END LOOP;
END;
$$;

-- RLS ligado sem policy, como todas as tabelas do schema public (SPEC-001, OPEN-13).
ALTER TABLE "MudancaVencimento" ENABLE ROW LEVEL SECURITY;
