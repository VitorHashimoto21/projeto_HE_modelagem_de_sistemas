# Evidências — SPEC-030 (Relatório de compras e exportação do Catálogo)

A SPEC-030 é implementada em etapas (seção 14 da Spec). Cada etapa registra aqui o que foi verificado.

## Etapa 1 — relatório "Compras" (14/12/2026)

Verificação em build de produção local (`next build` + `next start`), com Postgres e um Supabase Auth falso, conforme a [verificação local](../../../qualidade/VERIFICACAO_LOCAL.md). Os dados são fictícios:
- o negócio **Studio Exemplo**, no plano pago;
- o **Dono Exemplo** e uma **Colaboradora Exemplo** (papel Colaborador: vê o Estoque, mas não o Financeiro);
- os fornecedores fictícios "Embalagens Exemplo Ltda" e "Distribuidora Exemplo";
- três compras do mês:
  - nº 1: 100 × EMB-P · Embalagem P a 1,20 e 50 × Esmalte Exemplo a 2,00, nota 1234, a prazo 1x, paga;
  - nº 2: 70 × Esmalte Exemplo a 2,00, sem nota fiscal, frete de 10,00, entrada de 50,00 (paga com 48,00 e desconto de 2,00) e duas parcelas em aberto;
  - nº 3: da outra fornecedora, cancelada com o motivo "Registrada em dobro".

### Testes automatizados

As suítes completas passam: **795 testes de unidade e 552 de integração**, além do lint, dos tipos e do build.

| # | Teste | Onde | Cobre |
|---|---|---|---|
| T01 | Tabela de compras: as colunas da seção 5.2, os produtos com o código e o "(arquivado)", a situação com o motivo, a forma de pagar, os totais sem as canceladas, o CSV vazio com o total zerado, o PDF com o aviso, CSV e PDF da mesma tabela e as larguras do PDF na fonte de 7 pt | `test/unit/relatorio-de-compras.test.ts` | CA-01, CA-02, INV-003 |
| T01 | Permissão: *Estoque: ver* e *Financeiro: ver*; o gratuito recusa pelo plano | `test/unit/relatorio-de-compras.test.ts` | CA-05, CA-09 |
| T02 | Compras do período no banco: as dos dias da borda entram e as de fora não, em ordem; a cancelada com o motivo e fora dos totais; a entrada paga com desconto e a parcela paga e estornada (pago 95,00, a pagar 200,00); o fornecedor anonimizado; outro negócio fora; nada alterado | `test/integracao/relatorio-de-compras.test.ts` | CA-01 a CA-04, INV-001, INV-002, INV-006, INV-007 |
| T03 | Exportação pela função da rota: plano gratuito, sem Estoque e sem Financeiro recusados; o PDF sem compras com o nome `he-compras-…` | `test/integracao/relatorio-de-compras.test.ts` | CA-05, CA-09 |

### Roteiro no navegador

Feito em build de produção, com as duas pessoas da semente. Foram **25 verificações**, todas aprovadas:

1. **Dono, nos Relatórios:** "Compras" aparece depois de Contas, com CSV e PDF.
2. **CSV baixado** (`he-compras-2026-12-01-a-2026-12-14.csv`): UTF-8 com BOM, uma linha por compra e a linha de total:
   - nº 1: "100 × EMB-P · Embalagem P a 1,20; 50 × Esmalte Exemplo a 2,00", total 220,00, "A prazo 1x", pago 220,00 e a pagar 0,00;
   - nº 2: "Sem nota fiscal", frete 10,00, total 150,00, "Entrada + 2x", pago 48,00 e a pagar 100,00 (48 + 2 de desconto + 100 = 150);
   - nº 3: "Cancelada em 14/12/2026: Registrada em dobro", pago e a pagar zerados;
   - total: "2 registradas", "1 cancelada", produtos 360,00, frete 10,00, total 370,00, pago 268,00 e a pagar 100,00.
3. **PDF baixado:** as mesmas linhas e o mesmo total, com a situação e os produtos continuando nas linhas de baixo.
4. **Colaboradora:** não vê "Compras", e a rota do arquivo leva à página "sem acesso".
5. **Celular:** na exportação, o nome de cada relatório fica em cima e os botões CSV e PDF embaixo, em todos por igual (ajuste pedido na revisão, 14/12/2026). A partir de 640 px, o nome e os botões voltam a ficar na mesma linha.
6. **Telas:** os Relatórios em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal. O axe não encontrou violações em nenhuma delas.

