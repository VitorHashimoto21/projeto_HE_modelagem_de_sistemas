# Evidências — SPEC-027 (Compras de fornecedores integradas ao estoque e ao financeiro)

A SPEC-027 é implementada em etapas (seção 14 da Spec). Cada etapa registra aqui o que foi verificado. As etapas 1a (o banco) e 1b (regras e gravação) não mudaram telas; os testes delas estão nos PRs #154 e #155. A homologação final (T14) está no [fim deste arquivo](#homologação-final-t14-29112026).

## Etapa 1c — tela "Registrar compra" (26/11/2026)

Verificação em build de produção local (`next build` + `next start`), com Postgres e um Supabase Auth falso. Negócio de teste **HE Testing**, com dados fictícios: a fornecedora "Embalagens Exemplo Ltda", a Embalagem P (20 em estoque, custo R$ 1,00) e a Embalagem G (sem estoque, custo R$ 2,00), como no exemplo da seção 1 da Spec.

### Testes automatizados

| # | Teste | Onde | Resultado |
|---|---|---|---|
| CA-13 (parte) | Quem pode registrar: Estoque — criar e Financeiro — criar; o Colaborador padrão e o suporte não | `test/unit/compras.test.ts` | ✅ |
| T02 (parte) | Fluxo da tela: revisar devolve o resumo sem gravar; confirmar grava e diz quais custos mudaram | `test/integracao/compras.test.ts` | ✅ |
| CA-06, CA-14 (parte) | Mensagens da tela: compra ilegível, fornecedor, documento repetido e produto indisponível | idem | ✅ |
| OPEN-003 | Produtos da tela: só os físicos ativos, com o saldo e o custo | idem | ✅ |

**Suíte completa:** 746 testes unitários e 465 de integração, além de lint e tipos.

### Roteiro no navegador

50 verificações, todas aprovadas:
- **atalho:** o botão "Registrar compra" aparece no topo do Estoque para o Dono e abre a tela;
- **preenchimento:** a fornecedora, o nº 1234, a Embalagem P pela busca do nome e a G pelo código exato com Enter. Adicionar a P de novo leva à linha que já existe, sem repetir o produto. O total fica em R$ 220,00, a prazo em 1 parcela com o vencimento trocado para 28 dias;
- **resumo:** "+100 Embalagem P", com "Saldo: 20 → 120", e os três custos: médio R$ 1,17 (marcado), desta compra R$ 1,20 e atual R$ 1,00. A Embalagem G, sem saldo, mostra um só custo. A conta a pagar é de R$ 220,00. Revisar não grava nada e leva o foco ao resumo. Mudar um campo tira o resumo da tela até revisar de novo; voltando ao valor revisado, o resumo volta, sem tirar o foco do campo;
- **confirmação:** "Compra nº 1 registrada.", com "O custo de Embalagem P mudou. Revise o preço na Calculadora." e o link para a Calculadora do item. No banco: o estoque da P foi de 20 para 120 e o da G de 0 para 50, o custo da P passou a R$ 1,17, nasceu uma conta a pagar de R$ 220,00 ligada à compra, e o caixa não mudou;
- **Financeiro:** o filtro de origem "Compra" encontra a conta. O detalhe não tem editar, cancelar nem corrigir, e o "Registrar pagamento" continua lá;
- **documento repetido e sem nota:** o mesmo nº (com espaços) é recusado com a mensagem da seção 5.11. Marcando "Compra sem nota fiscal", à vista, a compra nº 2 é gravada sem o nº, com a conta vencendo na data da compra. "Registrar outra compra" começa do zero;
- **permissão:** um membro com Estoque — criar e sem Financeiro — criar não vê o botão no Estoque, e a tela leva a "Sem acesso";
- **telas** em 1440, 768 e 390 px, claro e escuro, sem rolagem horizontal; axe sem violações na tela vazia e com o resumo.

| Captura | O que mostra |
|---|---|
| [`s27c_01_estoque_1440_claro.png`](s27c_01_estoque_1440_claro.png) | O atalho "Registrar compra" no topo do Estoque |
| [`s27c_02_preenchida_390_claro.png`](s27c_02_preenchida_390_claro.png) | A compra preenchida no celular |
| [`s27c_03_resumo_1440_claro.png`](s27c_03_resumo_1440_claro.png) | O resumo com o saldo novo, os três custos e a conta a pagar |
| [`s27c_03_resumo_1440_escuro.png`](s27c_03_resumo_1440_escuro.png) | O mesmo resumo no tema escuro |
| [`s27c_03_resumo_390_claro.png`](s27c_03_resumo_390_claro.png) | O resumo no celular |
| [`s27c_04_registrada_1440_claro.png`](s27c_04_registrada_1440_claro.png) | "Compra nº 1 registrada." com o aviso do custo |
| [`s27c_04_registrada_390_escuro.png`](s27c_04_registrada_390_escuro.png) | A mesma confirmação no celular, tema escuro |
| [`s27c_05_contas_1440_claro.png`](s27c_05_contas_1440_claro.png) | A conta da compra no filtro de origem "Compra" |
| [`s27c_06_repetido_1440_claro.png`](s27c_06_repetido_1440_claro.png) | O documento repetido recusado |

## Etapa 1d — "Novo produto" sem sair da compra (26/11/2026)

Mesmo ambiente da etapa 1c.

### Testes automatizados

| # | Teste | Onde | Resultado |
|---|---|---|---|
| OPEN-003 | O produto novo é sempre físico, com o custo da linha, sem estoque e sem preço, com o início do histórico de custo; o resto do formulário é ignorado | `test/integracao/compras.test.ts` | ✅ |
| OPEN-003 | As regras do Catálogo valem: nome e código únicos, NCM obrigatório quando o negócio emite nota | idem | ✅ |

### Roteiro no navegador

21 verificações, todas aprovadas:
- **cadastro:** a busca por "Fita adesiva" não acha nada, e "Novo produto" abre o cadastro já com esse nome. Sem a categoria e o custo, aparecem as mensagens do Catálogo, que somem quando o campo é corrigido. Com a categoria, o custo de R$ 3,50 e o código "fita-1", "Cadastrar e adicionar" grava o produto (físico, custo R$ 3,50, código FITA-1, sem estoque), fecha o cadastro e adiciona a linha com o custo informado;
- **compra:** com 10 unidades, o resumo mostra "Saldo: 0 → 10" e um só custo (R$ 3,50). Depois de confirmar, o estoque da Fita adesiva é 10;
- **permissão:** um membro com Estoque e Financeiro — criar, mas sem Catálogo — criar, registra compras sem o botão "Novo produto";
- **telas** em 1440 e 390 px, claro e escuro, sem rolagem horizontal; axe sem violações com o cadastro aberto.

| Captura | O que mostra |
|---|---|
| [`s27d_01_novo_produto_1440_claro.png`](s27d_01_novo_produto_1440_claro.png) | O cadastro do produto novo dentro da compra |
| [`s27d_01_novo_produto_390_escuro.png`](s27d_01_novo_produto_390_escuro.png) | O mesmo cadastro no celular, tema escuro |
| [`s27d_02_linha_do_produto_novo_1440_claro.png`](s27d_02_linha_do_produto_novo_1440_claro.png) | O produto novo na compra, com o custo informado |


## Homologação da etapa 1 (27/11/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge dos PRs #154 a #157), com o Dono do negócio de teste que a equipe criou para apresentar o sistema ao professor, um salão de beleza fictício. É uma homologação parcial: a homologação completa (T14) fica para depois da etapa 4. As capturas estão em [`homologacao/`](homologacao). Os nomes das pessoas da equipe do negócio e o nome do fornecedor foram cobertos. O nome do negócio ficou visível, porque o negócio é de teste e não tem dado pessoal. Nas capturas de página inteira, o menu lateral aparece fora do lugar: é um efeito da ferramenta de captura, porque o menu fica fixo na tela.

| Passo | Resultado | Captura |
|---|---|---|
| Antes da compra: Máscara de Hidratação 250 g com 9 unidades | ✅ | [`t14e1_01_estoque_antes.png`](homologacao/t14e1_01_estoque_antes.png) |
| Compra nº 1 preenchida: fornecedor, nº 1234, 2 Máscaras a R$ 20,00 e o Condicionador, criado pelo "Novo produto" com R$ 45,00; a prazo, 1 parcela em 27/12/2026; total de R$ 85,00 | ✅ | [`t14e1_02_compra_preenchida.png`](homologacao/t14e1_02_compra_preenchida.png) |
| Resumo: "+2 Máscara", saldo 9 → 11, com os três custos (médio R$ 21,64, marcado; desta compra R$ 20,00; atual R$ 22,00). O Condicionador mostra saldo 0 → 1 e um só custo. A parcela de R$ 85,00 vence em 27/12/2026, e o aviso diz que o caixa não muda agora | ✅ | [`t14e1_03_resumo_custo_medio.png`](homologacao/t14e1_03_resumo_custo_medio.png) |
| A equipe escolheu o custo desta compra (R$ 20,00) para a Máscara | ✅ | [`t14e1_04_resumo_custo_desta_compra.png`](homologacao/t14e1_04_resumo_custo_desta_compra.png) |
| "Compra nº 1 registrada.", com o aviso de que o custo da Máscara mudou e o link da Calculadora | ✅ | [`t14e1_05_compra_registrada.png`](homologacao/t14e1_05_compra_registrada.png) |
| Calculadora da Máscara com o custo novo de R$ 20,00 | ✅ | [`t14e1_06_calculadora_custo_novo.png`](homologacao/t14e1_06_calculadora_custo_novo.png) |
| O mesmo fornecedor com o documento 1234 de novo: recusado, com a mensagem no aviso e no campo | ✅ | [`t14e1_07_documento_repetido.png`](homologacao/t14e1_07_documento_repetido.png) |
| Depois da compra: Máscara com 11 unidades; o Condicionador (código CONPHIL) com 1 | ✅ | [`t14e1_08_estoque_depois.png`](homologacao/t14e1_08_estoque_depois.png) |
| Contas a pagar com a origem "Compra": "Compra nº 1 — parcela 1/1", R$ 85,00, vence em 27/12/2026, com o fornecedor e o Doc. 1234 | ✅ | [`t14e1_09_conta_a_pagar_da_compra.png`](homologacao/t14e1_09_conta_a_pagar_da_compra.png) |
| O caixa não mudou com a compra a prazo: saldo de R$ 749,50, sem lançamento da compra | ✅ | [`t14e1_10_caixa_sem_mudanca.png`](homologacao/t14e1_10_caixa_sem_mudanca.png) |
| Compra nº 2, à vista, paga no Financeiro: o lançamento "Compra nº 2 — à vista" de −R$ 135,00 em 27/11/2026 leva o saldo de R$ 749,50 a R$ 614,50 | ✅ | [`t14e1_11_compra_a_vista_paga.png`](homologacao/t14e1_11_compra_a_vista_paga.png) |

