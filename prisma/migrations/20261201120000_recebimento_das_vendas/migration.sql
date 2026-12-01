-- SPEC-029 (RF24, RN45): forma Transferência na venda. Toda forma passa a gerar conta a receber;
-- nada muda nas vendas já registradas (OPEN-012), por isso não há migração de dados.
ALTER TYPE "FormaPagamento" ADD VALUE 'TRANSFERENCIA';