| Captura | O que mostra |
|---|---|
| [`s30a_01_relatorios_1440_claro.png`](s30a_01_relatorios_1440_claro.png) | Os Relatórios do Dono, com "Compras" na exportação |
| [`s30a_02_relatorios_390_claro.png`](s30a_02_relatorios_390_claro.png) | O mesmo, no celular |
| [`s30a_02_relatorios_390_escuro.png`](s30a_02_relatorios_390_escuro.png) | No celular, no tema escuro |
| [`s30a_02_relatorios_768_claro.png`](s30a_02_relatorios_768_claro.png) | Em 768 px |
| [`s30a_02_relatorios_768_escuro.png`](s30a_02_relatorios_768_escuro.png) | Em 768 px, no tema escuro |
| [`s30a_02_relatorios_1440_escuro.png`](s30a_02_relatorios_1440_escuro.png) | Em 1440 px, no tema escuro |
| [`s30a_03_colaboradora_rota_1440_claro.png`](s30a_03_colaboradora_rota_1440_claro.png) | A Colaboradora na rota do arquivo: a página "sem acesso" |
| [`s30a_04_pdf_compras.png`](s30a_04_pdf_compras.png) | A página do PDF de Compras |

O RNF06 (1.000 compras em até 3 s) e as capturas da homologação ficam para a etapa 3, com a exportação do Catálogo.

## Etapa 2 — exportação do Catálogo (14/12/2026)

Verificação em build de produção local, com a mesma receita da etapa 1. Os dados são fictícios: o **Studio Exemplo** da semente, no plano gratuito, com o Dono Exemplo e a Colaboradora Exemplo, e mais estes itens:
- "Brinco argola dourado" (código BR-01, Acessórios › Brincos, PAR, NCM 71171900, custo 18,50, preço 45,00, comissão 5%, 12 em estoque, mínimo 4);
- "Colar de prata" (Acessórios, sem preço) e "Embalagem P" (código EMB-P, Produtos, sem preço, 100 em estoque);
- o serviço "Embrulho para presente" (custo próprio 2,00 e 2 × Embalagem P de material, preço 8,00);
- o "Anel antigo", arquivado.

### Testes automatizados

As suítes completas passam: **803 testes de unidade e 557 de integração**, além do lint, dos tipos e do build.

| # | Teste | Onde | Cobre |
|---|---|---|---|
| T04 | Tabela do Catálogo: as colunas da seção 5.3, o serviço com o custo dos materiais, os materiais e o estoque vazio, o "Sem preço", o "Arquivado", o total de produtos e serviços, a lista vazia; o PDF sem os materiais, com as mesmas linhas e o mesmo total, larguras na fonte de 7 pt e várias páginas | `test/unit/exportacao-do-catalogo.test.ts` | CA-06, INV-003 |
| T04 | Filtros lidos do endereço iguais na tela e no arquivo; o filtro no cabeçalho do PDF | `test/unit/exportacao-do-catalogo.test.ts` | CA-07, INV-004 |
| T04 | Permissão: *Catálogo: ver* e *Estoque: ver*; a rota recusa o modo suporte e confere a permissão, e a tela esconde os botões no suporte | `test/unit/exportacao-do-catalogo.test.ts` | CA-08, CA-10 |
| T05 | Exportação no banco: os itens e as colunas; o mínimo sugerido igual ao da tela do Estoque; os mesmos itens da lista com cada filtro (busca, tipo, categoria, sem código e arquivados); outro negócio fora; nada alterado; formato inválido recusado | `test/integracao/exportacao-do-catalogo.test.ts` | CA-06, CA-07, INV-004, INV-006, INV-007 |

### Roteiro no navegador

Foram **34 verificações**, todas aprovadas:

1. **Dono, no plano gratuito:** a linha "Exportar a lista com os filtros aplicados" aparece acima da lista, com CSV e PDF (CA-09).
2. **CSV sem filtros** (`he-catalogo-2026-12-14.csv`): os títulos da seção 5.3, os 6 itens ativos e o total "4 produtos, 2 serviços" (CA-06):
   - "BR-01;Brinco argola dourado;Produto;Acessórios;Brincos;PAR;71171900;18,50;45,00;5;12;4;;Ativo";
   - o serviço com custo 4,40 (2,00 + 2 × 1,20), estoque e mínimo vazios e "2 × Embalagem P" nos materiais;
   - o "Colar de prata" com "Sem preço".