Sem divergência com a Spec. A mensagem do documento repetido aparece no aviso do topo e no campo, como os erros de campo da Nova venda. O campo de data segue o idioma do navegador, como os outros campos de data do HE (decisão da equipe na SPEC-025).

## Etapa 2a — lista de compras (27/11/2026)

Verificação em build de produção local (`next build` + `next start`), com Postgres e um Supabase Auth falso. Negócio de teste **HE Testing**, com dados fictícios: as fornecedoras "Embalagens Exemplo Ltda" e "Papelaria Ficticia ME" e cinco compras gravadas direto no banco:
- a nº 1, a prazo, com uma das duas contas paga;
- a nº 2, à vista e paga;
- a nº 3, sem nota e a pagar;
- a nº 4, cancelada;
- a nº 5, a prazo em 3 parcelas, a pagar.

A Joana ficou com as permissões padrão do Colaborador.

### Testes automatizados

| # | Teste | Onde | Resultado |
|---|---|---|---|
| T05, CA-10 | Fornecedor e período filtrados; total de todas as páginas, sem as canceladas; mais recentes primeiro | `test/integracao/lista-de-compras.test.ts` | ✅ |
| T05 | Busca pelo nome (ou nome fantasia) do fornecedor, pelo nº do documento e pelo nº da compra | idem | ✅ |
| T05 | Situação das contas: a pagar, paga em parte e paga; a cancelada sem situação | idem | ✅ |
| T05 | Várias páginas (100 por página) e a página fora do intervalo | idem | ✅ |
| T05, CA-10 | Plano gratuito: compras anteriores ao histórico fora, com o aviso | idem | ✅ |
| 5.9 | Modo suporte: o nome do fornecedor mascarado e fora da busca | idem | ✅ |
| INV-010 | As compras de outro negócio ficam fora | idem | ✅ |
| CA-13, OPEN-007, OPEN-008 | Quem vê as compras; "Compras" logo abaixo de "Vendas" no menu; no suporte, só com o Estoque e o Financeiro liberados | `test/unit/lista-de-compras.test.ts` | ✅ |
| 5.6 | Filtros do endereço, nº da compra na busca e a situação das contas | idem | ✅ |

**Suíte completa:** 756 testes unitários e 475 de integração, além de lint e tipos.

### Roteiro no navegador

38 verificações, todas aprovadas:
- **menu:** "Compras" aparece logo abaixo de "Vendas" para o Dono e, no celular, no "Mais";
- **lista:** as cinco compras, das mais recentes para as mais antigas, com a data, a fornecedora, o "Doc. 1001" ou o "Sem nota", a condição com a situação das contas e a cancelada riscada. Os totais mostram 4 compras e R$ 750,00, com o aviso da cancelada fora dos totais;
- **filtros (CA-10):** a Embalagens Exemplo em outubro mostra as compras nº 2 e nº 1, com R$ 370,00. A busca acha pelo nome da fornecedora, pelo nº do documento ("a-77") e pelo nº da compra ("nº 4"). O botão "Canceladas" mantém a busca e mostra só a nº 4, que não soma. O período invertido mostra a mensagem e não filtra. Sem resultado, a tela oferece "Limpar filtros";
- **atalho:** "Registrar compra" no topo abre a tela de registrar;
- **permissão (CA-13):** a Colaboradora padrão não vê "Compras" no menu, e `/compras` leva a "Sem acesso";
- **plano gratuito:** com uma compra de junho de 2025, a lista mostra o aviso do plano, esconde essa compra e não a soma;
- **telas** em 1440, 768 e 390 px, claro e escuro, sem rolagem horizontal; axe sem violações.

| Captura | O que mostra |
|---|---|
| [`s27e_01_lista_1440_claro.png`](s27e_01_lista_1440_claro.png) | A lista com as cinco compras, os totais e o item "Compras" no menu |
| [`s27e_01_lista_1440_escuro.png`](s27e_01_lista_1440_escuro.png) | A mesma lista no tema escuro |
| [`s27e_01_lista_390_escuro.png`](s27e_01_lista_390_escuro.png) | A lista no celular, tema escuro |
| [`s27e_02_filtrada_1440_claro.png`](s27e_02_filtrada_1440_claro.png) | A Embalagens Exemplo em outubro, com o total do filtro |
| [`s27e_03_sem_resultado_390_claro.png`](s27e_03_sem_resultado_390_claro.png) | Nenhuma compra com a busca, no celular |
| [`s27e_04_plano_gratuito_1440_claro.png`](s27e_04_plano_gratuito_1440_claro.png) | O aviso do plano gratuito, sem a compra antiga |

## Homologação da etapa 2a (28/11/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #159), com o Dono do negócio de teste criado para a apresentação do sistema e as compras nº 1 e nº 2 registradas na homologação da etapa 1. As capturas estão em [`homologacao/`](homologacao). Os nomes do Dono e do fornecedor foram cobertos; o nome do negócio ficou visível, porque o negócio é de teste.

| Passo | Resultado | Captura |
|---|---|---|
| A lista com as duas compras, das mais recentes para as mais antigas: a nº 2, sem nota, à vista e paga (R$ 135,00), e a nº 1, Doc. 1234, a prazo e a pagar (R$ 85,00). Os totais: 2 compras, R$ 220,00 | ✅ | [`t14e2a_01_lista.png`](homologacao/t14e2a_01_lista.png) |
| Busca "1234" com o fornecedor e a data inicial: só a compra nº 1, com "1 Compra" e R$ 85,00 | ✅ | [`t14e2a_02_filtrada.png`](homologacao/t14e2a_02_filtrada.png) |
| "Canceladas": nenhuma compra cancelada, totais zerados e "Escolha outra situação acima." | ✅, com o defeito abaixo | [`t14e2a_03_canceladas.png`](homologacao/t14e2a_03_canceladas.png) |

**Defeito encontrado:** na terceira captura, o seletor mostra o fornecedor, mas a lista não está filtrada por ele. Não há "Limpar filtros", e a tela vazia é a da situação, não a dos filtros.

A causa: depois de "Limpar filtros", a página muda sem recarregar, e o seletor (ao contrário dos campos de texto) mantinha a escolha anterior. Assim, ele mostrava um filtro que não estava valendo, e um novo "Filtrar" voltaria a aplicá-lo. O mesmo acontecia nos seletores da lista de Contas desde a SPEC-026.

**Correção:** o formulário dos filtros recomeça sempre que os filtros do endereço mudam, como o filtro de categoria do Catálogo e do Estoque (SPEC-020).

| Verificação no navegador (build local) | Antes | Depois |
|---|---|---|
| Compras: filtrar pelo fornecedor e "Limpar filtros"; o seletor volta para "Todos" | ✗ (o fornecedor continuava escolhido) | ✅ |
| Compras: depois de limpar, "Canceladas" deixa o seletor em "Todos"; voltar no navegador mostra o fornecedor do endereço | — | ✅ |
| Contas: filtrar pelo fornecedor e "Limpar filtros"; o seletor volta para "Todos" | ✗ (o fornecedor continuava escolhido) | ✅ |
| Contas: trocar de "A pagar" para "A receber" deixa o seletor de cliente em "Todos" | — | ✅ |

O roteiro da etapa 2a foi rodado de novo depois da correção, e as 38 verificações continuaram aprovadas.

**Correção conferida na homologação (28/11/2026)**, depois do merge do PR #160: em Compras e em Contas, "Limpar filtros" volta o seletor para "Todos", e trocar de "A pagar" para "A receber" começa o cliente em "Todos".

## Etapa 2b — detalhe da compra (28/11/2026)

Verificação em build de produção local, com Postgres e um Supabase Auth falso. Negócio de teste **HE Testing**, com dados fictícios. A compra nº 1 foi registrada pela própria consulta do HE, como faz a tela:
- a Embalagem P (20 em estoque, custo R$ 1,00): 100 unidades a R$ 1,20;
- a Embalagem G (sem estoque): 50 unidades a R$ 2,00;
- frete de R$ 20,00 e desconto de R$ 10,00, num total de R$ 230,00;
- a prazo, com entrada de R$ 30,00 paga em Pix e 2 parcelas.

A Joana ficou com as permissões padrão do Colaborador.

### Testes automatizados

