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

## Homologação da etapa 1 (02/12/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #178), em 01 e 02/12/2026, no negócio de teste, com o Dono e um membro sem acesso ao Financeiro. A taxa média da maquininha desse negócio é de 3%. É uma homologação parcial: a homologação completa (T11) fica para a etapa 4, com o pagamento de data combinada (CA-04), a venda esquecida do mês anterior (etapa 2) e a mudança da data de recebimento (etapa 3).

As capturas estão em [`homologacao/`](homologacao), na ordem em que os passos foram feitos. Os nomes das pessoas da equipe do negócio foram cobertos, no menu e no "por …" do detalhe da venda. O nome do negócio e os dos produtos ficaram visíveis, porque o negócio é de teste. Nas capturas de página inteira (10 e 11), o menu lateral aparece cortado, como nas homologações anteriores. Os campos de data seguem o idioma do navegador (mês/dia/ano), como os outros campos de data do HE (decisão da equipe na SPEC-025).

| Passo | Resultado | Captura |
|---|---|---|
| **01/12, Dono.** Venda de R$ 60,00 no PIX, com "Recebido agora" desmarcado e "Recebimento em" no dia da venda | ✅ | [`t11e1_01_nova_venda_pix.png`](homologacao/t11e1_01_nova_venda_pix.png) |
| A conta "Venda nº 8 — PIX", de R$ 60,00, em aberto, vencendo em 01/12/2026, na origem "Venda". O saldo continua R$ 675,95 | ✅ | [`t11e1_02_contas_em_aberto_origem_venda.png`](homologacao/t11e1_02_contas_em_aberto_origem_venda.png) |
| Venda de R$ 35,00 em Dinheiro, com "Recebido agora" já marcado e o troco de R$ 15,00 para R$ 50,00 | ✅ | [`t11e1_03_nova_venda_dinheiro.png`](homologacao/t11e1_03_nova_venda_dinheiro.png) |
| "Venda nº 9 registrada.", com o Dinheiro "Recebida" em 01/12/2026. O saldo vai de R$ 675,95 a R$ 710,95 | ✅ | [`t11e1_04_venda_dinheiro_recebida.png`](homologacao/t11e1_04_venda_dinheiro_recebida.png) |
| Venda de R$ 25,00 no Débito, sem "Recebido agora" e com o texto "Recebido sozinho no dia seguinte, com a taxa da maquininha (3%)." | ✅ | [`t11e1_05_nova_venda_debito.png`](homologacao/t11e1_05_nova_venda_debito.png) |
| "Venda nº 10 registrada. A receber: R$ 25,00.", com o recebimento em 02/12/2026. O saldo não muda | ✅ | [`t11e1_06_venda_debito_a_receber.png`](homologacao/t11e1_06_venda_debito_a_receber.png) |
| **Membro sem o Financeiro.** Na Nova venda, o Dinheiro aparece sem "Recebido agora" e com a data de recebimento. O menu não tem o Financeiro | ✅ | [`t11e1_07_nova_venda_colaborador.png`](homologacao/t11e1_07_nova_venda_colaborador.png) |
| "Venda nº 11 registrada. A receber: R$ 60,00.": a venda em Dinheiro desse membro fica a receber | ✅ | [`t11e1_08_venda_colaborador_a_receber.png`](homologacao/t11e1_08_venda_colaborador_a_receber.png) |
| **Dono, no Financeiro.** A conta "Venda nº 11 — Dinheiro" diz que o valor só entra no caixa quando o recebimento é registrado. A forma do recebimento é escolhida na lista, com todas as formas | ✅ | [`t11e1_09_recebimento_forma_editavel.png`](homologacao/t11e1_09_recebimento_forma_editavel.png) |
| Com a venda nº 11 recebida, o saldo vai a R$ 770,95. A conta do Débito, ainda em aberto, vence em 02/12/2026, diz que as parcelas do cartão são recebidas sozinhas e sugere o desconto de R$ 0,75 (3%), com o motivo "Taxa da maquininha" | ✅ | [`t11e1_10_conta_debito_taxa_sugerida.png`](homologacao/t11e1_10_conta_debito_taxa_sugerida.png) |
| **02/12, sem ninguém mexer na conta.** A conta do Débito está "Recebida": R$ 24,25 em 02/12/2026, "Cartão de débito · Recebido automaticamente", com o desconto de R$ 0,75 da taxa da maquininha. O saldo vai a R$ 795,20 | ✅ | [`t11e1_11_debito_recebido_sozinho.png`](homologacao/t11e1_11_debito_recebido_sozinho.png) |
| As contas quitadas somam R$ 120,00, com R$ 119,25 recebidos e R$ 0,75 de desconto. A lista avisa de 1 conta atrasada a receber: o PIX da venda nº 8, que venceu em 01/12/2026 e, fora dos cartões, não é recebido sozinho | ✅ | [`t11e1_12_contas_quitadas.png`](homologacao/t11e1_12_contas_quitadas.png) |

O saldo confere em cada passo: R$ 675,95 + R$ 35,00 (venda nº 9) + R$ 60,00 (venda nº 11) + R$ 24,25 (o Débito, sem a taxa) = R$ 795,20. As vendas no PIX, no Débito e a do membro sem o Financeiro não mudaram o caixa ao serem registradas.

Sem divergência com a Spec. **Decisão da equipe na homologação (01/12/2026):** a forma do recebimento continua editável. A equipe perguntou se a conta da venda em Dinheiro registrada pelo membro sem o Financeiro podia ser recebida depois, pelo Dono, em outra forma. Pode, e assim fica: a forma da venda é o que o cliente combinou, e quem registra o recebimento informa como o dinheiro chegou de fato. Na etapa 3, a forma vem preenchida com a do pagamento da venda (5.4 da Spec), e quem registra pode trocá-la. Hoje ela vem em "Selecione…", como em qualquer conta. Com isso, **a etapa 1 está homologada**.

## Etapa 2 — venda com data de até 90 dias, cartões vencidos e mês encerrado (02/12/2026)

Verificação em build de produção local, com os mesmos dados fictícios da etapa 1: o Studio Exemplo, com a taxa média de 2,00%, o Dono Exemplo e a Colaboradora Exemplo. Não há migração nova.

### Testes automatizados

As suítes completas passam: **780 testes de unidade e 530 de integração**, além do lint, dos tipos e do schema.

| # | Teste | Onde | Cobre |
|---|---|---|---|
| T01 | Data da venda de hoje a 90 dias atrás, com 91 dias recusado; a troca continua com a data de hoje; só as contas de cartão vencidas até hoje são recebidas no registro; mês encerrado; o título e o texto do diálogo | `test/unit/vendas.test.ts` | CA-09, CA-10, INV-006 |
| T03 | Crédito em 3x de 47 dias atrás: a parcela vencida é recebida na hora, na data do vencimento, com a taxa e "Recebido automaticamente", e as outras ficam abertas; a venda ganha o próximo número; a conferência não recebe de novo | `test/integracao/recebimento-das-vendas.test.ts` | CA-09, INV-004 |
| T03 | Débito de ontem recebido no registro, com a taxa; sem taxa, pelo valor cheio | `test/integracao/recebimento-das-vendas.test.ts` | CA-05, CA-09 |
| T03 | Dinheiro, PIX e Transferência com data passada ficam abertos, a não ser com "Recebido agora", que fica na data da venda | `test/integracao/recebimento-das-vendas.test.ts` | CA-06, CA-09 |
| T02 | A baixa de estoque fica com a data da venda; 91 dias atrás é recusado, e nada é gravado | `test/integracao/recebimento-das-vendas.test.ts` | INV-006 |
| T06 | A venda num mês encerrado entra no faturamento e no RBT12 daquele mês, mesmo sem o recebimento | `test/integracao/recebimento-das-vendas.test.ts` | CA-10, CA-14 |

**Testes que mudaram com a regra nova.** Três testes de antes conferiam o limite de 7 dias da SPEC-008 (OPEN-002 dela), que a SPEC-029 trocou por 90 dias (OPEN-004). Nenhum foi desligado. Cada um continua verificando o limite, agora com 90 dias aceitos e 91 recusados:
- `vendas.test.ts`, de unidade: "data com mais de 90 dias" e "crédito em 12x e data de 90 dias atrás";
- `vendas.test.ts`, de integração: o T12 da SPEC-008 (data retroativa).

### Roteiro no navegador

Feito em build de produção, com as duas pessoas da semente. Foram **40 verificações**, todas aprovadas:

1. **A data da venda:** o campo vai de 90 dias atrás até hoje. A venda de hoje é registrada sem o diálogo.
2. **Venda esquecida** (Crédito em 3x de R$ 300,00, com a data de 47 dias atrás, em outubro):
   - ao finalizar, aparece "Registrar venda em outubro de 2026?", com o texto da 5.10. O foco começa em "Voltar", e o axe não aponta violações;
   - com "Voltar", nada é gravado, e a venda continua na tela;
   - com "Registrar mesmo assim", a venda ganha o próximo número (nº 2), na data de outubro;
   - a parcela 1/3, vencida em novembro, é recebida na hora: R$ 98,00 e R$ 2,00 de taxa, na data do vencimento, como "Recebido automaticamente". As parcelas 2/3 e 3/3 ficam abertas;
   - a mensagem diz "Venda nº 2 registrada. A receber: R$ 200,00.", e a conferência do Financeiro não recebe a parcela de novo.