3. **Filtros** (CA-07): a categoria Acessórios traz só o brinco e o colar; a busca "emb", só a Embalagem P e o Embrulho; a lista de arquivados, só o "Anel antigo", como "Arquivado".
4. **PDF** com a subcategoria Brincos: o filtro no cabeçalho ("Itens ativos · Categoria: Acessórios › Brincos"), só o brinco e sem a coluna de materiais (OPEN-008).
5. **Lista vazia:** os botões CSV e PDF ficam desabilitados.
6. **Plano pago:** a exportação continua igual.
7. **Colaboradora:** com o Catálogo e o Estoque (o padrão do papel), exporta. Sem *Estoque: ver*, a linha de exportação some e a rota leva à página "sem acesso" (CA-08).
8. **Celular:** o texto em cima e os botões CSV e PDF embaixo, como na exportação dos Relatórios.
9. **Telas:** o Catálogo filtrado em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal. O axe não encontrou violações em nenhuma delas (CA-11, parte do Catálogo).

| Captura | O que mostra |
|---|---|
| [`s30b_01_catalogo_1440_claro.png`](s30b_01_catalogo_1440_claro.png) | O Catálogo filtrado em Acessórios, com a exportação acima da lista |
| [`s30b_01_catalogo_390_claro.png`](s30b_01_catalogo_390_claro.png) | O mesmo, no celular |
| [`s30b_01_catalogo_390_escuro.png`](s30b_01_catalogo_390_escuro.png) | No celular, no tema escuro |
| [`s30b_01_catalogo_768_claro.png`](s30b_01_catalogo_768_claro.png) | Em 768 px |
| [`s30b_01_catalogo_768_escuro.png`](s30b_01_catalogo_768_escuro.png) | Em 768 px, no tema escuro |
| [`s30b_01_catalogo_1440_escuro.png`](s30b_01_catalogo_1440_escuro.png) | Em 1440 px, no tema escuro |
| [`s30b_02_pdf_catalogo.png`](s30b_02_pdf_catalogo.png) | A página do PDF, com o filtro de Acessórios › Brincos |
| [`s30b_03_colaboradora_sem_estoque_1440_claro.png`](s30b_03_colaboradora_sem_estoque_1440_claro.png) | A Colaboradora sem *Estoque: ver*: o Catálogo sem a exportação |
| [`s30b_04_colaboradora_rota_1440_claro.png`](s30b_04_colaboradora_rota_1440_claro.png) | A mesma Colaboradora na rota do arquivo: a página "sem acesso" |

O modo suporte não foi percorrido no navegador; a guarda é a mesma das outras exportações e está conferida no teste T04. O RNF06 (1.000 itens em até 3 s) e as capturas da homologação ficam para a etapa 3.

## Correção dos Relatórios no celular (15/12/2026)

Na homologação (passo 5.1 do [roteiro](homologacao.md)), a tela dos Relatórios rolou para o lado num iPhone 16 (393 px). A barra de baixo também ficou cortada. A equipe decidiu corrigir num PR `fix/` antes de fechar a Spec (15/12/2026).

**Causa.** Os cartões "O que mais deixa lucro" e "Como os clientes pagam" ficam numa grade sem a largura das colunas definida no celular. Ela cresce até caber o nome mais longo do ranking numa linha só, como "Condicionador Phytoervas Iluminador 500mL". O código é anterior a esta Spec (SPEC-013 e SPEC-016) e só apareceu agora, porque o negócio de teste passou a vender um item com um nome tão longo. O Painel usa o mesmo gráfico, mas não tem o defeito.

**Reproduzido antes**, no build de produção local, com uma venda fictícia do "Condicionador Phytoervas Iluminador 500mL" no Studio Exemplo: a página ficou com 478 px numa tela de 393, e os dois cartões, com 462 px. O mesmo acontece em 390 e 360 px.