| # | Teste | Onde | Resultado |
|---|---|---|---|
| 5.6, CA-04 | O detalhe: dados, produtos com os custos (anterior, novo e a escolha), o custo com o rateio, as contas com os pagamentos, as entradas, quem registrou, o pago e o em aberto | `test/integracao/detalhe-da-compra.test.ts` | ✅ |
| 5.6 | A compra cancelada: quem cancelou, quando e o motivo, sem a situação das contas | idem | ✅ |
| 5.9 | Modo suporte: o fornecedor mascarado e sem o link do cadastro | idem | ✅ |
| RN42 | Fornecedor anonimizado: o nome anonimizado, sem o link | idem | ✅ |
| INV-010 | Compra inexistente, id inválido e compra de outro negócio: não encontrada | idem | ✅ |
| 5.9 | O detalhe entra no registro do suporte com o nº da compra | `test/unit/lista-de-compras.test.ts` | ✅ |

**Suíte completa:** 756 testes unitários e 480 de integração, além de lint e tipos.

### Roteiro no navegador

29 verificações, todas aprovadas:
- **da lista ao detalhe:** a linha "Compra nº 1" abre o detalhe, com a data, a fornecedora e o "Doc. NF 77" no cabeçalho;
- **produtos e custos (CA-04):**
  - cada produto mostra a quantidade, o custo unitário e o total, e o custo com o frete menos o desconto;
  - a Embalagem P passou de R$ 1,00 para o custo médio;
  - a Embalagem G, sem estoque antes, ficou com R$ 2,09, o custo da compra com o rateio;
  - o aviso leva à Calculadora de cada produto, porque o preço não muda sozinho;
- **contas:** a entrada aparece "Paga", com "Pago em …, R$ 30,00, pix", e as duas parcelas, "A pagar". Cada conta abre o detalhe no Financeiro;
- **entradas:** "+100, 20 → 120" e "+50, 0 → 50", cada uma com o link do produto no Estoque;
- **resumo, valores e registro:**
  - o resumo: R$ 230,00, "a prazo com entrada de R$ 30,00" e "Paga em parte";
  - os valores: produtos R$ 220,00, frete R$ 20,00, desconto − R$ 10,00, pago R$ 30,00 e em aberto R$ 200,00;
  - o registro: a fornecedora, com o link do cadastro, o documento, quem registrou e quando, e a observação;
- **"Ver a compra":** depois de registrar pela tela uma compra sem nota e à vista, o botão abre o detalhe da compra nº 2;
- **endereço e permissão:** uma compra inexistente dá "não encontrada" (404), e a Colaboradora padrão vai para "Sem acesso";
- **telas** em 1440, 768 e 390 px, claro e escuro, sem rolagem horizontal; axe sem violações.

O roteiro da etapa 2a também foi rodado de novo, com as linhas da lista abrindo o detalhe, e as 38 verificações continuaram aprovadas.

| Captura | O que mostra |
|---|---|
| [`s27f_01_detalhe_1440_claro.png`](s27f_01_detalhe_1440_claro.png) | O detalhe da compra nº 1: produtos e custos, contas, entradas, valores e registro |
| [`s27f_01_detalhe_1440_escuro.png`](s27f_01_detalhe_1440_escuro.png) | O mesmo detalhe no tema escuro |
| [`s27f_01_detalhe_390_claro.png`](s27f_01_detalhe_390_claro.png) | O detalhe no celular |
| [`s27f_02_a_vista_sem_nota_390_claro.png`](s27f_02_a_vista_sem_nota_390_claro.png) | A compra nº 2, sem nota e à vista, aberta pelo "Ver a compra" |

## Homologação da etapa 2b (28/11/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #161), com o Dono do negócio de teste. Foram usadas as compras nº 1 e nº 2 da etapa 1 e uma compra nova, a nº 3, de outro fornecedor, com frete. As capturas estão em [`homologacao/`](homologacao). Os nomes do Dono e dos fornecedores foram cobertos.

| Passo | Resultado | Captura |
|---|---|---|
| Compra nº 1, a prazo: o Condicionador (1 × R$ 45,00, custo sem mudança) e a Máscara (2 × R$ 20,00, custo de R$ 22,00 para R$ 20,00, o custo desta compra). Também a parcela 1/1 de R$ 85,00 a pagar, as entradas (0 → 1 e 9 → 11), os valores (pago R$ 0,00, em aberto R$ 85,00), o documento 1234, quem registrou e a observação. O aviso leva à Calculadora da Máscara | ✅ | [`t14e2b_01_compra_1_a_prazo.png`](homologacao/t14e2b_01_compra_1_a_prazo.png) |
| Compra nº 3, à vista, com frete de R$ 5,00: o rateio pelo valor de cada linha (R$ 46,88 e R$ 15,63 por unidade) e o custo mantido. Também a conta à vista de R$ 125,00 a pagar e as entradas (4 → 6 e 3 → 5). Sem aviso da Calculadora, porque nenhum custo mudou | ✅ | [`t14e2b_02_compra_3_com_frete.png`](homologacao/t14e2b_02_compra_3_com_frete.png) |
| Compra nº 2, sem nota fiscal e à vista: a conta paga, com "Pago em 27/11/2026, R$ 135,00, pix", o selo "Paga" e a entrada (1 → 4) | ✅ | [`t14e2b_03_compra_2_paga.png`](homologacao/t14e2b_03_compra_2_paga.png) |
| "Compra nº 3 registrada." com o botão "Ver a compra" | ✅ | [`t14e2b_04_ver_a_compra.png`](homologacao/t14e2b_04_ver_a_compra.png) |

Sem divergência com a Spec. O rateio do frete confere com a OPEN-005: R$ 5,00 divididos em proporção ao valor das linhas, R$ 90,00 e R$ 30,00, dão R$ 3,75 e R$ 1,25. Por unidade, são R$ 1,875 e R$ 0,625, arredondados ao centavo na tela.

## Etapa 2c — ligações com a compra (28/11/2026)

Mesmo ambiente e mesma compra nº 1 da etapa 2b: a Embalagem P e a G, com frete, desconto, entrada paga em Pix e 2 parcelas.

### Testes automatizados

| # | Teste | Onde | Resultado |
|---|---|---|---|
| CA-09 | O histórico do produto traz a compra (nº e id) na entrada da compra; as outras movimentações, não | `test/integracao/ligacoes-da-compra.test.ts` | ✅ |
| CA-09 | A conta da compra traz a compra na lista e no detalhe; a conta manual, não; o filtro de origem "Compra" a encontra | idem | ✅ |
| CA-09 | As compras do fornecedor, das mais recentes para as mais antigas, e o total comprado sem as canceladas; nada de outro fornecedor | idem | ✅ |
| 5.6, INV-010 | Até 50 compras, com a quantidade de todas; id inválido e outro negócio não trazem nada | idem | ✅ |

**Suíte completa:** 756 testes unitários e 484 de integração, além de lint e tipos.

### Roteiro no navegador

25 verificações, todas aprovadas:
- **Estoque:** o histórico da Embalagem P mostra "+100 Entrada — Compra nº 1, 20 → 120", e o nº da compra abre o detalhe dela;
- **contas:**
  - o detalhe da conta mostra a origem "Compra nº 1", com o link para a compra. Até a 2c, a origem dessas contas aparecia como "Manual";
  - o filtro de origem "Compra" encontra as contas da compra;
- **fornecedor:**
  - o detalhe da fornecedora mostra "Compras", com o total comprado (R$ 230,00, sem as canceladas) e a compra nº 1, que abre o detalhe;
  - "Registrar compra" abre a compra já com a fornecedora escolhida;
- **permissões:**
  - a Colaboradora padrão (Estoque, sem Financeiro) vê "Entrada — Compra nº 1" sem o link, porque não vê as compras;
  - um membro só com *Financeiro: ver* vê a origem "Compra nº 1" na conta, sem o link, e o fornecedor sem a seção "Compras" e sem o atalho;
- **telas** em 1440 e 390 px, claro e escuro, sem rolagem horizontal; axe sem violações no histórico do produto e no detalhe do fornecedor.

| Captura | O que mostra |
|---|---|
| [`s27g_01_historico_do_produto_1440_claro.png`](s27g_01_historico_do_produto_1440_claro.png) | "Entrada — Compra nº 1" no histórico da Embalagem P |
| [`s27g_02_conta_da_compra_1440_claro.png`](s27g_02_conta_da_compra_1440_claro.png) | A origem "Compra nº 1" no detalhe da conta |
| [`s27g_03_fornecedor_1440_claro.png`](s27g_03_fornecedor_1440_claro.png) | O fornecedor com as compras, o total comprado e o atalho "Registrar compra" |
| [`s27g_03_fornecedor_1440_escuro.png`](s27g_03_fornecedor_1440_escuro.png) | O mesmo detalhe no tema escuro |
| [`s27g_03_fornecedor_390_claro.png`](s27g_03_fornecedor_390_claro.png) | O detalhe do fornecedor no celular |

## Homologação da etapa 2c (28/11/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #163), com o Dono do negócio de teste e as compras nº 1 a nº 3. As capturas estão em [`homologacao/`](homologacao). Foram cobertos:
- o nome do Dono;
- os nomes dos fornecedores, também na observação de uma entrada antiga;
- o nome do contato, o e-mail e o CNPJ do cadastro do fornecedor.