3. **Débito de ontem:** vence hoje e é recebido no registro, com R$ 49,00 e R$ 1,00 de taxa. A baixa de estoque fica com a data de ontem.
4. **Dinheiro e PIX no mês anterior:**
   - o rótulo é "Recebido na data da venda", marcado no Dinheiro;
   - no PIX, "Recebimento em" começa no dia da venda;
   - o diálogo aparece. Registrada a venda, o Dinheiro entra no caixa do dia da venda, e o PIX fica em aberto, entre as atrasadas;
   - a venda entra no faturamento do mês anterior.
5. **91 dias atrás:** recusado com "Use uma data entre hoje e 90 dias atrás", e nada é gravado.
6. **Colaboradora:** também vê o diálogo. O débito vencido da venda dela é recebido no registro, mesmo sem acesso ao Financeiro, porque é o recebimento automático.
7. **Telas:** a Nova venda com data passada e o diálogo em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal. O axe não encontrou violações no diálogo.

| Captura | O que mostra |
|---|---|
| [`s29b_01_dialogo_1440_claro.png`](s29b_01_dialogo_1440_claro.png) | O diálogo da venda esquecida de outubro |
| [`s29b_02_venda_esquecida_1440_claro.png`](s29b_02_venda_esquecida_1440_claro.png) | A venda nº 2 registrada, com a parcela 1/3 recebida e as outras a receber |
| [`s29b_03_parcela_recebida_1440_claro.png`](s29b_03_parcela_recebida_1440_claro.png) | A parcela 1/3 recebida automaticamente na data do vencimento, com a taxa |
| [`s29b_04_data_passada_1440_claro.png`](s29b_04_data_passada_1440_claro.png) | Os pagamentos de uma venda do mês anterior: "Recebido na data da venda" e o PIX com a data de recebimento |
| [`s29b_05_dialogo_390_claro.png`](s29b_05_dialogo_390_claro.png) | O diálogo no celular |
| [`s29b_05_dialogo_390_escuro.png`](s29b_05_dialogo_390_escuro.png) | O mesmo, no tema escuro |
| [`s29b_05_dialogo_768_escuro.png`](s29b_05_dialogo_768_escuro.png) | Em 768 px, no tema escuro |
| [`s29b_05_dialogo_1440_escuro.png`](s29b_05_dialogo_1440_escuro.png) | Em 1440 px, no tema escuro |

## Homologação da etapa 2 (03/12/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #180), em 03/12/2026, no negócio de teste, com o Dono. A taxa média da maquininha desse negócio é de 3%. É uma homologação parcial: a homologação completa (T11) fica para a etapa 4.

As capturas e os dois relatórios em CSV estão em [`homologacao/`](homologacao), na ordem dos passos. Nas capturas, os nomes do Dono e da cliente foram cobertos. Nas imagens dos relatórios, também os nomes das pessoas da equipe e dos fornecedores. Nos CSVs, esses nomes foram trocados por "[nome coberto]" e "[fornecedor coberto]". O nome do negócio e os dos produtos ficaram visíveis, porque o negócio é de teste. Nas capturas de página inteira, o menu lateral aparece cortado, como nas homologações anteriores.

| Passo | Resultado | Captura |
|---|---|---|
| **1. Venda esquecida no crédito.** R$ 119,90 em 3x, com a data de 19/10/2026 e uma cliente | ✅ | [`t11e2_01`](homologacao/t11e2_01_nova_venda_credito_3x.png) |
| Ao finalizar, o diálogo "Registrar venda em outubro de 2026?", com o texto da 5.10 e os botões "Voltar" e "Registrar mesmo assim" | ✅ | [`t11e2_02`](homologacao/t11e2_02_dialogo_outubro.png) |
| "Venda nº 12 registrada. A receber: R$ 79,92.", na data de 19/10/2026. A parcela 1/3, vencida em 19/11/2026, aparece "Recebida". As parcelas 2/3 (19/12/2026) e 3/3 (19/01/2027) ficam a receber. O saldo vai de R$ 795,20 a R$ 833,98 | ✅ | [`t11e2_03`](homologacao/t11e2_03_venda_credito_parcela_recebida.png) |
| A parcela 1/3: R$ 38,78 em 19/11/2026, "Cartão de crédito · Recebido automaticamente", com R$ 1,20 de desconto da taxa da maquininha (3% de R$ 39,98) | ✅ | [`t11e2_04`](homologacao/t11e2_04_parcela_recebida_automaticamente.png) |
| A parcela aparece entre as contas quitadas | ✅ | [`t11e2_05`](homologacao/t11e2_05_contas_quitadas_credito.png) |
| **2. Débito de ontem.** R$ 79,90 com a data de 02/12/2026. A data é do mês atual, por isso não há o diálogo | ✅ | [`t11e2_06`](homologacao/t11e2_06_nova_venda_debito_ontem.png) |
| "Venda nº 13 registrada.", sem nada a receber: o débito, com vencimento em 03/12/2026, já aparece "Recebida". O saldo vai a R$ 911,48 | ✅ | [`t11e2_07`](homologacao/t11e2_07_venda_debito_recebida.png) |
| A conta do débito: R$ 77,50 em 03/12/2026, "Cartão de débito · Recebido automaticamente", com R$ 2,40 de desconto da taxa | ✅ | [`t11e2_08`](homologacao/t11e2_08_conta_debito_recebida.png) |
| **3. Dinheiro no mês passado.** R$ 60,00 com a data de 27/11/2026 e "Recebido na data da venda" marcado | ✅ | [`t11e2_09`](homologacao/t11e2_09_nova_venda_dinheiro_mes_passado.png) |
| O diálogo "Registrar venda em novembro de 2026?" | ✅ | [`t11e2_10`](homologacao/t11e2_10_dialogo_novembro_dinheiro.png) |
| "Venda nº 14 registrada.", com o Dinheiro "Recebida" em 27/11/2026. O saldo vai a R$ 971,48, e o "Hoje" da faixa não muda, porque a entrada é de 27/11 | ✅ | [`t11e2_11`](homologacao/t11e2_11_venda_dinheiro_recebida.png) |
| **PIX no mês passado.** R$ 70,00 com a data de 27/11/2026, sem "Recebido na data da venda", e "Recebimento em" no dia da venda | ✅ | [`t11e2_12`](homologacao/t11e2_12_nova_venda_pix_mes_passado.png) |
| O diálogo de novembro também aparece | ✅ | [`t11e2_13`](homologacao/t11e2_13_dialogo_novembro_pix.png) |
| "Venda nº 15 registrada. A receber: R$ 70,00.", e o saldo não muda | ✅ | [`t11e2_14`](homologacao/t11e2_14_venda_pix_a_receber.png) |
| O PIX da venda nº 15 aparece entre as contas atrasadas, com o da venda nº 8 (etapa 1) | ✅ | [`t11e2_15`](homologacao/t11e2_15_contas_atrasadas.png) |
| As contas quitadas somam R$ 299,88, com R$ 295,53 recebidos e R$ 4,35 de desconto, entre elas as vendas nº 12, 13 e 14 | ✅ | [`t11e2_16`](homologacao/t11e2_16_contas_quitadas.png) |
| **4. Faturamento de novembro.** Os Relatórios do mês passado somam R$ 904,40 em 9 vendas, com as vendas nº 14 e 15, de 27/11. A venda nº 12 fica em outubro | ✅ | [`t11e2_17`](homologacao/t11e2_17_relatorios_novembro.png) |
| O CSV das vendas de novembro, com as 9 vendas e o total de R$ 904,40 | ✅ | [`t11e2_18` (imagem)](homologacao/t11e2_18_vendas_novembro.png), [CSV](homologacao/t11e2_18_vendas_novembro.csv) |
| O CSV das contas de novembro: a parcela 1/3 da venda nº 12, com o desconto da taxa; o Dinheiro da venda nº 14, recebido; e o PIX da venda nº 15, a receber | ✅ | [`t11e2_19` (imagem)](homologacao/t11e2_19_contas_novembro.png), [CSV](homologacao/t11e2_19_contas_novembro.csv) |
| **5. 91 dias atrás.** A data de 03/09/2026 é recusada com "Use uma data entre hoje e 90 dias atrás", e o saldo não muda | ✅ | [`t11e2_20`](homologacao/t11e2_20_91_dias_recusado.png) |

O saldo confere em cada passo: R$ 795,20 + R$ 38,78 (a parcela 1/3, sem a taxa) + R$ 77,50 (o débito, sem a taxa) + R$ 60,00 (o Dinheiro) = R$ 971,48. O PIX não mudou o caixa.

Sem divergência com a Spec. As capturas mostram o diálogo, mas não o "Voltar", que foi conferido no roteiro local da etapa (nada é gravado). Com isso, **a etapa 2 está homologada**.

## Etapa 3a — "Mudar vencimento" da conta de venda (03/12/2026)

A etapa 3 foi dividida em três partes, por causa do tamanho do PR: 3a ("Mudar vencimento"), 3b (o detalhe da venda com a situação de cada pagamento e o recebimento com a forma preenchida) e 3c (o aviso no cancelamento e na troca). Verificação em build de produção local, com os mesmos dados fictícios das etapas anteriores. O banco recebeu a migração `20261203120000_mudanca_de_vencimento`, que cria a tabela das mudanças e não muda dado nenhum.

### Testes automatizados

As suítes completas passam: **783 testes de unidade e 538 de integração**, além do lint, dos tipos e do schema conferido com a migração.