**Correção.**
- A grade passa a ter uma coluna de largura `minmax(0, 1fr)` no celular (`grid-cols-1`).
- O nome longo do item aparece inteiro, quebrando em mais linhas, e o valor fica na primeira linha (pedido da equipe na revisão, 15/12/2026). Antes, o nome era cortado com reticências. O gráfico é o mesmo do "O que mais deixa lucro" do Painel, que passa a quebrar o nome do mesmo jeito.
- O axe apontou outra violação, em 768 px: a tabela da rentabilidade rola para o lado entre 640 e cerca de 800 px, e a região não recebia o foco (`scrollable-region-focusable`). A região passa a receber o foco e a ter um nome, como as tabelas dos textos legais.

**Depois:** os Relatórios e o Painel em 360, 390, 393, 768, 1024 e 1440 px, claro e escuro, sem rolagem horizontal. O axe não encontrou violações em nenhuma delas. Lint, tipos e os 803 testes de unidade passam.

| Captura | O que mostra |
|---|---|
| [`s30c_01_relatorios_sem_a_correcao_393_claro.png`](s30c_01_relatorios_sem_a_correcao_393_claro.png) | Sem a correção: os cartões passam da tela, e a barra de baixo fica cortada |
| [`s30c_02_relatorios_com_a_correcao_390_claro.png`](s30c_02_relatorios_com_a_correcao_390_claro.png) | Com a correção, no celular |
| [`s30c_02_relatorios_com_a_correcao_390_escuro.png`](s30c_02_relatorios_com_a_correcao_390_escuro.png) | No celular, no tema escuro |
| [`s30c_02_relatorios_com_a_correcao_768_escuro.png`](s30c_02_relatorios_com_a_correcao_768_escuro.png) | Em 768 px, no tema escuro |
| [`s30c_02_relatorios_com_a_correcao_1440_claro.png`](s30c_02_relatorios_com_a_correcao_1440_claro.png) | Em 1440 px |

A equipe confere o passo 5.1 do roteiro de novo depois do merge.

## Etapa 3 — desempenho (RNF06) (15/12/2026)

Medição no build de produção local (`next build` + `next start`), pelas rotas dos arquivos, com o login do Dono. Os dados são fictícios, no Studio Exemplo, no plano pago:
- **1.000 compras** de 50 fornecedores, espalhadas pelos últimos 12 meses, com 3 produtos cada; metade à vista e metade a prazo em 3x, com a 1ª parcela paga em parte;
- **1.000 itens** no Catálogo: 800 produtos com código e 200 serviços com 2 materiais cada.

Cada arquivo foi pedido 6 vezes; a primeira, de aquecimento, ficou de fora. Meta: 3 s cada.

| Arquivo | Tamanho | Tempos | Máximo |
|---|---|---|---|
| Compras, CSV (1.000 compras + total) | 231 kB | 85 a 143 ms | 0,14 s |
| Compras, PDF | 437 kB | 540 a 707 ms | 0,71 s |
| Catálogo, CSV (1.000 itens + total) | 84 kB | 42 a 52 ms | 0,05 s |
| Catálogo, PDF | 293 kB | 286 a 358 ms | 0,36 s |

O script dos dados e o da medição não vão para o repositório.

## Homologação (T09) (15/12/2026)

Feita pela equipe em <https://he-homol.vercel.app> (DEVELOP, depois dos merges dos PRs #195 e #196), com o Dono do negócio de teste, no plano pago, e o roteiro de [`homologacao.md`](homologacao.md), em 14 e 15/12/2026. O passo 5.1 foi refeito em 15/12/2026, depois do merge do PR #198.

As capturas e os arquivos estão em [`homologacao/`](homologacao), com o nome `t09_<passo>_<descrição>`. Foram cobertos:
- o nome e as iniciais do Dono e o nome e as iniciais do colaborador, no menu e no cabeçalho do celular;
- os nomes de dois fornecedores, nas listas, nas contas, no detalhe da compra e nos PDFs;
- o CNPJ do negócio e o nome de quem gerou, no cabeçalho dos PDFs do Catálogo.

Os PDFs entram como a imagem da página, com as tarjas. Nos CSVs, os dois fornecedores foram trocados por "Fornecedor A" e "Fornecedor B". O "Fornecedor anonimizado" é o da SPEC-026 e ficou como está.

**Anotado pela equipe e conferido nos arquivos:**