| Passo | Resultado | Captura |
|---|---|---|
| "Registrar compra" no detalhe do fornecedor abre a compra com ele já escolhido | ✅ | [`t14e2c_01_registrar_compra_do_fornecedor.png`](homologacao/t14e2c_01_registrar_compra_do_fornecedor.png) |
| O histórico da Máscara de Hidratação mostra "+2 Entrada — Compra nº 1, 9 → 11", com o link. As movimentações antigas (a venda e a entrada manual) continuam iguais | ✅ | [`t14e2c_02_historico_do_produto.png`](homologacao/t14e2c_02_historico_do_produto.png) |
| A conta "Compra nº 1 — parcela 1/1" mostra a origem "Compra nº 1", com o link, e não mais "Manual" | ✅ | [`t14e2c_03_conta_da_compra.png`](homologacao/t14e2c_03_conta_da_compra.png) |
| O fornecedor das compras nº 1 e nº 2 mostra "Compras", com o total comprado de R$ 220,00 sem as canceladas, as duas compras e o atalho. As contas a pagar dele seguem iguais, inclusive uma conta manual | ✅ | [`t14e2c_04_fornecedor_das_compras_1_e_2.png`](homologacao/t14e2c_04_fornecedor_das_compras_1_e_2.png) |
| O fornecedor da compra nº 3 mostra a compra e o total de R$ 125,00 | ✅ | [`t14e2c_05_fornecedor_da_compra_3.png`](homologacao/t14e2c_05_fornecedor_da_compra_3.png) |

Sem divergência com a Spec. Com a homologação da 2c, a **etapa 2 está homologada** (lista, detalhe e ligações).

## Etapa 3a — correção do fornecedor e do documento (28/11/2026)

Mesmo ambiente da etapa 2b: a compra nº 1 da fornecedora "Embalagens Exemplo Ltda", com o documento NF 77, a entrada paga em Pix e 2 parcelas. Para a correção, a semente ganhou um segundo fornecedor fictício, "Papelaria Exemplo", com a compra nº 2 e o documento NF 80.

### Testes automatizados

| # | Teste | Onde | Resultado |
|---|---|---|---|
| CA-11 | Com a entrada quitada e uma parcela paga em parte, a correção troca o fornecedor e o nº na compra e nas três contas; a compra, os produtos, as contas, os pagamentos, o estoque e o custo ficam iguais | `test/integracao/correcao-da-compra.test.ts` | ✅ |
| 5.7 | Marcar e desmarcar "Compra sem nota fiscal": a compra e as contas ficam sem o nº e depois com o nº | idem | ✅ |
| INV-011 | A mesma regra do registro: sem diferença de espaços e maiúsculas, por fornecedor, só entre as não canceladas; a compra cancelada é corrigida sem prender o nº | idem | ✅ |
| INV-011 | Duas correções simultâneas para o mesmo nº do mesmo fornecedor: uma grava, a outra é recusada | idem | ✅ |
| 5.7 | Fornecedor novo de outro negócio ou excluído: recusado; o atual, mesmo excluído depois, continua aceito | idem | ✅ |
| INV-010 | Compra de outro negócio, inexistente ou com id inválido: não encontrada | idem | ✅ |
| CA-15, INV-009 | O suporte e o negócio suspenso não corrigem; nada muda | idem e `test/unit/correcoes.test.ts` (a ação fica fora da lista mesmo com o Estoque e o Financeiro em "ver e corrigir") | ✅ |
| 5.11 | As mensagens do formulário, do documento repetido e da compra não encontrada; a confirmação | `test/integracao/correcao-da-compra.test.ts` e `test/unit/compras.test.ts` | ✅ |
| OPEN-007 | Corrigir exige *Financeiro: editar*; o suporte nunca corrige | `test/unit/compras.test.ts` | ✅ |

**Suíte completa:** 761 testes unitários e 493 de integração, além de lint e tipos.

### Roteiro no navegador

25 verificações, todas aprovadas:
- **o formulário:** no fim do detalhe da compra, com o fornecedor e o nº atuais;
- **validação:** sem o nº, a mensagem aparece no campo, sem enviar. Com o nº "nf 80" da compra nº 2 da Papelaria, a tela mostra "Este fornecedor já tem a compra nº 2 com o documento NF 80. …", e o que foi digitado continua no formulário;
- **correção (CA-11):**
  - trocando para a Papelaria e o NF 78, o cabeçalho e o registro mostram os dados novos;
  - as três contas passam a ter o fornecedor e o nº novos, com os mesmos valores, pagamentos, situação e vencimentos;
  - o detalhe da conta mostra os dados corrigidos, e a compra passa para as compras da Papelaria;
- **sem nota fiscal:** marcada a caixa, o campo do nº some, e a compra e as contas ficam sem o nº. Depois, a compra volta para a Embalagens e o NF 77, sem mudar valores;
- **permissão:** um membro com *Estoque: ver* e *Financeiro: ver*, sem *Financeiro: editar*, vê a compra sem a seção da correção;
- **telas** em 1440 e 390 px, claro e escuro, sem rolagem horizontal; axe sem violações no detalhe com a correção.

| Captura | O que mostra |
|---|---|
| [`s27h_01_detalhe_com_correcao_1440_claro.png`](s27h_01_detalhe_com_correcao_1440_claro.png) | O detalhe da compra com a seção "Corrigir o fornecedor e o documento" no fim |
| [`s27h_01_detalhe_com_correcao_1440_escuro.png`](s27h_01_detalhe_com_correcao_1440_escuro.png) | O mesmo detalhe no tema escuro |
| [`s27h_01_detalhe_com_correcao_390_claro.png`](s27h_01_detalhe_com_correcao_390_claro.png) | O detalhe no celular, com a correção depois das entradas no estoque |
| [`s27h_02_documento_repetido_390_claro.png`](s27h_02_documento_repetido_390_claro.png) | O documento repetido recusado, com o que foi digitado |
| [`s27h_03_corrigida_1440_claro.png`](s27h_03_corrigida_1440_claro.png) | A compra corrigida para a Papelaria e o NF 78, com a confirmação |

## Homologação da etapa 3a (28/11/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #165), com o Dono do negócio de teste. A correção foi feita na compra nº 2, à vista e já paga, registrada sem nota fiscal e do mesmo fornecedor da compra nº 1. A compra passou para o fornecedor da compra nº 3, com o documento 3456. As capturas estão em [`homologacao/`](homologacao). Foram cobertos:
- o nome do Dono, no menu e em "Registrada";
- os nomes dos fornecedores, no cabeçalho, no registro, no formulário, na conta e na lista.

| Passo | Resultado | Captura |
|---|---|---|
| A compra nº 2 corrigida mostra "Fornecedor e documento corrigidos, na compra e nas contas dela.", com o fornecedor novo e o "Doc. 3456" no cabeçalho e no registro. O produto, o custo, a entrada no estoque, os valores e a conta à vista de R$ 135,00 paga em Pix continuam iguais | ✅ | [`t14e3a_01_compra_2_corrigida.png`](homologacao/t14e3a_01_compra_2_corrigida.png) |
| Nas contas a pagar quitadas, a conta "Compra nº 2 — à vista" mostra o fornecedor novo e o "Doc. 3456", ainda paga | ✅ | [`t14e3a_02_conta_corrigida.png`](homologacao/t14e3a_02_conta_corrigida.png) |
| A lista mostra a compra nº 2 com o fornecedor novo e o "Doc. 3456", à vista e paga. O total de R$ 345,00 das três compras não mudou | ✅ | [`t14e3a_03_lista_de_compras.png`](homologacao/t14e3a_03_lista_de_compras.png) |
| O nº 2345, da compra nº 3 do mesmo fornecedor, é recusado com "Este fornecedor já tem a compra nº 3 com o documento 2345. Confira o número ou cancele a compra anterior.", e a compra continua com o "Doc. 3456" | ✅ | [`t14e3a_04_documento_repetido_recusado.png`](homologacao/t14e3a_04_documento_repetido_recusado.png) |
| Com "Compra sem nota fiscal" marcada, o campo mostra "Sem nota", e o cabeçalho e o registro passam a "Sem nota fiscal" | ✅ | [`t14e3a_05_compra_2_sem_nota.png`](homologacao/t14e3a_05_compra_2_sem_nota.png) |

Sem divergência com a Spec. Na última captura, o menu lateral aparece mais abaixo. Isso vem da captura da página inteira: o menu fica fixo na tela enquanto a página rola. Na tela, ele não se desloca.

## Etapa 3b — cancelamento da compra (28/11/2026)

Mesmo ambiente da etapa 3a: a compra nº 1 da fornecedora "Embalagens Exemplo Ltda", com a Embalagem P e a G, o custo médio de cada uma, a entrada de R$ 30,00 paga em Pix e 2 parcelas.

### Testes automatizados

| # | Teste | Onde | Resultado |
|---|---|---|---|
| CA-12 | O estoque volta ao saldo de antes (120 → 20 e 50 → 0), as três contas ficam canceladas, o custo da Embalagem P volta de R$ 1,17 para R$ 1,00 com o registro no histórico, a compra fica cancelada (com quem, quando e o motivo) e sai do total. O caixa não muda | `test/integracao/cancelamento-da-compra.test.ts` | ✅ |
| 5.7 | Os pagamentos (um com desconto) são estornados no caixa, na data de cada pagamento, ligados à compra. As contas ficam sem o pago e o desconto | idem | ✅ |
| 5.7 | Um pagamento já estornado no Financeiro não é estornado de novo | idem | ✅ |
| 5.7 | O custo mudado no Catálogo depois da compra fica como está, e o detalhe avisa | idem | ✅ |
| CA-12, INV-008 | Sem saldo para a saída: recusado com o nome do produto, e nada muda | idem | ✅ |
| INV-008 | Já cancelada, ou dois cancelamentos ao mesmo tempo: só um acontece | idem | ✅ |
| CA-14 | Depois do cancelamento, o mesmo nº do documento é aceito de novo | idem | ✅ |
| 5.7 | Produto arquivado depois da compra: a saída acontece mesmo assim | idem | ✅ |
| RF20, RF88 | A saída do cancelamento fica fora do consumo do mínimo sugerido; o inventário de uma data passada não a vê | idem | ✅ |
| INV-010 | Compra de outro negócio, inexistente ou com id inválido: não encontrada | idem | ✅ |
| 5.7 | A prévia: o estoque que sai, as contas, os pagamentos a estornar e o custo que volta | idem | ✅ |
| CA-15, INV-009 | O suporte e o negócio suspenso não cancelam; nada muda | idem e `test/unit/correcoes.test.ts` (a ação fica fora da lista mesmo com o Estoque e o Financeiro em "ver e corrigir") | ✅ |
| 5.11 | O motivo obrigatório e com até 200 caracteres; as recusas com as mensagens da tela | idem e `test/unit/compras.test.ts` | ✅ |
| OPEN-007 | Cancelar exige *Estoque: excluir* e *Financeiro: excluir*; o suporte nunca cancela | `test/unit/compras.test.ts` | ✅ |