| # | Teste | Onde | Cobre |
|---|---|---|---|
| T01 | A nova data: obrigatória e válida; as mensagens da 5.10 | `test/unit/financeiro.test.ts` | CA-08, INV-005 |
| T04 | A conta e a parcela passam a vencer na nova data; o registro guarda a anterior, a nova e quem mudou; o detalhe mostra cada mudança | `test/integracao/mudanca-de-vencimento.test.ts` | CA-08, INV-005 |
| T04 | Mudanças repetidas, na ordem; a conta parcial também muda | `test/integracao/mudanca-de-vencimento.test.ts` | CA-08, INV-005 |
| T04 | Recusas: data antes da venda ou depois de 12 meses, a mesma data, data inválida, conta quitada ou cancelada, conta que não é de venda; nada é gravado | `test/integracao/mudanca-de-vencimento.test.ts` | CA-08, INV-005 |
| T04 | O banco recusa alterar ou apagar o registro e a mesma data como nova | `test/integracao/mudanca-de-vencimento.test.ts` | INV-005 |
| T04 | O débito adiado só é recebido sozinho na nova data; o crédito antecipado para hoje é recebido na conferência, com a taxa | `test/integracao/mudanca-de-vencimento.test.ts` | CA-08 (5.5, item 5) |
| T07 | Outro negócio não encontra a conta, e o banco recusa o registro que aponta para ela; no negócio suspenso, nada muda | `test/integracao/mudanca-de-vencimento.test.ts` | INV-008, INV-009 |
| T07 | Mudar o vencimento exige *Financeiro: editar* e é recusado no modo suporte (fora da lista de correções) | `test/unit/financeiro.test.ts`, `test/integracao/correcoes-financeiro.test.ts` | CA-15, INV-008 |
| T08 | A exportação dos dados traz `mudancas-vencimento.csv`, descrito no `LEIA-ME.txt` | `test/integracao/mudanca-de-vencimento.test.ts` | 5.9 (SPEC-014) |

Os testes de unidade do registro dos modelos (`test/unit/modelos.test.ts`) conferem a tabela nova: o isolamento, o gatilho do negócio suspenso e as relações.

### Roteiro no navegador

Feito em build de produção. Foram **28 verificações**, todas aprovadas:

1. **Venda** com PIX de R$ 60,00 combinado para daqui a 9 dias, Débito de R$ 30,00 e Dinheiro de R$ 10,00 recebido agora.
2. **Conta do PIX:**
   - a seção "Mudar vencimento" aparece, sem o texto do cartão. O campo vem com o vencimento atual e vai do dia da venda a 12 meses depois;
   - a data antes da venda é recusada com "Use uma data entre o dia da venda (…) e 12 meses depois", e a mesma data, com "Escolha uma data diferente do vencimento atual.". Nada é gravado;
   - a mudança para daqui a 14 dias mostra "Vencimento mudado para …", e a conta e a parcela passam a vencer na nova data;
   - o detalhe mostra "Vencimento mudado de … para … em … por Dono Exemplo", e o registro guarda a data anterior, a nova e quem mudou;
   - uma segunda mudança aparece depois da primeira, e o detalhe da venda mostra a nova data de recebimento.
3. **Conta do Débito:** avisa que a conta do cartão é recebida sozinha na nova data. Adiada, a conferência de hoje não a recebe.
4. **Sem a seção:** a conta quitada (o Dinheiro recebido agora) e a conta manual.
5. **Quem vê o Financeiro, mas não edita:** vê o histórico, mas não o "Mudar vencimento".
6. **Telas:** a conta em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal e sem violações no axe.

| Captura | O que mostra |
|---|---|
| [`s29c_01_conta_pix_1440_claro.png`](s29c_01_conta_pix_1440_claro.png) | A conta do PIX com a mudança no histórico e a seção "Mudar vencimento" |
| [`s29c_02_conta_390_claro.png`](s29c_02_conta_390_claro.png) | A mesma conta, depois de duas mudanças, no celular |
| [`s29c_02_conta_390_escuro.png`](s29c_02_conta_390_escuro.png) | O mesmo, no tema escuro |
| [`s29c_02_conta_768_escuro.png`](s29c_02_conta_768_escuro.png) | Em 768 px, no tema escuro |
| [`s29c_02_conta_1440_escuro.png`](s29c_02_conta_1440_escuro.png) | Em 1440 px, no tema escuro |

## Homologação da etapa 3a (03/12/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #182), em 03/12/2026, no negócio de teste, com o Dono. As capturas estão em [`homologacao/`](homologacao), na ordem dos passos. Os nomes do Dono e das clientes foram cobertos: no menu, no "por …" do histórico e das vendas, no cliente das contas e nos seletores. O nome do negócio e os dos produtos ficaram visíveis, porque o negócio é de teste. Nas capturas de página inteira, o menu lateral aparece cortado, como nas homologações anteriores.

| Passo | Resultado | Captura |
|---|---|---|
| **Venda nº 16**, no PIX, com "Recebimento em" 07/12/2026: "A receber: R$ 70,00" | ✅ | [`t11e3a_01`](homologacao/t11e3a_01_venda_pix.png) |
| Na conta do PIX, uma data antes da venda é recusada com "Use uma data entre o dia da venda (03/12/2026) e 12 meses depois" | ✅ | [`t11e3a_02`](homologacao/t11e3a_02_data_antes_da_venda_recusada.png) |
| Depois de duas mudanças (para 03/12 e de volta para 07/12), a mesma data é recusada com "Escolha uma data diferente do vencimento atual." | ✅ | [`t11e3a_03`](homologacao/t11e3a_03_mesma_data_recusada.png) |
| A nova data, 04/12/2026, é aceita: "Vencimento mudado para 04/12/2026.", e o histórico mostra as três mudanças, com quem e quando | ✅ | [`t11e3a_04`](homologacao/t11e3a_04_nova_data_aceita.png) |
| O detalhe da venda nº 16 mostra a nova data de recebimento, 04/12/2026 | ✅ | [`t11e3a_05`](homologacao/t11e3a_05_venda_com_a_nova_data.png) |
| **Débito antecipado.** Venda nº 17, no Débito, com R$ 79,80 a receber em 04/12/2026 | ✅ | [`t11e3a_06`](homologacao/t11e3a_06_venda_debito_antecipado.png) |
| Com o vencimento antecipado para hoje, a conferência recebe a conta: R$ 77,41 em 03/12/2026, "Recebido automaticamente", com R$ 2,39 de desconto da taxa (3%) | ✅ | [`t11e3a_07`](homologacao/t11e3a_07_debito_antecipado_recebido.png) |
| **Débito adiado.** Venda nº 18, no Débito, com R$ 84,90 a receber em 04/12/2026 | ✅ | [`t11e3a_08`](homologacao/t11e3a_08_venda_debito_adiado.png) |
| O vencimento passa para 06/12/2026; a conta avisa que o cartão é recebido sozinho na nova data e continua a receber | ✅ | [`t11e3a_09`](homologacao/t11e3a_09_debito_adiado.png) |
| A conta já recebida (o Débito da venda nº 10) não tem o "Mudar vencimento" | ✅ | [`t11e3a_10`](homologacao/t11e3a_10_conta_recebida_sem_mudar_vencimento.png) |
| **Conta manual** a receber cadastrada: ela não tem o "Mudar vencimento" e continua editável por inteiro em "Corrigir a conta", enquanto não houver recebimento (SPEC-009) | ✅ | [`t11e3a_11`](homologacao/t11e3a_11_nova_conta_manual.png), [`t11e3a_12`](homologacao/t11e3a_12_conta_manual_sem_mudar_vencimento.png) |

O saldo confere: R$ 971,48 antes + R$ 77,41 do débito antecipado = R$ 1.048,89, com o "Hoje" em R$ 154,91 (R$ 77,50 da etapa 2 + R$ 77,41).

Sem divergência com a Spec nesta etapa. A equipe perguntou se a conta manual deveria ter o "Mudar vencimento". Não deve: a 5.5 (item 6) mantém a conta manual editável como na SPEC-009, e a equipe confirmou que fica assim. O débito adiado só é recebido sozinho na nova data, e isso está coberto pelos testes automáticos e pelo roteiro local da etapa. No recebimento das contas, a forma ainda vem em "Selecione…": a forma da venda preenchida entra na etapa 3b. Com isso, **a etapa 3a está homologada**.

**Observação (anterior à etapa):** a captura 7 é a mesma tela da mudança, logo depois de salvar o vencimento para hoje, sem navegar nem recarregar. A conta já aparece recebida, mas a faixa do caixa no topo ainda mostra o saldo de antes (R$ 971,48). Nas telas seguintes, ela mostra R$ 1.048,89.

O que acontece: ao salvar, a tela é montada de novo. A página roda a conferência, que recebe a conta, como manda a 5.5 (item 5). A faixa fica no layout, que é montado ao mesmo tempo que a página, e por isso leu o saldo antes do recebimento. O saldo gravado está certo. Só a faixa daquela tela fica para trás, até a próxima ação que salve algo ou até recarregar a página.

A causa vem da SPEC-009 e vale para qualquer conta recebida pela conferência enquanto a tela é montada. Na prática, quase só aparece ao antecipar para hoje o vencimento de um cartão. A rotina diária roda às 6h (Brasília) e recebe os cartões do dia antes do uso. A equipe decidiu em 03/12/2026, entre as propostas abaixo, pela **1 (corrigir)**:
1. corrigir num PR `fix/`, com o defeito reproduzido em teste antes: quando a nova data é hoje ou antes, a própria ação de "Mudar vencimento" roda a conferência logo depois de salvar, antes de a tela ser montada de novo. A conta continua sendo recebida pela conferência, como manda a 5.5 (item 5);
2. registrar como dívida técnica (descartada).