| | Na tela | No arquivo |
|---|---|---|
| Compras de novembro: pago | R$ 73,55 (Financeiro, contas das compras) | R$ 73,55 |
| Compras de novembro: em aberto | R$ 436,00 | R$ 436,00 |
| Catálogo | 6 produtos e 3 serviços | "6 produtos, 3 serviços" |
| Shampoo Phytoervas Iluminador 500mL (SHAPHIL) | custo 17,85, preço 25,00, saldo 0, mínimo 4 | igual |
| Condicionador Phytoervas Iluminador 500mL (CONPHIL) | custo 22,07, preço 35,00, saldo 3, mínimo 1 | igual |
| Hidratação capilar (serviço) | custo 9,50, preço 80,00 | igual, com "50 × Máscara Profissional (balde 1 kg)" nos materiais |

| Passo | O que a homologação mostrou | Resultado | Capturas e arquivos |
|---|---|---|---|
| 1.1 | "Compras" na exportação, depois de Contas, com CSV e PDF | ✅ | [`t09_1-1`](homologacao/t09_1-1_compras_aparece_nos_relatorios.png) |
| 1.2 a 1.6 | `he-compras-2026-11-01-a-2026-11-30.csv`: as 7 compras de novembro, uma por linha. A nº 6 com "6 × CONPHIL · … a 22,00; 4 × SHAPHIL · … a 17,00", frete 10,00, total 210,00, "Entrada + 2x", pago 20,00 e a pagar 190,00. A nº 7, "À vista", paga. As nº 2 e 4 "Cancelada em …: motivo", com o pago e o a pagar zerados. Total: 5 registradas, 2 canceladas, R$ 509,55, pago R$ 73,55 e a pagar R$ 436,00, igual à lista de Compras e às contas | ✅ | [`t09_1-2` (CSV)](homologacao/t09_1-2_compras_novembro.csv), [`t09_1-2`](homologacao/t09_1-2_csv_compras_novembro.png), [`t09_0` compras](homologacao/t09_0_compras_de_novembro.png), [`t09_0` contas](homologacao/t09_0_contas_das_compras.png) |
| 1.7 | O PDF com as mesmas linhas e o mesmo total, e os produtos continuando nas linhas de baixo | ✅ | [`t09_1-7`](homologacao/t09_1-7_pdf_compras_novembro.png) |
| 2.1 | "Este mês", antes da compra de teste: o PDF com "Nenhuma compra no período." e o CSV só com os títulos e o total zerado | ✅ | [`t09_2-1`](homologacao/t09_2-1_pdf_compras_dezembro_vazio.png), [CSV](homologacao/t09_2-1_compras_dezembro_vazio.csv) |
| 2.2 e 2.3 | A compra nº 8 (1 Shampoo Phytoervas, documento T09-001, à vista) registrada e cancelada com "Teste da homologação": o estoque voltou (+1 e −1 por estorno) e a conta ficou cancelada | ✅ | [`t09_2-2`](homologacao/t09_2-2_nova_compra_registrada_em_dezembro.png), [`t09_2-3`](homologacao/t09_2-3_compra_8_cancelada.png) |
| 2.4 | A nº 8 como "Cancelada em 14/12/2026: Teste da homologação", fora do total: "0 registradas", "1 cancelada" | ✅ | [CSV](homologacao/t09_2-4_compras_dezembro_cancelada.csv) |
| 2.5 | Datas de 29/11 a 29/11: só as nº 5, 6 e 7, iguais à lista de Compras filtrada no mesmo dia; a nº 4, de 28/11, fora | ✅ | [`t09_2-5`](homologacao/t09_2-5_compras_do_dia_29_novembro.png), [CSV](homologacao/t09_2-5_compras_de_um_dia.csv) |
| 3.1 | A linha "Exportar a lista com os filtros aplicados", com CSV e PDF | ✅ | [`t09_3-1`](homologacao/t09_3-1_catalogo_botoes_exportar_lista.png), [`t09_0`](homologacao/t09_0_catalogo_sem_filtros.png) |
| 3.2 a 3.5 | `he-catalogo-2026-12-14.csv`: as colunas da seção 5.3, os 9 itens ativos e "6 produtos, 3 serviços"; os números anotados batem; o serviço com estoque e mínimo vazios e os materiais; a Máscara Profissional com "Sem preço" | ✅ | [CSV](homologacao/t09_3-2_catalogo.csv) |
| 3.6 | O PDF deitado, com "Filtro: Itens ativos" e quem gerou no cabeçalho, as mesmas linhas e sem a coluna de materiais | ✅ | [`t09_3-6`](homologacao/t09_3-6_pdf_catalogo.png) |
| 4.1 | Categoria Beleza: "Itens ativos · Categoria: Beleza" no cabeçalho; os 9 itens, todos da categoria | ✅ | [`t09_4-1`](homologacao/t09_4-1_pdf_catalogo_categoria_beleza.png) |
| 4.2 | Busca "phyto": só o Shampoo e o Condicionador Phytoervas, "2 produtos, 0 serviços" | ✅ | [`t09_4-2`](homologacao/t09_4-2_filtro_phyto.png), [CSV](homologacao/t09_4-2_catalogo_busca_phyto.csv) |
| 4.3 | Tipo Serviço: os 3 serviços, "0 produtos, 3 serviços" | ✅ | [CSV](homologacao/t09_4-3_catalogo_servicos.csv) |
| 4.4 | Pulado: o negócio de teste não tem itens arquivados. A lista de arquivados foi conferida no build local, na etapa 2 | ⏭️ | — |
| 4.5 | Busca "zzzz": "Nenhum item encontrado" e os botões CSV e PDF desabilitados | ✅ | [`t09_4-5`](homologacao/t09_4-5_filtro_nenhum_item_encontrado.png) |
| 5.1 | **Primeira vez:** num iPhone 16, os cartões "O que mais deixa lucro" e "Como os clientes pagam" passavam da tela, a página rolava para o lado e a barra de baixo ficava cortada. **Refeito depois do PR #198:** nada rola para o lado, o nome longo quebra em duas linhas, e os botões CSV e PDF ficam embaixo do nome de cada relatório, inclusive Compras | ✅ (depois do PR #198) | sem a correção: [`t09_5-1a`](homologacao/t09_5-1a_relatorios_celular_sem_a_correcao.png), [página inteira](homologacao/t09_5-1a_relatorios_celular_sem_a_correcao_pagina_inteira.png); com a correção: [`t09_5-1b`](homologacao/t09_5-1b_relatorios_celular_com_a_correcao.png), [exportação](homologacao/t09_5-1b_exportacao_celular_com_a_correcao.png), [página inteira](homologacao/t09_5-1b_relatorios_celular_com_a_correcao_pagina_inteira.png) |
| 5.2 | O Catálogo no celular: o texto em cima e os botões CSV e PDF embaixo | ✅ | [`t09_5-2`](homologacao/t09_5-2_catalogo_celular.png) |
| 5.3 | O PDF do Catálogo baixado pelo celular abre, com as mesmas linhas | ✅ | — |
| 6.1 | Colaborador com *Financeiro: ver* e sem *Estoque: ver*: "Compras" não aparece na exportação | ✅ | [`t09_6-1`](homologacao/t09_6-1_relatorios_para_colaborador_sem_estoque_ver.png) |
| 6.2 | Colaborador com *Catálogo: ver* e sem *Estoque: ver*: a linha "Exportar a lista" não aparece | ✅ | [`t09_6-2`](homologacao/t09_6-2_catalogo_para_colaborador_sem_estoque_ver.png) |

**Observações:**
- **A rolagem no celular (5.1)** veio de antes desta Spec: a grade dos cartões do ranking crescia até caber o nome mais longo numa linha. A equipe decidiu corrigir num PR `fix/` ([correção](#correção-dos-relatórios-no-celular-15122026), PR #198). Na revisão, ela pediu que o nome longo aparecesse inteiro, quebrando em linhas, em vez de cortado com reticências. Isso vale também para o Painel.
- **As compras nº 1 a 5** são compras de teste anteriores à homologação da SPEC-027 e entraram no relatório de novembro como as outras. A nº 1 é de um fornecedor com nome de empresa, coberto.
- **Comissão:** os três itens que a equipe anotou (os dois Phytoervas e a Hidratação capilar) não têm comissão e saem com a coluna vazia, como a Spec pede. O Corte feminino sai com 10%, a comissão do cadastro dele.

**T09 aprovada; SPEC-030 concluída.**