**Suíte completa:** 764 testes unitários e 507 de integração, além de lint, tipos e do schema conferido com a migração.

### Roteiro no navegador

40 verificações, todas aprovadas:
- **prévia:** "Cancelar compra" no detalhe abre a página do cancelamento. A página mostra:
  - o estoque que sai (−50 Embalagem G e −100 Embalagem P, com o saldo atual);
  - as três contas canceladas;
  - o pagamento da entrada estornado (R$ 30,00);
  - o custo que volta (Embalagem G de R$ 2,09 para R$ 2,00, Embalagem P de R$ 1,21 para R$ 1,00);
- **motivo e confirmação:** sem o motivo, a mensagem aparece no campo, sem abrir a confirmação. Com o motivo, a confirmação pergunta antes;
- **compra cancelada (CA-12):**
  - o detalhe mostra "Compra nº 1 cancelada.", o selo, quem cancelou, quando e o motivo, as saídas do estorno (120 → 20 e 50 → 0) e as contas canceladas, com o pagamento estornado;
  - o estoque e o custo voltam, e o caixa recebe de volta os R$ 30,00 da entrada;
  - o botão some, e a página de cancelar leva de volta ao detalhe;
- **ligações:** a lista mostra a cancelada fora do total, e o histórico da Embalagem P mostra "−100 Cancelamento da compra — Compra nº 1, 120 → 20";
- **compra nova (nº 3):** com o mesmo NF 77, aceita depois do cancelamento (CA-14). Depois, com o custo editado e o saldo menor que a quantidade (simulados no banco):
  - a página de cancelar mostra "Não dá para cancelar: o saldo de Embalagem P é menor que a quantidade da compra.", sem o formulário, e avisa que o custo não volta;
  - com o saldo de volta, o cancelamento acontece, e o detalhe avisa que o custo não voltou, com o link para o Catálogo;
- **permissão:** um membro com *Estoque: ver e excluir* e *Financeiro: ver*, sem *Financeiro: excluir*, não vê o botão, e a página de cancelar leva a Sem acesso;
- **telas** em 1440 e 390 px, claro e escuro, sem rolagem horizontal; axe sem violações na prévia e na compra cancelada.

| Captura | O que mostra |
|---|---|
| [`s27i_01_previa_1440_claro.png`](s27i_01_previa_1440_claro.png) | A prévia do cancelamento, com o motivo |
| [`s27i_01_previa_1440_escuro.png`](s27i_01_previa_1440_escuro.png) | A mesma prévia no tema escuro |
| [`s27i_01_previa_390_claro.png`](s27i_01_previa_390_claro.png) | A prévia no celular |
| [`s27i_02_confirmacao_1440_claro.png`](s27i_02_confirmacao_1440_claro.png) | A confirmação antes de cancelar |
| [`s27i_03_cancelada_1440_claro.png`](s27i_03_cancelada_1440_claro.png) | A compra cancelada: o selo, as contas canceladas, o pagamento estornado, as saídas e o cancelamento |
| [`s27i_03_cancelada_390_claro.png`](s27i_03_cancelada_390_claro.png) | A compra cancelada no celular |
| [`s27i_04_historico_do_produto_1440_claro.png`](s27i_04_historico_do_produto_1440_claro.png) | "Cancelamento da compra — Compra nº 1" no histórico da Embalagem P |
| [`s27i_05_sem_saldo_390_claro.png`](s27i_05_sem_saldo_390_claro.png) | O cancelamento recusado por falta de saldo, com o custo que não volta |
| [`s27i_06_custo_nao_voltou_1440_claro.png`](s27i_06_custo_nao_voltou_1440_claro.png) | O aviso do custo que não voltou, com o link para o Catálogo |

## Homologação da etapa 3b (29/11/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #167 e da migração do cancelamento), com o Dono do negócio de teste. A equipe cancelou a compra nº 2, à vista, sem nota fiscal e paga em Pix. Para a recusa por falta de saldo e o nº do documento, usou duas compras novas de teste: a nº 4 e a nº 5, com o documento TESTE-1. As capturas estão em [`homologacao/`](homologacao). Foram cobertos:
- o nome do Dono, no menu, em "Registrada", no cancelamento e nas movimentações do estoque;
- os nomes dos fornecedores, no cabeçalho, no registro, no formulário e na lista.

| Passo | Resultado | Captura |
|---|---|---|
| A prévia da compra nº 2 mostra: "Condicionador Phytoervas Iluminador 500mL: −3 unidade (saldo atual: 6)", "A conta da compra fica cancelada.", "O pagamento das contas (R$ 135,00) é estornado, na data de cada pagamento." e "Nada muda: a compra não mudou o custo de nenhum produto." | ✅ | [`t14e3b_01_previa_da_compra_2.png`](homologacao/t14e3b_01_previa_da_compra_2.png) |
| Com o motivo preenchido, a confirmação "Cancelar a compra nº 2?" aparece antes de gravar | ✅ | [`t14e3b_02_confirmacao.png`](homologacao/t14e3b_02_confirmacao.png) |
| A compra nº 2 cancelada mostra "Compra nº 2 cancelada.", o selo e a conta cancelada, com o pagamento de R$ 135,00 riscado "(estornado)". Mostra também a saída "−3 (estorno), 6 → 3" e o cancelamento, com quem, quando e o motivo. O saldo do caixa passou de R$ 614,50 para R$ 749,50. O movimento de hoje na barra continuou zerado, porque o estorno ficou na data do pagamento | ✅ | [`t14e3b_03_compra_2_cancelada.png`](homologacao/t14e3b_03_compra_2_cancelada.png) |
| O histórico do Condicionador mostra "−3 Cancelamento da compra — Compra nº 2, 6 → 3", com o link, e as entradas das compras iguais. O produto continua "Sem mínimo": a saída do cancelamento não conta como consumo | ✅ | [`t14e3b_04_historico_do_produto.png`](homologacao/t14e3b_04_historico_do_produto.png) |
| Na compra nº 4 (1 Shampoo, documento TESTE-1), com o saldo do produto em 0 depois que a unidade saiu, a página mostra "Não dá para cancelar: o saldo de Shampoo Phytoervas Iluminador 500mL é menor que a quantidade da compra.", sem o formulário | ✅ | [`t14e3b_05_recusa_sem_saldo.png`](homologacao/t14e3b_05_recusa_sem_saldo.png) |
| Depois do cancelamento da compra nº 4, a compra nº 5, do mesmo fornecedor e com o mesmo documento TESTE-1, foi aceita: "Compra nº 5 registrada." | ✅ | [`t14e3b_06_mesmo_documento_aceito.png`](homologacao/t14e3b_06_mesmo_documento_aceito.png) |
| A lista mostra as compras nº 2 e nº 4 canceladas, com o total riscado e fora dos totais (3 compras, R$ 246,00), e o aviso "2 compras canceladas ficam na lista, fora dos totais.". As compras nº 4 e nº 5 aparecem com o mesmo documento | ✅ | [`t14e3b_07_lista_de_compras.png`](homologacao/t14e3b_07_lista_de_compras.png) |

Sem divergência com a Spec. Na terceira captura, o menu lateral aparece mais abaixo. Isso vem da captura da página inteira, como na homologação da 3a.

## Etapa 3c — LGPD das compras (29/11/2026)

Mesmo ambiente da etapa 3a: a compra nº 1 da "Embalagens Exemplo Ltda" (com a Embalagem P e a G, a entrada paga e 2 parcelas) e a compra nº 2 da "Papelaria Exemplo", gravada direto no banco sem produtos e sem contas. As contas do ambiente tinham aceitado a versão 2026-11-07 da Política e dos Termos.

### Testes automatizados

| # | Teste | Onde | Resultado |
|---|---|---|---|
| CA-16 | A exportação do Dono traz as compras e os produtos de cada compra, no `dados.json` e em `compras.csv` e `itens-compra.csv`, com o fornecedor, o nº do documento e o total. As entradas no estoque e as contas trazem a ligação com a compra. O LEIA-ME explica os arquivos novos | `test/integracao/lgpd-das-compras.test.ts` | ✅ |
| 5.10 | No negócio de outro Dono, a exportação traz só as compras que a pessoa registrou (`outros-negocios-compras-registradas.csv`); a compra do Dono de lá fica fora | idem | ✅ |
| CA-16, RN42 | Excluir um fornecedor com compras o anonimiza. A compra, os produtos e as contas ficam iguais, com o nº do documento | idem | ✅ |
| CA-16 | Com compras e sem contas (gravadas direto no banco), também anonimiza. Antes da 3c, a exclusão quebrava com o erro do banco, porque a compra prende o fornecedor | idem | ✅ |
| 5.10, RN27 | Excluir a conta da única Dona anonimiza os fornecedores; a compra, os produtos e as contas ficam iguais, sem o nome do fornecedor nem o de quem registrou | idem | ✅ |
| 5.3 (SPEC-026) | O número de compras entra nos vínculos do fornecedor, para o texto da confirmação | idem e `test/integracao/fornecedores.test.ts` | ✅ |
| 5.10 | Os arquivos das compras na montagem do .zip, com os nomes do LEIA-ME | `test/unit/lgpd.test.ts` | ✅ |
| OPEN-009 | A Política e os Termos estão na versão vigente do aceite (2026-11-29) | `test/unit/acesso.test.ts` | ✅ |

