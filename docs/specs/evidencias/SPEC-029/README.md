# Evidências — SPEC-029 (Recebimento das vendas pelo contas a receber)

A SPEC-029 é implementada em etapas (seção 14 da Spec). Cada etapa registra aqui o que foi verificado.

## Etapa 1 — contas de toda forma, Transferência, data de recebimento e "Recebido agora" (01/12/2026)

Verificação em build de produção local (`next build` + `next start`), com Postgres e um Supabase Auth falso. Os dados são fictícios:
- o negócio **Studio Exemplo**, com a taxa média da maquininha de 2,00%;
- o **Dono Exemplo** e uma **Colaboradora Exemplo** (papel Colaborador: vende, mas não vê o Financeiro);
- um serviço de R$ 100,00 e um produto de R$ 50,00.

O banco recebeu todas as migrações, inclusive a `20261201120000_recebimento_das_vendas`. Ela só acrescenta a forma Transferência e não muda dado nenhum: as vendas antigas ficam como estão (OPEN-012).

### Testes automatizados

As suítes completas passam: **776 testes de unidade e 525 de integração**, além do lint, dos tipos e do schema conferido com a migração.

| # | Teste | Onde | Cobre |
|---|---|---|---|
| T01 | Vencimento de cada forma (crédito mensal, débito no dia seguinte, as outras na data de recebimento), limite de 12 meses, "Recebido agora" só fora dos cartões, Transferência e a mesma forma repetida | `test/unit/vendas.test.ts` | CA-04, CA-07, INV-005, INV-006 |
| T02 | Contas de toda forma, com a descrição, o vencimento e a soma igual ao total; o caixa sem lançamento; o recebimento no Financeiro | `test/integracao/recebimento-das-vendas.test.ts` | CA-01, CA-04, CA-07, CA-11, INV-001, INV-002 |
| T02 | "Recebido agora": a conta nasce quitada, com o recebimento na data da venda, por quem vendeu e na forma; na venda com data passada, na data da venda; sem *Financeiro: criar*, a venda inteira é recusada e nada é gravado; no cartão, recusado | `test/integracao/recebimento-das-vendas.test.ts` | CA-02, CA-03, INV-003 |
| T03 | O débito vence no dia seguinte e é recebido sozinho com a taxa, na forma Débito; Dinheiro, PIX e Transferência vencidos nunca são recebidos sozinhos; a taxa só é sugerida nos cartões | `test/integracao/recebimento-das-vendas.test.ts` | CA-05, CA-06, INV-004 |
| T05 | Cancelar: a conta não recebida é cancelada, e o reembolso é só do recebido. Na troca, o PIX não confirmado da original não vira crédito, e a troca gera as suas contas | `test/integracao/recebimento-das-vendas.test.ts` | CA-12, INV-007 |
| T06 | A venda registrada antes da SPEC-029, com a entrada direta no caixa, continua sem conta e é reembolsada como antes | `test/integracao/recebimento-das-vendas.test.ts` | CA-13, INV-010 |
| T07 | As contas da venda são do negócio da venda | `test/integracao/recebimento-das-vendas.test.ts` | INV-009 |
| T08 | A Transferência no gráfico "Como os clientes pagam" (Painel e Relatórios) | `test/unit/relatorios-formas.test.ts`, `test/integracao/dashboard.test.ts`, `test/integracao/planos.test.ts` | CA-07 |

**Testes que mudaram com a regra nova.** Vinte testes de antes (18 de integração e 2 de unidade) esperavam a entrada direta no caixa ao registrar a venda, que a SPEC-029 substitui (RN09, RN12, RF33), ou não conheciam a forma Transferência e os campos novos do pagamento. Nenhum foi desligado. Cada um foi ajustado ao requisito novo, mantendo o que ele verifica:
- **Registro da venda** (`vendas.test.ts`, 4 testes): passam a conferir a conta a receber de cada forma. O pagamento misto marca "Recebido agora" no Dinheiro e confere o recebimento pela conta.
- **Cancelamento e troca da SPEC-011** (`cancelamento.test.ts`, 6 testes): partem de vendas já recebidas. A venda de apoio marca "Recebido agora" fora dos cartões, e os valores esperados não mudam. A venda com o PIX ainda não confirmado está no arquivo novo.
- **Caixa, Painel e fluxo** (`financeiro.test.ts`, `dashboard.test.ts`, 7 testes):
  - a venda de apoio também marca "Recebido agora";
  - o lançamento da venda aparece com a origem do recebimento da conta, e não mais "Venda";
  - a regra de que o lançamento direto de uma venda não se estorna pelo Financeiro (SPEC-011) continua testada com um lançamento antigo, gravado à mão.