**Corrigida em 03/12/2026:** veja a [correção da faixa do caixa](#correção-da-faixa-do-caixa-03122026).

## Etapa 3b — situação de cada pagamento no detalhe da venda e forma preenchida no recebimento (03/12/2026)

Verificação em build de produção local, com os mesmos dados fictícios das etapas anteriores. Não há migração nova.

### Testes automatizados

As suítes completas passam: **786 testes de unidade e 540 de integração**, além do lint, dos tipos e do schema.

| # | Teste | Onde | Cobre |
|---|---|---|---|
| T01 | A situação de cada conta e os textos da 5.7: a receber até o vencimento, atrasada depois dele, recebida (data, valor e desconto), recebida em parte (com o atraso, quando venceu), cancelada; "Recebido na venda" | `test/unit/vendas.test.ts` | 5.7, CA-13 |
| T09 | O detalhe da venda traz a conta de cada parcela, com o desconto e o último recebimento válido; depois do estorno, a conta volta a ficar aberta, sem recebimento | `test/integracao/recebimento-das-vendas.test.ts` | 5.7 |
| T09 | A conta da venda traz a forma da venda, que vem preenchida no recebimento; a conta manual, não | `test/integracao/recebimento-das-vendas.test.ts` | 5.4, CA-01, CA-07 |

### Roteiro no navegador

Feito em build de produção. Foram **29 verificações**, todas aprovadas:

1. **Venda nº 1** (PIX combinado para daqui a 9 dias, Dinheiro recebido agora, Débito e Crédito em 2x), no detalhe:
   - PIX "A receber em …", Dinheiro "Recebido em …: R$ 10,00", Débito a receber amanhã e o Crédito por parcela ("Parcela 1/2 · A receber em …");
   - cada situação leva à conta;
   - "Registrar recebimento" aparece nas quatro contas abertas, e não no Dinheiro já recebido. O axe não aponta violações.
2. **Registrar recebimento:**
   - o botão leva ao recebimento da conta, com a forma da venda (PIX) já escolhida;
   - a forma pode ser trocada;
   - o recebimento parcial de R$ 20,00 é registrado, e a forma volta preenchida depois;
   - na conta do débito, vem "Cartão de débito";
   - o detalhe da venda passa a mostrar "Recebido em parte: R$ 20,00 de R$ 50,00".
3. **Venda com data de 5 dias atrás:** o PIX mostra "Atrasado desde …", com o selo "Atrasada", e o Débito, recebido no registro, "Recebido em …: R$ 49,00, com R$ 1,00 de desconto".
4. **Venda cancelada:** o PIX aparece "Cancelado", sem o botão. **Venda anterior à SPEC-029:** "Recebido na venda".
5. **Colaboradora**, sem o Financeiro: vê a situação de cada pagamento, sem as ligações e sem o botão.
6. **Telas:** o detalhe da venda em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal e sem violações no axe.

| Captura | O que mostra |
|---|---|
| [`s29d_01_detalhe_da_venda_1440_claro.png`](s29d_01_detalhe_da_venda_1440_claro.png) | A situação de cada pagamento da venda nº 1 e o "Registrar recebimento" nas contas abertas |
| [`s29d_02_forma_preenchida_1440_claro.png`](s29d_02_forma_preenchida_1440_claro.png) | O recebimento da conta do PIX, com a forma da venda já escolhida |
| [`s29d_03_venda_com_atraso_1440_claro.png`](s29d_03_venda_com_atraso_1440_claro.png) | A venda com data passada: o PIX atrasado e o Débito recebido com o desconto |
| [`s29d_04_detalhe_390_claro.png`](s29d_04_detalhe_390_claro.png) | O detalhe da venda nº 1 no celular, depois do recebimento parcial |
| [`s29d_04_detalhe_390_escuro.png`](s29d_04_detalhe_390_escuro.png) | O mesmo, no tema escuro |
| [`s29d_04_detalhe_768_escuro.png`](s29d_04_detalhe_768_escuro.png) | Em 768 px, no tema escuro |
| [`s29d_04_detalhe_1440_escuro.png`](s29d_04_detalhe_1440_escuro.png) | Em 1440 px, no tema escuro |

## Homologação da etapa 3b (03/12/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #183), em 03/12/2026, no negócio de teste, com o Dono e com um membro sem o Financeiro. As capturas estão em [`homologacao/`](homologacao), na ordem dos passos. Foram cobertos os nomes do Dono e do membro (no menu, no "por …" das vendas e nos recebimentos) e o da cliente (no cabeçalho das vendas, no cliente das contas e nas listas). O nome do negócio e os dos produtos ficaram visíveis.

| Passo | Resultado | Captura |
|---|---|---|
| **Venda nº 19**, com cinco formas (PIX, Transferência, Dinheiro recebido agora, Débito e Crédito em 2x): cada pagamento mostra a situação da 5.7 ("A receber em …", "Recebido em 03/12/2026: R$ 50,00", "Parcela 1/2 · A receber em 03/01/2027"), e o "Registrar recebimento" aparece só nas contas abertas | ✅ | [`t11e3b_01`](homologacao/t11e3b_01_venda_com_cinco_formas.png) |
| No Financeiro, as seis contas da venda: em aberto, as cinco a receber; quitada, a do Dinheiro | ✅ | [`t11e3b_02`](homologacao/t11e3b_02_contas_da_venda.png), [`t11e3b_03`](homologacao/t11e3b_03_contas_em_aberto.png), [`t11e3b_04`](homologacao/t11e3b_04_conta_recebida_na_venda.png) |
| Cada situação leva à conta: PIX, Transferência, Dinheiro (já recebida, sem o formulário), Débito e as parcelas 1/2 e 2/2 | ✅ | [`t11e3b_05`](homologacao/t11e3b_05_conta_do_pix.png), [`t11e3b_06`](homologacao/t11e3b_06_conta_da_transferencia.png), [`t11e3b_07`](homologacao/t11e3b_07_conta_do_dinheiro.png), [`t11e3b_08`](homologacao/t11e3b_08_conta_do_debito.png), [`t11e3b_09`](homologacao/t11e3b_09_conta_da_parcela_1.png), [`t11e3b_10`](homologacao/t11e3b_10_conta_da_parcela_2.png) |
| No recebimento, a forma da venda vem escolhida: Pix, Transferência, Cartão de débito e Cartão de crédito. Nos cartões, vem também a taxa sugerida (3%): R$ 0,60 no Débito de R$ 20,00 e R$ 0,45 em cada parcela de R$ 15,00 | ✅ | [`t11e3b_05`](homologacao/t11e3b_05_conta_do_pix.png), [`t11e3b_06`](homologacao/t11e3b_06_conta_da_transferencia.png), [`t11e3b_08`](homologacao/t11e3b_08_conta_do_debito.png), [`t11e3b_09`](homologacao/t11e3b_09_conta_da_parcela_1.png), [`t11e3b_10`](homologacao/t11e3b_10_conta_da_parcela_2.png) |
| A forma pode ser trocada: a lista abre com o Pix escolhido e as outras formas | ✅ | [`t11e3b_11`](homologacao/t11e3b_11_forma_pode_ser_trocada.png) |
| Recebimento parcial de R$ 10,00 no PIX: "Recebimento registrado. Restam R$ 5,00.", a conta fica "Recebida em parte", e a forma volta preenchida | ✅ | [`t11e3b_12`](homologacao/t11e3b_12_pix_recebido_em_parte.png) |
| O detalhe da venda mostra "Recebido em parte: R$ 10,00 de R$ 15,00" (veja a observação do selo) | ✅ | [`t11e3b_13`](homologacao/t11e3b_13_venda_com_pix_em_parte.png) |
| **Venda nº 20**, com data de 27/11/2026, no PIX: "Atrasado desde 27/11/2026", com o selo "Atrasada" | ✅ | [`t11e3b_14`](homologacao/t11e3b_14_venda_com_pix_atrasado.png) |
| **Venda nº 21**, no PIX e no Dinheiro, sem "Recebido agora": os dois "A receber em 03/12/2026" | ✅ | [`t11e3b_15`](homologacao/t11e3b_15_venda_a_receber.png) |
| O PIX recebido com R$ 5,00 de desconto combinado, e o Dinheiro recebido: a venda mostra "Recebido em 03/12/2026: R$ 30,00, com R$ 5,00 de desconto" e "Recebido em 03/12/2026: R$ 35,00" | ✅ | [`t11e3b_16`](homologacao/t11e3b_16_pix_recebido_com_desconto.png), [`t11e3b_17`](homologacao/t11e3b_17_venda_recebida.png) |
| **Venda nº 5**, de 18/11/2026, anterior à SPEC-029: o PIX aparece "Recebido na venda" (CA-13) | ✅ | [`t11e3b_18`](homologacao/t11e3b_18_venda_anterior_a_spec.png) |
| **Membro sem o Financeiro:** vê a situação de cada pagamento, sem a ligação para a conta e sem o "Registrar recebimento" | ✅ | [`t11e3b_19`](homologacao/t11e3b_19_membro_sem_financeiro_venda_19.png), [`t11e3b_20`](homologacao/t11e3b_20_membro_sem_financeiro_venda_21.png) |

O saldo confere: R$ 1.048,89 do fim da etapa 3a + R$ 50,00 do Dinheiro da venda nº 19 + R$ 10,00 do PIX em parte + R$ 30,00 e R$ 35,00 da venda nº 21 = R$ 1.173,89. O "Hoje" vai de R$ 154,91 a R$ 279,91.

A situação "Cancelado" não entrou nesta homologação: está coberta pelos testes automáticos e pelo roteiro local da etapa. Os campos de data aparecem como mês/dia/ano porque o navegador da homologação estava em inglês; o campo de data segue o idioma do navegador. "12/03/2026", nas capturas, é 03/12/2026.

Sem divergência com a Spec nesta etapa. Com isso, **a etapa 3b está homologada**. Ficaram duas observações, decididas pela equipe em 03/12/2026:

**1. Selo da situação no detalhe da venda.** Na venda, "Recebida em parte" aparece num selo cinza, sem ícone ([`t11e3b_13`](homologacao/t11e3b_13_venda_com_pix_em_parte.png)). No Financeiro, a mesma situação usa o selo amarelo, com o ícone de atenção ([`t11e3b_12`](homologacao/t11e3b_12_pix_recebido_em_parte.png)). "A receber" também difere um pouco: cinza com ícone no Financeiro, com outro fundo e sem ícone na venda. A 5.7 define só os textos, então não é divergência com a Spec. Mas a mesma situação deve ter o mesmo selo nas duas telas, e a página da venda tinha uma tabela própria de selos, em vez de usar a do Financeiro. Propostas:
1. corrigir num PR `fix/`: o detalhe da venda passa a usar o mesmo selo das contas do Financeiro, com os mesmos tons e ícones;
2. manter como está (descartada).

A equipe escolheu a **1**.

**2. Juros no crédito parcelado.** A equipe perguntou como ficariam os juros nas parcelas do crédito. Hoje o crédito em Nx divide o valor da venda em parcelas iguais, sem juros. O único acréscimo do sistema é o do recebimento de uma conta (SPEC-028), digitado. A equipe decidiu deixar o assunto **fora da SPEC-029**, para pensar depois. Ele ficou registrado como a pendência 13 do [Mapa de Specs](../../../MAPA_DE_SPECS.md#pendências-abertas).

## Correção da faixa do caixa (03/12/2026)

Correção decidida pela equipe na [homologação da etapa 3a](#homologação-da-etapa-3a-03122026). Quando a nova data é hoje ou antes, a ação de "Mudar vencimento" roda a conferência logo depois de salvar. Assim a conta de cartão já sai recebida, e a faixa do caixa, montada junto com a página depois da ação, lê o saldo com o recebimento. A conta continua sendo recebida pela conferência, como manda a 5.5 (item 5); só o momento mudou. Uma falha nessa conferência não desfaz a mudança, que já foi salva: a conferência da página e a rotina diária completam o recebimento. Não há migração.

### Testes automatizados

O defeito foi reproduzido antes da correção: os dois primeiros testes abaixo falhavam, com a conta "ABERTA" quando a ação terminava. Depois da correção, as suítes completas passam: **786 testes de unidade e 544 de integração**, além do lint, dos tipos e do schema.

| Teste | Onde | Cobre |
|---|---|---|
| Com a nova data hoje, o débito já está recebido quando a ação termina (R$ 98,00, com a taxa de 2%), e o saldo já inclui o recebimento | `test/integracao/mudanca-de-vencimento.test.ts` | 5.5 (item 5), RN14 |
| Com a nova data antes de hoje (crédito de 47 dias atrás), a parcela é recebida já na ação, com a data do novo vencimento | `test/integracao/mudanca-de-vencimento.test.ts` | 5.5 (item 5) |
| Com a nova data depois de hoje, nada é recebido; o PIX antecipado para hoje continua a confirmar | `test/integracao/mudanca-de-vencimento.test.ts` | 5.5 (item 5), INV-004 |
| Uma falha na conferência não desfaz a mudança, e a conta é recebida na conferência seguinte | `test/integracao/mudanca-de-vencimento.test.ts` | 5.5 |
| T04 (ajustado): o crédito antecipado para hoje passa a ser recebido pela conferência da própria mudança, e a conferência seguinte não o recebe de novo | `test/integracao/mudanca-de-vencimento.test.ts` | 5.5 (item 5) |

### Roteiro no navegador

Feito em build de produção, com dados fictícios. O roteiro registra uma venda de R$ 100,00 no Débito, antecipa o vencimento para hoje no detalhe da conta e lê a faixa do caixa na mesma tela, sem navegar nem recarregar:
- **sem a correção:** a conta aparece "Recebida", com R$ 98,00, e a faixa continua com R$ 0,00;
- **com a correção:** a faixa mostra o saldo de R$ 98,00 e o "Hoje" de + R$ 98,00. O resultado se repetiu em três rodadas.

| Captura | O que mostra |
|---|---|
| [`s29e_01_faixa_sem_a_correcao_1440_claro.png`](s29e_01_faixa_sem_a_correcao_1440_claro.png) | Sem a correção: a conta recebida e a faixa com o saldo de antes |
| [`s29e_02_faixa_com_a_correcao_1440_claro.png`](s29e_02_faixa_com_a_correcao_1440_claro.png) | Com a correção: na mesma tela, a faixa com o saldo novo |

## Correção do selo da situação na venda (03/12/2026)

Correção decidida pela equipe na [homologação da etapa 3b](#homologação-da-etapa-3b-03122026) (proposta 1). O detalhe da venda tinha uma tabela própria de selos: "Recebida em parte" e "A receber" com outro tom, sem ícone, e a conta atrasada só com "Atrasada". Agora o detalhe da venda usa o mesmo selo das contas do Financeiro (`SeloDaConta`), com os mesmos tons e ícones. A conta atrasada mostra a situação e "Atrasada", como no Financeiro. A função `seloDaSituacao` traduz a situação da 5.7 para esse selo. Os textos da 5.7 não mudam, e não há migração.

### Testes automatizados

As suítes completas passam: **787 testes de unidade e 540 de integração**, além do lint, dos tipos e do schema.

| Teste | Onde | Cobre |
|---|---|---|
| Para a mesma conta, o selo da venda tem a mesma situação e o mesmo atraso que o Financeiro, em todas as combinações de situação (a receber, em parte, recebida, cancelada) e vencimento (antes, hoje, depois) | `test/unit/vendas.test.ts` | 5.7; SPEC-016 (selo de status) |

### Roteiro no navegador

Feito em build de produção, com dados fictícios. O roteiro cria três vendas: uma com PIX recebido em parte, Dinheiro, Débito e Crédito em 2x; uma de 5 dias atrás, com o PIX atrasado e a Transferência em parte e atrasada; e uma cancelada. Para cada uma das 8 contas, ele compara o selo do detalhe da venda com o selo da mesma conta no Financeiro (texto, tom e ícone):
- **sem a correção:** as 8 contas tinham selos diferentes. O defeito foi reproduzido antes;
- **com a correção:** as 8 contas têm o mesmo selo, passando por todas as situações. Também não há rolagem horizontal nem violações no axe em 390 e 1440 px, claro e escuro. São **22 verificações**, todas aprovadas.

| Captura | O que mostra |
|---|---|
| [`s29f_01_selo_sem_a_correcao_1440_claro.png`](s29f_01_selo_sem_a_correcao_1440_claro.png) | Sem a correção: "Recebida em parte" e "A receber" com outro tom e sem ícone |
| [`s29f_02_selo_com_a_correcao_1440_claro.png`](s29f_02_selo_com_a_correcao_1440_claro.png) | Com a correção: os selos do Financeiro, com o ícone |
| [`s29f_03_atrasada_sem_a_correcao_1440_claro.png`](s29f_03_atrasada_sem_a_correcao_1440_claro.png) | Sem a correção: a conta atrasada só com "Atrasada" |
| [`s29f_04_atrasada_com_a_correcao_1440_claro.png`](s29f_04_atrasada_com_a_correcao_1440_claro.png) | Com a correção: a situação e "Atrasada", como no Financeiro |
| [`s29f_05_atrasada_com_a_correcao_390_escuro.png`](s29f_05_atrasada_com_a_correcao_390_escuro.png) | O mesmo no celular, no tema escuro (a barra inferior fica fixa sobre a página) |

## Verificação das duas correções na homologação (03/12/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge dos PRs #185 e #187), em 03/12/2026, no negócio de teste, com o Dono. Foram cobertos o nome do Dono (no menu, no histórico do vencimento e no "por …" das vendas) e o da cliente. O nome do negócio e os dos produtos ficaram visíveis.

| Passo | Resultado | Captura |
|---|---|---|
| **[Correção da faixa do caixa](#correção-da-faixa-do-caixa-03122026).** Venda nº 22, no Débito, com R$ 70,00 a receber em 04/12/2026; a faixa mostra o saldo de R$ 1.173,89 e o "Hoje" de + R$ 279,91 | ✅ | [`t11fix_01`](homologacao/t11fix_01_faixa_antes_da_mudanca.png) |
| Com o vencimento mudado para hoje, a mesma tela, sem navegar nem recarregar, mostra a conta "Recebida": R$ 67,90, "Recebido automaticamente", com R$ 2,10 de taxa (3%). A faixa já mostra o saldo de R$ 1.241,79 e o "Hoje" de + R$ 347,81 | ✅ | [`t11fix_02`](homologacao/t11fix_02_faixa_depois_da_mudanca.png) |
| **[Correção do selo](#correção-do-selo-da-situação-na-venda-03122026).** Venda nº 20, com o PIX atrasado: "A receber", com o círculo, e "Atrasada", com a seta, como no Financeiro | ✅ | [`t11fix_03`](homologacao/t11fix_03_selo_conta_atrasada.png) |
| Venda nº 19: "Recebida em parte" em amarelo, com o ícone de atenção; "Recebida" em verde, com o ✓; e "A receber" com o círculo, como no Financeiro | ✅ | [`t11fix_04`](homologacao/t11fix_04_selo_recebida_em_parte.png) |

O saldo da faixa confere: R$ 1.173,89 + R$ 67,90 = R$ 1.241,79. Entre as capturas 2 e 3, o saldo passou a R$ 1.285,44 por outros recebimentos do negócio de teste, fora destas verificações.

Sem divergência. Com isso, **as duas correções estão homologadas**.

## Etapa 3c — aviso do valor não recebido no cancelamento e na troca (04/12/2026)

Verificação em build de produção local, com dados fictícios. Não há migração nova.

O que entrou (5.8 e 5.10, CA-12):
- a prévia do cancelamento traz o valor ainda não recebido em Dinheiro, Pix e Transferência: o restante das contas em aberto ou recebidas em parte. As contas dos cartões ficam de fora, porque a maquininha estorna;
- com esse valor, o aviso da 5.10 aparece na tela de cancelar, antes de "O que vai acontecer", e na tela de trocar, antes da frente de caixa;
- na tela de cancelar, "Parcelas do cartão canceladas" passou a se chamar "Contas em aberto canceladas". Desde a etapa 1, todas as contas em aberto da venda são canceladas, de qualquer forma (5.8), e o rótulo antigo falava só do cartão;
- **acessibilidade da troca (CA-16):** o roteiro achou uma violação anterior a esta Spec na tela de trocar. O resumo da troca tinha um parágrafo dentro do `<dl>` (axe: *definition-list*). O parágrafo saiu do `<dl>`, sem mudar o visual: o axe apontava a violação nas 5 verificações da troca e agora não aponta nenhuma.

O cancelamento em si não muda: as contas em aberto da venda ficam canceladas, e o reembolso e o crédito de troca saem só do recebido (INV-007, feito na etapa 1).

### Testes automatizados

As suítes completas passam: **788 testes de unidade e 547 de integração**, além do lint, dos tipos e do schema.

| # | Teste | Onde | Cobre |
|---|---|---|---|
| T01 | O valor não recebido soma só o Dinheiro, o Pix e a Transferência, sem os cartões; o aviso traz o texto da 5.10 | `test/unit/vendas.test.ts` | 5.8, 5.10, CA-12 |
| T05 | CA-12: a prévia mostra os R$ 100,00 do Pix não recebidos; o reembolso e o crédito de troca (R$ 50,00) saem só do recebido | `test/integracao/recebimento-das-vendas.test.ts` | CA-12, INV-007 |
| T05 | Entram o restante do Pix recebido em parte e a Transferência; o débito e as parcelas do crédito ficam de fora | `test/integracao/recebimento-das-vendas.test.ts` | 5.8 |
| T05 | Sem valor não recebido nas três formas (só cartões, ou tudo recebido), o valor do aviso é zero | `test/integracao/recebimento-das-vendas.test.ts` | 5.8 |

### Roteiro no navegador

Feito em build de produção. Foram **33 verificações**, todas aprovadas:

1. **Venda nº 1 (CA-12)**, de R$ 150,00, com R$ 50,00 em Dinheiro recebido agora e R$ 100,00 no Pix:
   - o cancelamento mostra o aviso com os R$ 100,00, antes de "O que vai acontecer" e das opções;
   - a conta do Pix aparece entre as "Contas em aberto canceladas", e a devolução é só dos R$ 50,00;
   - a troca mostra o mesmo aviso, e o crédito usa até os R$ 50,00 recebidos;
   - ao cancelar, a conta do Pix fica cancelada, e o reembolso é de R$ 50,00.
2. **Venda nº 2**, só com Débito e Crédito em 2x: sem o aviso, no cancelamento e na troca; as três contas continuam entre as canceladas.
3. **Venda nº 3**, com Pix de R$ 100,00 (R$ 30,00 recebidos) e Transferência de R$ 50,00: o aviso mostra R$ 120,00, e a devolução é só dos R$ 30,00.
4. **Telas:** cancelamento e troca em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal e sem violações no axe.

| Captura | O que mostra |
|---|---|
| [`s29g_01_cancelamento_com_aviso_1440_claro.png`](s29g_01_cancelamento_com_aviso_1440_claro.png) | CA-12: o aviso dos R$ 100,00 não recebidos, antes de "O que vai acontecer" |
| [`s29g_02_troca_com_aviso_1440_claro.png`](s29g_02_troca_com_aviso_1440_claro.png) | A troca da mesma venda, com o aviso |
| [`s29g_03_cancelamento_so_cartoes_1440_claro.png`](s29g_03_cancelamento_so_cartoes_1440_claro.png) | A venda só com cartões: sem o aviso |
| [`s29g_04_cancelamento_pix_em_parte_1440_claro.png`](s29g_04_cancelamento_pix_em_parte_1440_claro.png) | O Pix recebido em parte e a Transferência: o aviso com R$ 120,00 |
| [`s29g_05_cancelamento_390_claro.png`](s29g_05_cancelamento_390_claro.png) | O cancelamento no celular |
| [`s29g_05_cancelamento_390_escuro.png`](s29g_05_cancelamento_390_escuro.png) | O mesmo, no tema escuro |
| [`s29g_05_cancelamento_768_escuro.png`](s29g_05_cancelamento_768_escuro.png) | Em 768 px, no tema escuro |
| [`s29g_05_cancelamento_1440_escuro.png`](s29g_05_cancelamento_1440_escuro.png) | Em 1440 px, no tema escuro |

## Homologação da etapa 3c (04/12/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #189), em 04/12/2026, no negócio de teste, com o Dono. As capturas estão em [`homologacao/`](homologacao), na ordem dos passos. O nome do Dono foi coberto no menu, no "por …" das vendas e no quadro do cancelamento. O nome do negócio e os dos produtos ficaram visíveis.

| Passo | Resultado | Captura |
|---|---|---|
| **Venda nº 24 (CA-12)**, de R$ 150,00, com R$ 50,00 em Dinheiro recebido agora e R$ 100,00 no PIX a receber: "A receber: R$ 100,00" | ✅ | [`t11e3c_01`](homologacao/t11e3c_01_venda_dinheiro_e_pix.png), [`t11e3c_02`](homologacao/t11e3c_02_venda_registrada.png) |
| No cancelamento, o aviso da 5.10: "R$ 100,00 desta venda ainda não teve o recebimento confirmado…", antes de "O que vai acontecer". A conta do PIX está entre as "Contas em aberto canceladas", e a devolução é de R$ 50,00 | ✅ | [`t11e3c_03`](homologacao/t11e3c_03_cancelamento_com_aviso.png) |
| Na troca, o mesmo aviso; "Já recebido na venda original: R$ 50,00" | ✅ | [`t11e3c_04`](homologacao/t11e3c_04_troca_com_aviso.png) |
| Troca por 2 unidades de R$ 25,00: o crédito de troca é de R$ 50,00, "Coberto pelo crédito de troca.", sem nada a pagar nem a devolver | ✅ | [`t11e3c_05`](homologacao/t11e3c_05_troca_coberta_pelo_credito.png) |
| **Venda nº 25**, a da troca, paga com "Crédito de troca", que não entra de novo no caixa | ✅ | [`t11e3c_06`](homologacao/t11e3c_06_venda_de_troca.png) |
| A venda nº 24 fica cancelada: o Dinheiro continua recebido, o PIX aparece "Cancelado", o reembolso é "Nenhum", e ela foi trocada pela venda nº 25 | ✅ | [`t11e3c_07`](homologacao/t11e3c_07_venda_trocada_cancelada.png) |
| **Venda nº 26**, só no Crédito em 2x (R$ 119,90): no cancelamento, sem o aviso, com as 2 parcelas entre as contas canceladas e nada a devolver | ✅ | [`t11e3c_08`](homologacao/t11e3c_08_venda_no_credito.png), [`t11e3c_09`](homologacao/t11e3c_09_venda_no_credito_registrada.png), [`t11e3c_10`](homologacao/t11e3c_10_cancelamento_sem_aviso.png) |

O saldo confere: R$ 1.304,84 + R$ 50,00 do Dinheiro da venda nº 24 = R$ 1.354,84. A troca não mexe no caixa: o crédito de R$ 50,00 é o que já estava nele, e não há reembolso. Os campos de data aparecem como mês/dia/ano porque o navegador da homologação estava em inglês.

Sem divergência com a Spec nesta etapa. Com isso, **a etapa 3c está homologada**.

**Pergunta da equipe: editar o preço e os materiais na troca.** Na tela da troca, os itens não têm "Editar preço" nem "Editar materiais", como na venda comum. É assim por decisão da [SPEC-017](../../SPEC-017.md) (OPEN-008): a nova venda da troca usa o preço e os materiais do catálogo, e o servidor recusa ajustes no carrinho da troca. Quando os itens não fecham com o crédito, o sistema acerta a diferença:
- itens abaixo do crédito: a diferença é devolvida ao cliente ("A devolver");
- itens acima do crédito, até o valor da venda original: o cliente paga a diferença ("Pagamento da diferença");
- acima do valor da venda original: a troca é recusada (SPEC-011), e o resto vira outra venda.

Permitir esses ajustes na troca seria uma mudança da SPEC-017, fora da SPEC-029.

## Etapa 4 — roteiro final e documentos (04/12/2026)

A última etapa da implementação. Não muda o código: traz o roteiro final de ponta a ponta (T09 e T10), a medição de desempenho (RNF06), os documentos de modelagem e o roteiro da homologação final (T11).

### Testes automatizados

As suítes completas, na DEVELOP com as etapas 1 a 3c e as correções dos PRs #185 e #187: **788 testes unitários e 547 de integração**, além de lint e tipos. Os testes T01 a T08 das etapas anteriores estão nas seções acima.

**Desempenho (RNF06):** a medição foi feita num banco à parte, com as regras de gravação de verdade. A base tinha 2.508 vendas dos últimos 90 dias, com 5.168 contas a receber de venda nas formas PIX, Transferência, Débito, Dinheiro e Crédito, abertas, quitadas e atrasadas. Cada caso rodou 4 vezes.
- **Lista de contas filtrada pela origem "Venda":** de 7 a 61 ms, para uma meta de até 1 s. Valeu para todas as contas, as em aberto, as atrasadas e com a forma PIX.
- **Registrar uma venda com 10 pagamentos, um deles no Crédito em 12x** (21 contas): de 60 a 89 ms, para uma meta de até 2 s.

### Roteiro final no navegador (T09 e T10)

Feito em build de produção, com a semente da etapa 1: o Studio Exemplo, com a taxa média da maquininha de 2,00%, o Dono Exemplo, a Colaboradora Exemplo, a Manicure (R$ 100,00) e o Esmalte Exemplo (R$ 50,00). O navegador estava em português, no horário de Brasília. Foram **90 verificações**, todas aprovadas:

1. **Pix a confirmar e a faixa do caixa (CA-01, CA-11):**
   - a venda nº 1, de R$ 100,00 no PIX sem "Recebido agora", cria a conta "Venda nº 1 — PIX", de R$ 100,00, vencendo hoje e em aberto;
   - o caixa e a faixa (saldo e "Hoje") não mudam;
   - no recebimento, a forma vem com Pix. A conta fica quitada, e o saldo e o "Hoje" da faixa sobem R$ 100,00.
2. **Dinheiro recebido agora (CA-02):** "Recebido agora" vem marcado. A conta nasce quitada, e o caixa ganha R$ 50,00 hoje, em Dinheiro, registrado pelo Dono.
3. **Data combinada e "Mudar vencimento" (CA-04, CA-08):**
   - a venda nº 3 tem R$ 50,00 no PIX com "Recebido agora" e R$ 50,00 no PIX com recebimento em 10/12/2026. Nascem duas contas: a primeira quitada e a segunda em aberto, vencendo em 10/12/2026;
   - no Painel, "Caixa nos próximos meses" traz os R$ 50,00 de entrada em dezembro;
   - a data antes do dia da venda é recusada com a mensagem da 5.10;
   - o vencimento muda para 15/12/2026 na conta e na parcela, e o detalhe mostra "Vencimento mudado de 10/12/2026 para 15/12/2026 em 04/12/2026 por Dono Exemplo";
   - a conta quitada não tem "Mudar vencimento".
4. **Débito com a taxa (CA-05):**
   - a venda nº 4, de R$ 100,00 no Débito, cria a conta vencendo amanhã, e o caixa não muda;
   - com o vencimento antecipado para hoje, a conferência recebe a conta: R$ 98,00 no caixa, desconto de R$ 2,00 com "Taxa da maquininha", forma Débito e "Recebido automaticamente";
   - a faixa da mesma tela já mostra o saldo novo (R$ 298,00).
5. **Pix vencido e Transferência (CA-06, CA-07):**
   - a venda nº 5, de 02/12/2026, tem R$ 50,00 no PIX e R$ 50,00 na Transferência;
   - o detalhe mostra a Transferência e o PIX "Atrasado desde 02/12/2026";
   - depois da conferência, o PIX continua em aberto e aparece entre as atrasadas;
   - no recebimento da Transferência, a forma vem com Transferência;
   - o gráfico "Como os clientes pagam" do Painel mostra a Transferência.
6. **Venda esquecida e mês encerrado (CA-09, CA-10):**
   - R$ 300,00 no Crédito em 3x, com a data de 18/10/2026 (47 dias atrás), mostram o diálogo "Registrar venda em outubro de 2026?";
   - com "Voltar", nada é gravado;
   - com "Registrar mesmo assim", a venda nº 6 fica com a data de 18/10/2026, e as parcelas vencem em 18/11/2026, 18/12/2026 e 18/01/2027;
   - a primeira, já vencida, é recebida no registro, com a data de 18/11/2026: R$ 98,00 no caixa e R$ 2,00 de taxa;
   - uma data de 91 dias atrás é recusada com "Use uma data entre hoje e 90 dias atrás", e nada é gravado.
7. **Cancelamento e troca (CA-12):**
   - a venda nº 7, de R$ 150,00, tem R$ 50,00 em Dinheiro recebido e R$ 100,00 no PIX ainda não recebido;
   - o cancelamento mostra o aviso dos R$ 100,00 e devolve só os R$ 50,00 já recebidos;
   - a troca mostra o mesmo aviso, e o crédito usa até R$ 50,00;
   - cancelada a venda, a conta do PIX fica cancelada, e o reembolso é de R$ 50,00.
8. **Venda anterior à Spec (CA-13):** uma venda no PIX gravada como antes da SPEC-029, sem conta, mostra "Recebido na venda".
9. **Colaboradora (CA-03, CA-08):**
   - com o papel padrão, ela não vê "Recebido agora". A conta do Dinheiro da venda nº 8 nasce em aberto, e o caixa não muda;
   - com o Financeiro só para ver (permissões personalizadas), ela vê o histórico das mudanças, mas não vê "Mudar vencimento" nem o recebimento;
   - no detalhe da venda, ela não vê "Registrar recebimento".

**Telas (T10, CA-16):** nova venda com quatro formas, diálogo do mês encerrado, detalhe da venda, cancelamento com o aviso e "Mudar vencimento", em 390, 768 e 1440 px, claro e escuro. Nas 30 combinações, o axe não encontrou violações. Nas 24 páginas (o diálogo fica de fora), não há rolagem horizontal. As capturas mostram a página inteira, com a janela do tamanho da página, para o menu fixo ficar no lugar.

Ficaram nos testes de integração das etapas anteriores:
- o pedido forjado com "Recebido agora" (CA-03, T02);
- o débito recebido pela conferência do dia seguinte e com a taxa zero (CA-05, T03);
- a baixa de estoque na data da venda (CA-09, T03);
- o faturamento e o RBT12 da venda num mês encerrado e da venda não recebida (CA-10, CA-14, T06);
- o modo suporte e o negócio suspenso (CA-15, T07).

| Captura | O que mostra |
|---|---|
| [`s29h_01_nova_venda_1440_claro.png`](s29h_01_nova_venda_1440_claro.png) | Nova venda com Dinheiro recebido agora, PIX com data combinada, Transferência e Crédito em 2x |
| [`s29h_01_nova_venda_390_escuro.png`](s29h_01_nova_venda_390_escuro.png) | A mesma tela no celular, no tema escuro |
| [`s29h_02_dialogo_1440_claro.png`](s29h_02_dialogo_1440_claro.png) | O diálogo "Registrar venda em outubro de 2026?" |
| [`s29h_02_dialogo_390_escuro.png`](s29h_02_dialogo_390_escuro.png) | O diálogo no celular, no tema escuro |
| [`s29h_03_detalhe_da_venda_1440_escuro.png`](s29h_03_detalhe_da_venda_1440_escuro.png) | A venda nº 3: um PIX recebido e outro a receber em 15/12/2026 |
| [`s29h_03_detalhe_da_venda_390_claro.png`](s29h_03_detalhe_da_venda_390_claro.png) | O mesmo detalhe no celular |
| [`s29h_04_cancelamento_390_claro.png`](s29h_04_cancelamento_390_claro.png) | O cancelamento da venda nº 5, com o aviso dos R$ 100,00 não recebidos |
| [`s29h_04_cancelamento_768_escuro.png`](s29h_04_cancelamento_768_escuro.png) | O mesmo cancelamento em 768 px, no tema escuro |
| [`s29h_05_mudar_vencimento_1440_claro.png`](s29h_05_mudar_vencimento_1440_claro.png) | A conta do PIX da venda nº 3, com a forma Pix no recebimento, o histórico e "Mudar vencimento" |
| [`s29h_05_mudar_vencimento_768_escuro.png`](s29h_05_mudar_vencimento_768_escuro.png) | A mesma conta em 768 px, no tema escuro |

### Documentos

- **Modelo lógico** (`docs/dominio_fluxogramas/MODELO_LOGICO_BANCO.md`):
  - a forma `TRANSFERENCIA` no pagamento;
  - a tabela `MUDANCA_VENCIMENTO`, ligada ao negócio, à conta e a quem mudou;
  - a parcela de toda forma e a ligação da venda com o caixa só pelo reembolso;
  - duas decisões de modelagem novas e duas atualizadas.

  A imagem exportada (`docs/img/modelo_logico_bd.png`) foi regerada em 09/12/2026, até a SPEC-029. O Mermaid CLI só rodou depois da autorização da equipe. O PNG direto do Mermaid CLI saiu em branco da metade para baixo, porque nesse tamanho o Chromium headless não pinta a imagem inteira de uma vez. A imagem de 29/11/2026 (DT-03) também estava cortada: faltavam o fim da `CONTA_PAGAR_RECEBER` e a `LANCAMENTO_FINANCEIRO`. A nova foi feita a partir do SVG do Mermaid CLI, capturado em faixas, e mostra o diagrama inteiro. O procedimento ficou no rodapé do documento, e a DT-03 registra o que aconteceu.
- **Modelo de domínio** (`MODELO_DOMINIO_E_JORNADAS.md`):
  - a forma Transferência, o "Recebido agora" e o vencimento de cada forma;
  - a classe `MudancaVencimento`, com as relações e as regras;
  - as notas do `Pagamento`, da `Parcela`, do `LancamentoFinanceiro` e da `Venda`;
  - na jornada do Dono, a data de recebimento, o aviso do mês encerrado, as contas a receber da venda e o "Mudar vencimento". Na do Colaborador, as contas a receber sem "Recebido agora".
- **Casos de uso** (`DIAGRAMA_CASO_DE_USO.md`): "Gerar Contas a Receber da Venda" no lugar de "Gerar Lançamento Financeiro", "Marcar Recebido Agora" e "Mudar Vencimento da Conta de Venda", com as permissões de cada papel, do suporte e do negócio suspenso.
- **Homologação final (T11):** o roteiro para a equipe está em [`homologacao.md`](homologacao.md). Ele traz vendas do negócio de teste: o Pix a confirmar, o Dinheiro recebido agora, o débito com a taxa, um pagamento com data combinada e uma venda esquecida do mês anterior.

**Divergência encontrada e resolvida: o diagrama de sequência do registro da venda.** O Diagrama 2 de `DIAGRAMAS_COMPORTAMENTAIS.md` ainda mostrava o fluxo anterior às SPEC-028 e SPEC-029:
- o lançamento imediato no caixa para Dinheiro, PIX e Débito;
- conta a receber só no Crédito;
- a taxa do cartão "não descontada no MVP".

No Diagrama 4 (cancelamento e troca), o pagamento do restante "gerava lançamento ou contas". A seção 8 da SPEC-029 não lista esse documento, mas os requisitos (RN09, RN10, RN11 e RN45) e o código já seguiam a regra nova. Propostas:
1. atualizar os dois diagramas para o fluxo das SPEC-028 e SPEC-029, num PR `docs/` (recomendada);
2. manter os diagramas como estão, com uma nota dizendo que descrevem o fluxo anterior à SPEC-028.

**Decisão da equipe (09/12/2026): proposta 1**, feita no mesmo PR da etapa 4:
- o Diagrama 2 passou a mostrar a data da venda e o diálogo do mês encerrado, as validações da SPEC-029, a conta a receber de toda forma, o "Recebido agora" e o cartão já vencido recebido no registro, com a taxa;
- o Diagrama 4 ganhou a prévia com o aviso do valor não recebido. O "Recebido" passou a somar os recebimentos das contas, e o pagamento do restante da troca gera as contas a receber.

A equipe também conferiu no PR que os blocos Mermaid dos documentos alterados desenham sem erro. Em 09/12/2026, os 10 blocos dos quatro documentos foram desenhados com o Mermaid CLI 11.4.2, também sem erro.

## Homologação final (T11) (14/12/2026)

Feita pela equipe no ambiente de homologação, no negócio de teste, com a taxa média da maquininha de 3%. As vendas foram feitas em 13/12/2026, e os débitos foram recebidos sozinhos em 14/12/2026. O roteiro, com o resultado de cada passo, está em [`homologacao.md`](homologacao.md).

**Antes:** saldo de R$ 1.437,19; "Hoje" com + R$ 0,00 e − R$ 0,00; RBT12 de R$ 6.415,80; faturamento médio mensal de R$ 534,65.

| Passo | O que a homologação mostrou | Resultado | Capturas |
|---|---|---|---|
| 1. Pix a confirmar (CA-01, CA-11) | Venda nº 27, de R$ 119,90 no PIX, sem "Recebido agora": "A receber: R$ 119,90", e o saldo continuou em R$ 1.437,19. "Registrar recebimento" abriu a conta com a forma Pix. Recebida, o saldo foi a R$ 1.557,09, e o "Hoje", a + R$ 119,90 | ✅ | [`1-1`](homologacao/t11_1-1_venda_no_pix.png), [`1-1`](homologacao/t11_1-1_venda_registrada_saldo_igual.png), [`1-2`](homologacao/t11_1-2_detalhe_da_venda.png), [`1-3`](homologacao/t11_1-3_recebimento_forma_pix.png), [`1-4`](homologacao/t11_1-4_recebida_saldo_atualizado.png) |
| 2. Dinheiro recebido agora (CA-02) | Venda nº 28, de R$ 80,00 em Dinheiro, com "Recebido agora" já marcado: a conta nasceu recebida, em 13/12/2026, na forma Dinheiro, pelo Dono. O saldo foi a R$ 1.637,09 | ✅ | [`2-1`](homologacao/t11_2-1_venda_dinheiro_recebido_agora.png), [`2-2`](homologacao/t11_2-2_venda_registrada_saldo_atualizado.png), [`2-3`](homologacao/t11_2-3_conta_recebida.png) |
| 3. Débito com a taxa (CA-05) | Venda nº 29, de R$ 89,80 no Débito: o texto do cartão com a taxa (3%) e "A receber em 14/12/2026", sem mudar o caixa. Em 14/12, a conta foi recebida sozinha: R$ 87,11 no caixa, desconto de R$ 2,69 com "Taxa da maquininha", cartão de débito e "Recebido automaticamente". O débito da venda nº 33 (passo 6) também: R$ 48,50, com R$ 1,50 de taxa | ✅ | [`3-1`](homologacao/t11_3-1_venda_no_debito.png), [`3-1`](homologacao/t11_3-1_debito_a_receber_amanha.png), [`3-2`](homologacao/t11_3-2_debito_recebido_com_taxa.png), [`3-2`](homologacao/t11_3-2_debito_da_venda_33_recebido.png) |
| 4. Data combinada e "Mudar vencimento" (CA-04, CA-07, CA-08) | Venda nº 30, de R$ 119,80: R$ 79,80 no PIX com "Recebido agora" e R$ 40,00 na Transferência para 16/12/2026. "A receber: R$ 40,00", e o saldo foi a R$ 1.716,89. No Painel, "Caixa nos próximos meses" traz a entrada em dezembro. O vencimento mudou de 16/12 para 18/12/2026, com o histórico, e o recebimento veio com a forma Transferência | ✅ | [`4-1`](homologacao/t11_4-1_venda_pix_e_transferencia.png), [`4-1`](homologacao/t11_4-1_venda_registrada.png), [`4-2`](homologacao/t11_4-2_painel_caixa_nos_proximos_meses.png), [`4-3`](homologacao/t11_4-3_vencimento_mudado.png) |
| 5. Venda esquecida do mês anterior (CA-09, CA-10) | Crédito em 3x de R$ 115,00 com a data de 03/11/2026: o diálogo "Registrar venda em novembro de 2026?". Com "Voltar", a venda continuou na tela, sem gravar. Com "Registrar mesmo assim", a venda nº 32 ficou com a data de 03/11/2026. A parcela 1/3 (R$ 38,34), vencida em 03/12, saiu recebida no registro, na data de 03/12/2026: R$ 37,19, com R$ 1,15 de taxa. As outras vencem em 03/01 e 03/02/2027. O saldo foi a R$ 1.754,08, e o "Hoje" não mudou. A venda aparece em novembro, e o RBT12 subiu (abaixo) | ✅ | [`5-1`](homologacao/t11_5-1_dialogo_mes_encerrado.png), [`5-2`](homologacao/t11_5-2_depois_de_voltar.png), [`5-3`](homologacao/t11_5-3_venda_32_registrada.png), [`5-3`](homologacao/t11_5-3_parcela_1_recebida_com_taxa.png), [`5-4`](homologacao/t11_5-4_vendas_de_novembro.png), [`5-5`](homologacao/t11_5-5_calculadora_rbt12.png), [`5-6`](homologacao/t11_5-6_vendas_de_hoje.png) |
| 6. No celular (CA-16) | Num iPhone 16: a Nova venda com duas formas, a venda nº 33 (R$ 100,00 no PIX com "Recebido agora" e R$ 50,00 no Débito) e o "Mudar vencimento" da parcela 2/3 da venda nº 32, com a taxa sugerida no recebimento. Nada corta nem rola para o lado | ✅ | [`6-1`](homologacao/t11_6-1_nova_venda_no_celular.png), [`6-1`](homologacao/t11_6-1_venda_33_no_celular.png), [`6-1`](homologacao/t11_6-1_mudar_vencimento_no_celular.png) |

**O saldo confere:** R$ 1.437,19 + 119,90 + 80,00 + 79,80 + 37,19 + 100,00 = R$ 1.854,08 em 13/12. Com os débitos recebidos em 14/12 (R$ 87,11 + R$ 48,50), o saldo foi a R$ 1.989,69.

**RBT12.** Subiu de R$ 6.415,80 para R$ 7.105,80, e o faturamento médio mensal, de R$ 534,65 para R$ 592,15. O negócio de teste tem vendas em só 2 meses, e por isso o RBT12 é a média desses meses × 12 (RN21): os R$ 115,00 da venda nº 32 entram em novembro e contam 6 vezes (115,00 × 12 ÷ 2 = 690,00). A Calculadora mostra "média dos meses com histórico × 12 (2 meses)". As vendas de dezembro entram no RBT12 a partir de janeiro.

**Observações:**
- **Venda nº 31.** Foi registrada primeiro com a data de hoje, por engano, e a equipe a cancelou; a nº 32 é a certa. Como ficou em dezembro, no crédito e com a 1ª parcela em janeiro, nada tinha entrado no caixa, e ela não conta no faturamento. A lista de 13/12 mostra as 4 vendas (R$ 409,50) e 1 cancelada.
- **Datas.** Os campos de data aparecem como mês/dia/ano porque o navegador da homologação estava em inglês.
- **Capturas do celular.** São da página inteira, e por isso a barra do topo e a de navegação aparecem no meio. No aparelho, elas ficam fixas.

Nas capturas, foram cobertos o nome do Dono (no menu, no cabeçalho das vendas, nos recebimentos, no histórico do vencimento, na saudação do Painel e nas iniciais do celular), o "Registrada por" das listas e os nomes dos clientes. O nome do negócio e os dos produtos ficaram visíveis. Os nomes dos arquivos não repetem nenhum nome coberto.

Sem divergência com a Spec. **T11 aprovada; SPEC-029 concluída.**