Os testes novos foram rodados antes com o código da 3b: falharam 3 dos 4 de integração (sem as compras na exportação e nos vínculos, e o erro do banco na exclusão). O da exclusão da conta já passava.

**Suíte completa:** 765 testes unitários e 511 de integração, além de lint, tipos e do schema conferido com a migração.

### Roteiro no navegador

55 verificações, todas aprovadas:
- **novo aceite (OPEN-009):** o Dono entra e cai em "Atualizamos nossos termos", com a versão 2026-11-29 e três itens: as compras de fornecedores, a exclusão de um fornecedor com compras e a exportação. O aceite cita a versão e fica gravado; depois, o Dono vai ao Painel;
- **Política e Termos:**
  - a Política está na versão 2026-11-29, com "O que mudou nesta versão", e a 2026-11-07 passa a ser a anterior;
  - a seção 6 traz a regra nova ("o cadastro é apagado se ele não tiver compras, contas nem despesas fixas") e as compras entre os registros mantidos por 5 anos;
  - a seção 7 diz que a exportação traz as compras e os produtos de cada compra;
  - os Termos, na mesma versão, trazem a regra nova na seção 4;
- **fornecedor com compras e contas:** a Embalagens mostra "Com compras, contas ou despesas fixas…" embaixo do botão. A confirmação diz "Embalagens Exemplo Ltda tem 1 compra e 3 contas. Os dados do fornecedor serão apagados, e as compras e as contas continuarão registradas…";
- **fornecedor só com compras (CA-16):**
  - a confirmação da Papelaria diz "Papelaria Exemplo tem 1 compra.", sem citar contas;
  - excluída, ela sai da lista e fica anonimizada no banco, sem ser apagada;
  - a compra nº 2 fica igual (nº, documento, total, situação e fornecedor). O detalhe mostra "Fornecedor anonimizado", o NF 80 e R$ 40,00, sem o link do cadastro;
- **exportação (CA-16):** o .zip traz `compras.csv`, com as 2 compras (a nº 2 ligada ao fornecedor anonimizado), e `itens-compra.csv`, com os 2 produtos da compra nº 1. O `fornecedores.csv` mostra o excluído sem os dados, e o LEIA-ME explica os arquivos novos;
- **depois, a Embalagens excluída:** a compra nº 1, os produtos e as 3 contas ficam iguais. O detalhe mostra "Fornecedor anonimizado", o NF 77 e os produtos;
- **telas** em 1440 e 390 px, claro e escuro, sem rolagem horizontal; axe sem violações na tela do novo aceite, na Política e no detalhe da compra com o fornecedor anonimizado.

Na primeira rodada do roteiro, a confirmação da Papelaria dizia "as compras e as contas continuarão registradas", e ela não tem contas. O texto passou a citar só o que existe.

| Captura | O que mostra |
|---|---|
| [`s27j_01_novo_aceite_1440_claro.png`](s27j_01_novo_aceite_1440_claro.png) | O novo aceite da versão 2026-11-29, com o que mudou |
| [`s27j_01_novo_aceite_390_escuro.png`](s27j_01_novo_aceite_390_escuro.png) | O novo aceite no celular, no tema escuro |
| [`s27j_02_politica_1440_claro.png`](s27j_02_politica_1440_claro.png) | O início da Política: a versão 2026-11-29 e o que mudou |
| [`s27j_03_politica_exclusao_1440_claro.png`](s27j_03_politica_exclusao_1440_claro.png) | A seção 6 da Política, com a exclusão do fornecedor com compras |
| [`s27j_04_confirmacao_com_contas_1440_claro.png`](s27j_04_confirmacao_com_contas_1440_claro.png) | A confirmação de exclusão de um fornecedor com compra e contas |
| [`s27j_05_confirmacao_so_compras_1440_claro.png`](s27j_05_confirmacao_so_compras_1440_claro.png) | A confirmação de exclusão de um fornecedor só com compra |
| [`s27j_05_confirmacao_so_compras_390_escuro.png`](s27j_05_confirmacao_so_compras_390_escuro.png) | A mesma confirmação no celular, no tema escuro |
| [`s27j_07_compra_fornecedor_excluido_1440_claro.png`](s27j_07_compra_fornecedor_excluido_1440_claro.png) | A compra nº 2 depois da exclusão: "Fornecedor anonimizado", o mesmo documento e o mesmo total |
| [`s27j_08_compra1_fornecedor_anonimizado_1440_claro.png`](s27j_08_compra1_fornecedor_anonimizado_1440_claro.png) | A compra nº 1 depois da exclusão: os produtos, as contas e os valores iguais |

## Homologação da etapa 3c (29/11/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #170), com o Dono do negócio de teste. A equipe:
- aceitou a versão nova dos termos;
- excluiu o fornecedor das compras nº 2 a nº 5;
- conferiu as contas;
- exportou os dados.

As capturas estão em [`homologacao/`](homologacao). Foram cobertos:
- o nome do Dono, no menu;
- os nomes dos fornecedores, no título, no cadastro, na confirmação, na lista de fornecedores e nas contas;
- o documento mascarado do outro fornecedor.

| Passo | Resultado | Captura |
|---|---|---|
| No primeiro acesso, a tela "Atualizamos nossos termos" mostra a versão 2026-11-29 e as três mudanças: as compras de fornecedores, a exclusão de um fornecedor com compras e a exportação. O aceite cita a versão | ✅ | [`t14e3c_01_novo_aceite.png`](homologacao/t14e3c_01_novo_aceite.png) |
| Antes da exclusão, o fornecedor tem 4 compras (nº 2 a nº 5, duas canceladas), total comprado de R$ 161,00, e 4 contas. Embaixo do botão, aparece "Com compras, contas ou despesas fixas: os dados do fornecedor são apagados, e as compras e as contas continuam registradas." | ✅ | [`t14e3c_02_fornecedor_antes.png`](homologacao/t14e3c_02_fornecedor_antes.png) |
| A confirmação diz "… tem 4 compras e 4 contas. Os dados do fornecedor serão apagados, e as compras e as contas continuarão registradas, sem identificação e com os mesmos valores. Isso não pode ser desfeito." | ✅ | [`t14e3c_03_confirmacao_da_exclusao.png`](homologacao/t14e3c_03_confirmacao_da_exclusao.png) |
| Depois da exclusão, o fornecedor sai da lista. A mensagem diz "Dados do fornecedor apagados. As contas continuam registradas, sem identificação.", sem citar as compras (ver abaixo) | ✅ | [`t14e3c_04_fornecedor_anonimizado.png`](homologacao/t14e3c_04_fornecedor_anonimizado.png) |
| Nas contas a pagar (todas), as contas das compras nº 2 a nº 5 aparecem como "Fornecedor anonimizado", com os mesmos documentos (2345 e TESTE-1), valores (R$ 135,00, R$ 125,00, R$ 15,00 e R$ 36,00) e situações. As das compras nº 2 e nº 4 continuam canceladas | ✅ | [`t14e3c_05_contas_a_pagar.png`](homologacao/t14e3c_05_contas_a_pagar.png) |
| A conta da compra nº 5 mostra "Fornecedor anonimizado", o documento TESTE-1, R$ 36,00 e a origem "Compra nº 5". Mas o nome do fornecedor aparece como link | ❌ | [`t14e3c_06_conta_da_compra_5.png`](homologacao/t14e3c_06_conta_da_compra_5.png) |
| O link "Fornecedor anonimizado" leva ao erro 404 | ❌ | [`t14e3c_07_link_do_fornecedor_404.png`](homologacao/t14e3c_07_link_do_fornecedor_404.png) |
| Depois do merge do PR #171, a conta da compra nº 5 mostra "Fornecedor anonimizado" sem o link, com o mesmo documento, valor e origem | ✅ | [`t14e3c_08_conta_sem_link_depois_da_correcao.png`](homologacao/t14e3c_08_conta_sem_link_depois_da_correcao.png) |
| A exportação traz `compras.csv` com as 5 compras do negócio. A nº 1 é de outro fornecedor. As nº 2 a nº 5 continuam ligadas ao fornecedor anonimizado (mesmo `fornecedorId`), com os mesmos totais e documentos: a nº 2 sem nota fiscal, a nº 3 com o documento 2345 e o frete de R$ 5,00, e as nº 4 e nº 5 com o TESTE-1. As nº 2 e nº 4 aparecem canceladas, com quem cancelou, quando e o motivo. O `itens-compra.csv` traz os 7 produtos das compras, com a quantidade, o custo informado, o custo com o rateio do frete e a escolha do custo | ✅ | Os arquivos não foram publicados, porque trazem os identificadores das contas da equipe. Foram conferidos aqui |

**Defeito encontrado:** o link do fornecedor anonimizado na conta a pagar levava ao erro 404, porque o cadastro do anonimizado não abre mais. O defeito vem da SPEC-026: o mesmo acontecia com o cliente anonimizado na conta a receber e com o fornecedor anonimizado na despesa fixa. A compra e a venda já mostravam o anonimizado sem o link. A correção está no PR #171: essas telas passam a mostrar o nome sem o link. No mesmo PR, a mensagem depois da exclusão passa a citar as compras: "Dados do fornecedor apagados. As compras, as contas e as despesas fixas ligadas a ele continuam registradas, sem identificação.". Ela tinha ficado de fora da etapa 3c. **Resolvido:** a equipe conferiu na homologação, depois do merge do PR #171, que a conta da compra nº 5 mostra o fornecedor anonimizado sem o link.