- **Formas de pagamento** (`planos.test.ts`, 1 teste; e `relatorios-formas.test.ts`, de unidade): o gráfico ganhou a Transferência.
- **Validação do carrinho** (`vendas.test.ts`, de unidade): o pagamento validado passa a trazer a data de recebimento e o "Recebido agora".

### Roteiro no navegador

Feito em build de produção, com as duas pessoas da semente. Foram **41 verificações**, todas aprovadas:

1. **Tela do Dono:**
   - as cinco formas, com Transferência, em duas linhas;
   - no PIX, "Recebido agora" desmarcado e "Recebimento em" com o dia da venda; marcado, a data some;
   - no Dinheiro, "Recebido agora" marcado (OPEN-010);
   - no Débito, sem "Recebido agora" e com o texto "Recebido sozinho no dia seguinte, com a taxa da maquininha (2%).".
2. **Venda nº 1** (PIX R$ 50,00 e Dinheiro R$ 30,00 recebidos agora, Débito R$ 20,00):
   - três contas: o PIX e o Dinheiro quitados, e o Débito em aberto, vencendo amanhã;
   - o caixa recebeu só os R$ 80,00;
   - nenhum lançamento direto da venda;
   - a mensagem diz "Venda nº 1 registrada. A receber: R$ 20,00.", e o detalhe mostra o recebimento e a situação de cada forma.
3. **Venda nº 2** (PIX de R$ 60,00 combinado para daqui a 9 dias e Transferência de R$ 40,00): as duas contas em aberto, com as datas certas, e o caixa sem mudança.
4. **Financeiro:**
   - as contas das vendas aparecem na origem "Venda";
   - a conta da Transferência não sugere a taxa e diz que o valor só entra no caixa quando o recebimento é registrado;
   - registrado o recebimento, a conta fica quitada, e o caixa ganha R$ 40,00;
   - a conta do Débito sugere a taxa. Vencida, é recebida sozinha com R$ 19,60 e R$ 0,40 de taxa, na forma Débito;
   - o PIX vencido não é recebido sozinho.
5. **Colaboradora:**
   - não vê "Recebido agora", nem no Dinheiro, mas vê a data de recebimento;
   - o texto do crédito aparece sem a taxa, porque só quem vê o Financeiro vê a taxa (SPEC-016, N5);
   - a venda em Dinheiro nasce com a conta em aberto, e o caixa não muda.
6. **Telas:** a Nova venda e o detalhe da venda em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal. O axe não encontrou violações na Nova venda.

| Captura | O que mostra |
|---|---|
| [`s29a_01_pagamentos_1440_claro.png`](s29a_01_pagamentos_1440_claro.png) | Os pagamentos da venda nº 1: PIX e Dinheiro com "Recebido agora", Débito com o texto da taxa |
| [`s29a_02_detalhe_da_venda_1440_claro.png`](s29a_02_detalhe_da_venda_1440_claro.png) | O detalhe da venda nº 1, com a mensagem do que ficou a receber e o recebimento de cada forma |
| [`s29a_03_conta_recebida_1440_claro.png`](s29a_03_conta_recebida_1440_claro.png) | A conta da Transferência recebida no Financeiro |
| [`s29a_04_colaboradora_1440_claro.png`](s29a_04_colaboradora_1440_claro.png) | A tela da Colaboradora: sem "Recebido agora", com a data de recebimento |
| [`s29a_05_pagamentos_390_claro.png`](s29a_05_pagamentos_390_claro.png) | As cinco formas no celular |
| [`s29a_05_pagamentos_390_escuro.png`](s29a_05_pagamentos_390_escuro.png) | O mesmo, no tema escuro |
| [`s29a_05_pagamentos_768_escuro.png`](s29a_05_pagamentos_768_escuro.png) | Em 768 px, no tema escuro |
| [`s29a_05_pagamentos_1440_escuro.png`](s29a_05_pagamentos_1440_escuro.png) | Em 1440 px, no tema escuro |
