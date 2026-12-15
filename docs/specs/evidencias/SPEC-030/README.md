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