Fora isso, tudo como previsto. Nas capturas 2 e 5, o menu lateral aparece cortado, porque são capturas da página inteira, como nas homologações anteriores. Com a correção conferida, **a etapa 3c está homologada**.

## Etapa 4 — roteiro final e documentos (29/11/2026)

A última etapa da implementação. Não muda o código: traz o roteiro final de ponta a ponta (T12 e T13), a medição de desempenho (RNF06), os documentos de modelagem e o roteiro da homologação final (T14).

### Testes automatizados

As suítes completas, na DEVELOP com as etapas 1 a 3c e a correção do PR #171: **767 testes unitários e 512 de integração**, além de lint, tipos e do schema conferido com a migração. Os testes T01 a T11 das etapas anteriores estão nas seções acima.

**Desempenho (RNF06):** a medição foi feita num banco à parte, com 5.000 compras de 50 fornecedores em 12 meses (uma conta para cada compra, 1 em cada 10 cancelada) e 100 produtos. Cada caso rodou 4 vezes, nas páginas 1 a 4.
- **Lista com os totais:** de 9 a 60 ms, para uma meta de até 1 s. Valeu sem filtro, com o fornecedor e um período de 3 meses, com a busca pelo nº do documento e pelo nome do fornecedor, e só com as canceladas.
- **Registrar uma compra com 100 produtos** (a prazo, com entrada e 3 parcelas): de 707 a 993 ms, para uma meta de até 2 s.
- **Revisar a mesma compra:** de 4 a 14 ms.

### Roteiro final no navegador (T12 e T13)

Feito em build de produção, com a semente da etapa 1c: a "Embalagens Exemplo Ltda", a Embalagem P (20 em estoque a R$ 1,00) e a Embalagem G (sem estoque, a R$ 2,00). Foram **104 verificações**, todas aprovadas:

1. **Validações (CA-06):** sem produtos, "Revisar" fica desabilitado. Sem o fornecedor e sem o nº do documento, as mensagens aparecem nos campos, e nada é gravado.
2. **Compra nº 1, a prazo, o exemplo da seção 1 (CA-01, CA-04):**
   - o resumo mostra o saldo 20 → 120 e os três custos (R$ 1,00, R$ 1,20 e R$ 1,17), com o médio marcado, e uma conta de R$ 220,00;
   - confirmada, o estoque vai a 120 e 50, o custo da P a R$ 1,17, e nasce uma conta de R$ 220,00 com a categoria Fornecedores e o nº 1234, sem mudar o caixa;
   - o aviso leva à Calculadora do produto, e "Ver a compra" abre o detalhe, que também leva à Calculadora.
3. **Compra nº 2, à vista (CA-02):** o fornecedor "Papelaria Exemplo" é cadastrado pelo "Novo fornecedor" sem sair da compra e já vem escolhido. Nasce a conta "Compra nº 2 — à vista", de R$ 150,00, vencendo hoje. Paga no Financeiro com Pix, o caixa sai R$ 150,00, e a conta fica quitada.
4. **Compra nº 3, com entrada, frete e desconto (CA-03, CA-04, CA-05):**
   - R$ 200,00 em produtos, frete de R$ 20,00 e desconto de R$ 10,00: o total é R$ 210,00;
   - o rateio põe R$ 6,00 na P e R$ 4,00 na G (custos de R$ 1,26 e R$ 2,10);
   - a entrada de R$ 10,00 e as 2 parcelas de R$ 100,00 viram três contas;
   - com "Manter o atual", os custos não mudam, e nada vai para o histórico de custo.
5. **Documento repetido e compra sem nota (CA-14):** " 1234 " do mesmo fornecedor é recusado com a mensagem da 5.11. A compra nº 4 é gravada sem nota fiscal.
6. **Ligações (CA-09, CA-04):**
   - o histórico da Embalagem P mostra as entradas das compras nº 1 e nº 3, com o link;
   - o filtro de origem "Compra" encontra as contas das compras;
   - o fornecedor mostra as compras e o total comprado (R$ 431,00);
   - o inventário de hoje traz a P com o custo novo (R$ 1,17).
7. **Lista (CA-10):** o total das 4 compras é R$ 581,00. Com o fornecedor "Papelaria Exemplo" e o período de hoje, aparece só a compra nº 2, com R$ 150,00.
8. **Correção (CA-11):** o nº da compra nº 2 vira "NF 81" na compra e na conta já quitada, com os mesmos valores e a mesma situação.
9. **Cancelamento da compra nº 3 (CA-12):**
   - a prévia mostra as 3 contas canceladas e o caixa sem mudança;
   - depois do motivo e da confirmação, o estoque volta (P 221 → 121, G 165 → 125), as contas ficam canceladas, e o caixa não muda;
   - o total da lista cai para R$ 371,00;
   - uma compra nova do mesmo fornecedor aceita o nº 1300 da compra cancelada (CA-14).
10. **Exportação (CA-16):** o .zip traz `compras.csv`, com as 5 compras, e `itens-compra.csv`.
11. **Colaborador padrão (CA-13):** não vê o item "Compras" no menu; a lista e "Registrar compra" levam a Sem acesso.

**Telas (T13, CA-17):** registrar compra, resumo, detalhe, lista e cancelar, em 390, 768 e 1440 px, claro e escuro. Nas 30 combinações, não há rolagem horizontal, e o axe não encontrou violações.

O modo suporte e o negócio suspenso (CA-15) ficaram nos testes de integração das etapas 2a, 2b, 3a e 3b (T10), com a leitura mascarada e as ações recusadas. A recusa do cancelamento sem saldo (CA-12) ficou no roteiro e nos testes da etapa 3b (T07).

| Captura | O que mostra |
|---|---|
| [`s27l_01_registrar_1440_claro.png`](s27l_01_registrar_1440_claro.png) | Registrar compra preenchida (o exemplo da seção 1) |
| [`s27l_01_registrar_390_escuro.png`](s27l_01_registrar_390_escuro.png) | A mesma tela no celular, no tema escuro |
| [`s27l_02_resumo_1440_escuro.png`](s27l_02_resumo_1440_escuro.png) | O resumo, com os três custos e o médio marcado |
| [`s27l_02_resumo_768_escuro.png`](s27l_02_resumo_768_escuro.png) | O resumo em 768 px |
| [`s27l_03_detalhe_1440_claro.png`](s27l_03_detalhe_1440_claro.png) | O detalhe da compra nº 1 |
| [`s27l_03_detalhe_390_claro.png`](s27l_03_detalhe_390_claro.png) | O detalhe no celular |
| [`s27l_04_lista_1440_claro.png`](s27l_04_lista_1440_claro.png) | A lista das 4 compras, com o total |
| [`s27l_04_lista_768_escuro.png`](s27l_04_lista_768_escuro.png) | A lista em 768 px, no tema escuro |
| [`s27l_05_cancelar_390_escuro.png`](s27l_05_cancelar_390_escuro.png) | A prévia do cancelamento no celular |

### Documentos

- **Modelo lógico** (`docs/dominio_fluxogramas/MODELO_LOGICO_BANCO.md`):
  - as tabelas `COMPRA` e `ITEM_COMPRA`, com as ligações à movimentação, à conta, ao histórico de custo e ao lançamento;
  - o tipo `SAIDA_ESTORNO` e o `proximo_numero_compra` do negócio;
  - os campos da SPEC-028 (desconto, acréscimo e `registrado_em`), que ainda não estavam nele;
  - cinco decisões de modelagem novas.

  A imagem exportada continua desatualizada (dívida DT-03). O diagrama Mermaid foi conferido: ele renderiza sem erro.
- **Modelo de domínio** (`MODELO_DOMINIO_E_JORNADAS.md`):
  - as classes `Fornecedor`, `Compra` e `ItemCompra`, com as relações e as regras. O `Fornecedor`, da SPEC-026, ainda não estava no modelo e entrou junto com a compra;
  - a saída `SaidaEstorno` da movimentação;
  - na jornada do Dono, registrar, corrigir e cancelar a compra.
- **Casos de uso** (`DIAGRAMA_CASO_DE_USO.md`): registrar compra (que inclui a entrada no estoque, as contas a pagar e o custo), consultar e corrigir ou cancelar compras, com as permissões de cada papel.
- **Homologação final (T14):** o roteiro para a equipe está em [`homologacao.md`](homologacao.md). Ele traz as compras reais do negócio de teste e o inventário do fim do mês.

## Homologação final (T14) (29/11/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois do merge do PR #173), com o Dono do negócio de teste e o roteiro de [`homologacao.md`](homologacao.md). Sem notas reais de fornecedor, a equipe usou duas compras de teste com valores plausíveis, de um fornecedor de teste:
- a nº 6, a prazo com entrada (documento T14-001);
- a nº 7, à vista (documento T14-002).

As capturas estão em [`homologacao/`](homologacao), com o nome `t14_<passo>_<descrição>`. Foram cobertos:
- o nome do Dono e o de outro membro, no menu, nos históricos e nos lançamentos do caixa;
- o nome do fornecedor de teste, nos títulos, nos seletores, nas listas e no registro da compra, e os dados do cadastro dele (razão social e e-mail);
- as iniciais do Dono, no celular;
- o CNPJ do negócio e o nome de quem gerou o PDF do inventário.

**Antes e depois**, anotados pela equipe e conferidos nas capturas:

| | Antes | Depois |
|---|---|---|
| Caixa | R$ 749,50 | R$ 675,95 |
| Shampoo Phytoervas Iluminador 500mL: saldo | 0 | 7 unidades |
| Shampoo Phytoervas Iluminador 500mL: custo | R$ 15,00 | R$ 17,85 |
| Condicionador Phytoervas Iluminador 500mL: saldo | 3 | 9 unidades |
| Condicionador Phytoervas Iluminador 500mL: custo | R$ 20,00 | R$ 22,07 |

**Conferência dos números:**
- **Compra nº 6:** 4 shampoos a R$ 17,00 (R$ 68,00) e 6 condicionadores a R$ 22,00 (R$ 132,00), com frete de R$ 10,00. O total é R$ 210,00: entrada de R$ 20,00 e 2 parcelas de R$ 95,00. O frete foi rateado pelo valor de cada produto: R$ 3,40 no shampoo e R$ 6,60 no condicionador.
- **Custo médio:**
  - shampoo, sem saldo antes: (R$ 68,00 + R$ 3,40) ÷ 4 = R$ 17,85;
  - condicionador: (3 × R$ 20,00 + R$ 132,00 + R$ 6,60) ÷ 9 = R$ 22,07.
- **Compra nº 7:** 3 shampoos a R$ 17,85, total de R$ 53,55, à vista. O custo médio continua R$ 17,85. Por isso, a confirmação não mostra o aviso da Calculadora.
- **Caixa:** R$ 749,50 − R$ 53,55 (compra nº 7, paga com Pix) − R$ 20,00 (entrada da compra nº 6) = R$ 675,95. Registrar as compras não mexeu no caixa.
- **Inventário:** sem vendas desses produtos no período, 0 + 4 + 3 = 7 shampoos e 3 + 6 = 9 condicionadores.

| Passo | Resultado | Captura |
|---|---|---|
| 1.1 Registrar a compra nº 6: fornecedor, documento T14-001, os dois produtos, o frete e "A prazo" com entrada e 2 parcelas. O total é R$ 210,00 | ✅ | [`t14_1-1_primeira_compra.png`](homologacao/t14_1-1_primeira_compra.png) |
| 1.2 O resumo mostra os saldos 0 → 4 e 3 → 9 e os três custos de cada produto, com o médio marcado: shampoo R$ 17,85, R$ 17,85 e R$ 15,00; condicionador R$ 22,07, R$ 23,10 e R$ 20,00. As contas: a entrada de R$ 20,00 em 29/11/2026 e as parcelas de R$ 95,00 em 29/12/2026 e 28/01/2027 | ✅ | A mesma captura, embaixo |
| 1.3 "Compra nº 6 registrada.", com o aviso de revisar o preço na Calculadora para os dois produtos | ✅ | [`t14_1-3_confirmacao.png`](homologacao/t14_1-3_confirmacao.png) |
| 1.4 No Estoque, o shampoo com 7 e o condicionador com 9 (depois das duas compras). No histórico, "Entrada — Compra nº 6" (0 → 4 e 3 → 9) e "Entrada — Compra nº 7" (4 → 7) | ✅ | [`t14_1-4_estoque.png`](homologacao/t14_1-4_estoque.png), [`t14_1-4_estoque_shampoo.png`](homologacao/t14_1-4_estoque_shampoo.png), [`t14_1-4_estoque_condicionador.png`](homologacao/t14_1-4_estoque_condicionador.png) |
| 1.5 As contas a pagar: a entrada e as 2 parcelas da compra nº 6, com o fornecedor e o documento T14-001. A conta da compra nº 7 tem a categoria Fornecedores e a origem "Compra" | ✅ | [`t14_1-5_fornecedor_contas.png`](homologacao/t14_1-5_fornecedor_contas.png), [`t14_2-2_conta_quitada.png`](homologacao/t14_2-2_conta_quitada.png) |
| 1.6 O caixa não muda com a compra: continua em R$ 749,50 depois da compra nº 6 e durante o registro da nº 7 | ✅ | [`t14_1-3_confirmacao.png`](homologacao/t14_1-3_confirmacao.png), [`t14_2-2_segunda_compra.png`](homologacao/t14_2-2_segunda_compra.png) |
| 1.7 O Catálogo mostra o custo novo: R$ 17,85 no shampoo e R$ 22,07 no condicionador | ✅ | [`t14_1-7_custo_shampoo.png`](homologacao/t14_1-7_custo_shampoo.png), [`t14_1-7_custo_condicionador.png`](homologacao/t14_1-7_custo_condicionador.png) |
| 2.1 Paga a entrada de R$ 20,00, a conta fica paga, o caixa vai a R$ 675,95, e a compra nº 6 fica "Paga em parte" | ✅ | [`t14_2-1_entrada_paga_fornecedor.png`](homologacao/t14_2-1_entrada_paga_fornecedor.png), [`t14_2-1_entrada_paga_lista.png`](homologacao/t14_2-1_entrada_paga_lista.png) |
| 2.2 A compra nº 7, à vista (documento T14-002): "Compra nº 7 registrada.", sem o aviso da Calculadora. A conta "Compra nº 7 — à vista" vence em 29/11/2026. Paga com Pix, o caixa sai R$ 53,55 | ✅ | [`t14_2-2_segunda_compra.png`](homologacao/t14_2-2_segunda_compra.png), [`t14_2-2_confirmacao.png`](homologacao/t14_2-2_confirmacao.png), [`t14_2-2_conta_quitada.png`](homologacao/t14_2-2_conta_quitada.png), [`t14_2_caixa.png`](homologacao/t14_2_caixa.png) |
| 3.1 Filtradas pelo fornecedor e por novembro, as compras mostram só a nº 6 e a nº 7: 2 compras, R$ 263,55. Sem filtro, são 5 compras e R$ 509,55, com as 2 canceladas fora dos totais | ✅ | [`t14_3-1_filtro.png`](homologacao/t14_3-1_filtro.png), [`t14_2-1_entrada_paga_lista.png`](homologacao/t14_2-1_entrada_paga_lista.png) |
| 3.2 O fornecedor mostra as compras nº 6 e nº 7, o total comprado de R$ 263,55, sem as canceladas, e as 4 contas | ✅ | [`t14_1-5_fornecedor_contas.png`](homologacao/t14_1-5_fornecedor_contas.png), [`t14_2-1_entrada_paga_fornecedor.png`](homologacao/t14_2-1_entrada_paga_fornecedor.png) |
| 3.3 O detalhe da compra nº 7 mostra o produto, a conta com o pagamento (29/11/2026, R$ 53,55, Pix), a entrada no estoque (+3, 4 → 7) e o registro (quem e quando) | ✅ | [`t14_3-3_detalhe_compra_7.png`](homologacao/t14_3-3_detalhe_compra_7.png) |
| 4.1 O inventário (posição de 29/11/2026, ver abaixo) traz 6 produtos e R$ 1.181,08: o condicionador com 9 a R$ 22,07 (R$ 198,63) e o shampoo com 7 a R$ 17,85 (R$ 124,95) | ✅ | [`t14_4-1_inventario.png`](homologacao/t14_4-1_inventario.png) |
| 4.2 O CSV e o PDF trazem os mesmos números da tela | ✅ | [`t14_4-2_inventario.csv`](homologacao/t14_4-2_inventario.csv), [`t14_4-2_inventario_pdf.png`](homologacao/t14_4-2_inventario_pdf.png) |
| 4.3 Saldo de antes + compras − vendas = quantidade do inventário: 7 shampoos e 9 condicionadores | ✅ | Conferido acima |
| 5.1 No celular (iPhone), "Registrar compra", a lista e o detalhe das compras nº 6 e nº 7 aparecem sem corte e sem rolagem para o lado | ✅ | [`t14_5-1_celular_registrar_compra.png`](homologacao/t14_5-1_celular_registrar_compra.png), [`t14_5-1_celular_lista.png`](homologacao/t14_5-1_celular_lista.png), [`t14_5-1_celular_detalhe_compra_7.png`](homologacao/t14_5-1_celular_detalhe_compra_7.png), [`t14_5-1_celular_detalhe_compra_6.png`](homologacao/t14_5-1_celular_detalhe_compra_6.png) |

**Observações:**
- **Data do inventário.** O roteiro pedia o inventário de 30/11/2026, o último dia do mês. A homologação foi feita em 29/11, e a tela não aceita datas futuras. Por isso, o inventário saiu com a posição de 29/11/2026. Os números de 30/11 só mudam se o estoque mudar nesse dia. O inventário para a contabilidade pode ser gerado de novo a partir de 30/11.
- **Ordem dos passos.** A compra nº 7 (passo 2.2) foi registrada e paga antes do pagamento da entrada (passo 2.1). Por isso, as capturas do Estoque, do Catálogo, do fornecedor com as contas e do caixa mostram R$ 695,95 (R$ 749,50 − R$ 53,55). O saldo final, R$ 675,95, aparece depois do pagamento da entrada: no fornecedor com a entrada paga, na lista, no filtro, no inventário e no celular.
- **Arquivos.** O CSV foi publicado como veio, porque não tem dados pessoais. O PDF não foi publicado: vai a imagem da página, com o CNPJ do negócio e o nome de quem gerou cobertos.
- **Capturas.** Nas capturas da página inteira (as duas compras, o fornecedor com as contas e o caixa), o menu lateral aparece cortado ou deslocado, como nas homologações anteriores. Os campos de data seguem o idioma do navegador, como decidido na SPEC-025.

Nada divergiu da Spec. Com a T14, todos os testes derivados (T01 a T14) estão aprovados, e **a SPEC-027 está concluída**.
