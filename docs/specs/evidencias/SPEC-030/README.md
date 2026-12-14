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
