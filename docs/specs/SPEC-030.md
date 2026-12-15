# SPEC-030 — Relatório de compras e exportação do Catálogo

> **Status:** ✅ **Concluída em 15/12/2026.** Aprovada em 14/12/2026. A etapa 1 (relatório "Compras") e a etapa 2 (exportação do Catálogo) foram feitas em 14/12/2026, e a homologação (etapa 3, T09), em 14 e 15/12/2026 ([evidências](evidencias/SPEC-030/README.md)). Ela achou uma rolagem para o lado nos Relatórios no celular, anterior a esta Spec, corrigida no PR #198. As questões em aberto foram decididas pela equipe em entrevista (seção 13), todas pela opção recomendada, menos a OPEN-010:
> - **uma Spec só**, com o relatório de compras e a exportação do Catálogo (OPEN-001);
> - relatório com **uma linha por compra**, os produtos numa coluna (OPEN-002);
> - nos **Relatórios do plano pago**, para quem vê o Estoque e o Financeiro (OPEN-003);
> - **canceladas** com a situação e o motivo, **fora dos totais** (OPEN-004);
> - **"Pago" e "A pagar"** de cada compra (OPEN-005);
> - **"Exportar" na lista do Catálogo, nos dois planos** (OPEN-006), com **todas as colunas** (OPEN-007), em **CSV e PDF**, o PDF sem os materiais (OPEN-008), com os **itens da lista e os filtros aplicados** (OPEN-009);
> - exportação do Catálogo para quem vê o **Catálogo e o Estoque**, como o inventário (OPEN-010, escolha da equipe).
>
> A baseline foi ajustada: RF92 novo; RF71 e RF47 alterados. Gerada conforme `docs/Prompt_SDD_Specs.pdf` (prompt complementar), a pedido da equipe. Origem: pendência 12 do Mapa. O relatório de compras ficou fora da SPEC-027 (OPEN-010, opção a), e a usuária com CNPJ disse que ele seria bem útil (21/11/2026). A exportação do Catálogo foi pedida pela mesma usuária em 29/11/2026.
>
> **Mapa:** [`MAPA_DE_SPECS.md`](../MAPA_DE_SPECS.md)
> - **Altera:**
>   - [SPEC-013](SPEC-013.md): os Relatórios ganham o relatório "Compras" (RF71);
>   - [SPEC-006](SPEC-006.md): a lista do Catálogo ganha a exportação em arquivo;
>   - [SPEC-027](SPEC-027.md): as compras passam a sair num relatório (evolução prevista na OPEN-010 dela).
> - **Usa:**
>   - [SPEC-001](SPEC-001.md) (isolamento) e [SPEC-005](SPEC-005.md) (permissões);
>   - [SPEC-013](SPEC-013.md) (período, CSV e PDF dos Relatórios e as regras de plano) e [SPEC-025](SPEC-025.md) (exportação nos dois planos, fora dos Relatórios);
>   - [SPEC-020](SPEC-020.md), [SPEC-021](SPEC-021.md) e [SPEC-024](SPEC-024.md) (subcategoria, NCM e código interno, que são colunas e filtros);
>   - [SPEC-026](SPEC-026.md) (fornecedores, inclusive o anonimizado);
>   - [SPEC-016](SPEC-016.md) (componentes) e [SPEC-018](SPEC-018.md) e [SPEC-019](SPEC-019.md) (modo suporte e negócio suspenso).

---

## 1. Identificação

| Campo | Valor |
|---|---|
| **ID** | SPEC-030 |
| **Nome** | Relatório de compras e exportação do Catálogo |
| **Objetivo** | Levar para fora do HE, em arquivo, duas informações que hoje só aparecem na tela: (1) as **compras de fornecedores** de um período, com os produtos de cada compra, o fornecedor, o nº do documento, os valores e a situação das contas, num relatório "Compras" nos Relatórios; e (2) o **Catálogo**, com os produtos e os serviços e os dados de cada um (código, NCM, unidade, categoria, custo, preço e estoque). |
| **Valor entregue** | O negócio entrega à contabilidade as compras do mês sem copiar a lista à mão, confere numa planilha quanto comprou de cada fornecedor e tem uma cópia do Catálogo para conferir preços e custos, revisar o cadastro com a contabilidade ou levar a outro sistema. |

### O que muda

Hoje:
- **Compras:** a lista de Compras (SPEC-027) mostra as compras do período, com filtros e o total, mas não exporta. As contas a pagar das compras saem no relatório de Contas e os pagamentos no Fluxo de caixa, sem os produtos.
- **Catálogo:** a lista do Catálogo mostra os itens com filtros, mas não exporta. Só a exportação dos dados da LGPD (SPEC-014) traz os itens, num `.zip` feito para a portabilidade, não para o dia a dia. O inventário (SPEC-025) traz só os produtos com estoque, numa data.

Com esta Spec:
- **Relatório "Compras"** nos Relatórios, com o período, em CSV e PDF, como os outros relatórios (RF71).
- **"Exportar"** na lista do Catálogo, em CSV e PDF, com os itens da lista (OPEN-006 a OPEN-010).

### Exemplo que originou a Spec

A loja do exemplo da SPEC-027 registrou em novembro duas compras da fornecedora "Embalagens Exemplo Ltda" e uma de outro fornecedor. A contabilidade pede as compras do mês. Os valores são fictícios.
- **Hoje:** a dona abre Compras, filtra novembro, abre cada compra para ver os produtos e monta uma planilha. Para saber o que já pagou, cruza com o relatório de Contas.
- **Com esta Spec:**
  - em **Relatórios**, ela escolhe "Mês passado" e baixa o CSV de **Compras**;
  - cada linha traz a compra: "Nº 1 · 05/11/2026 · Embalagens Exemplo Ltda · NF 1234 · 100 × Embalagem P a 1,20; 50 × Embalagem G a 2,00 · produtos 220,00 · frete 0,00 · total 220,00 · A prazo 1x · pago 220,00 · a pagar 0,00" (OPEN-002 e OPEN-005);
  - a linha de total soma as compras não canceladas do período;
  - ela envia o arquivo à contabilidade.

A mesma dona quer revisar os preços com a contabilidade.
- **Hoje:** ela abre cada item do Catálogo e copia o custo e o preço.
- **Com esta Spec:** no **Catálogo**, ela filtra a categoria Acessórios e clica em **"Exportar" › CSV**. O arquivo traz os itens da lista, com código, nome, tipo, categoria, subcategoria, unidade, NCM, custo, preço e estoque (OPEN-007 e OPEN-009).

---

## 2. Rastreabilidade

| Tipo | Itens | Como esta Spec atende / altera |
|---|---|---|
| **RF** | **RF92** (novo) | Exportar o Catálogo em CSV e PDF, com os itens da lista e os filtros aplicados (OPEN-006 a OPEN-010). |
| | RF71 | **Alterado:** os relatórios exportáveis do plano pago passam a incluir o de **compras** (OPEN-002 a OPEN-005). |
| | RF47 | **Alterado:** a exportação do Catálogo vale nos dois planos, como o inventário (OPEN-006). Os relatórios avançados, inclusive o de compras, continuam só no pago. |
| | RF91 | Usado: as compras, os produtos de cada compra e as contas a pagar delas são a fonte do relatório. |
| | RF07–RF14, RF79, RF80, RF87 | Usados: os itens do Catálogo, a subcategoria, o NCM e o código interno são as colunas e os filtros da exportação. |
| | RF15–RF17, RF20 | Usados: o estoque atual e o mínimo (manual ou sugerido) do produto são colunas da exportação (OPEN-007). |
| | RF89 | Usado: o fornecedor da compra; o anonimizado sai como nas telas. |
| **RN** | RN18 | Usada: a limitação do plano é por funcionalidade. O relatório de compras é uma funcionalidade do pago; a exportação do Catálogo, não (OPEN-006). |
| | RN23 | Usada: o item sem preço oficial sai como "Sem preço" na exportação do Catálogo. |
| | RN37 | Mantida: o suporte não usa exportações, nem estas. |
| | RN39 | Mantida: o negócio suspenso continua com leitura e exportações. |
| | RN43 | Usada: compra cancelada fica com a situação e o motivo, e nunca é apagada (OPEN-004). |
| **RNF** | RNF01 | Botões e escolhas em 390, 768 e 1440 px, nos temas claro e escuro. |
| | RNF02 | Os arquivos só trazem dados do próprio negócio. |
| | RNF04 | Nenhum dado pessoal novo é guardado; os arquivos são gerados na hora e não ficam no servidor. |
| | RNF06 | Os arquivos saem dentro do tempo da seção 10. |
| **Decisões anteriores** | SPEC-013, OPEN-002, OPEN-003 e OPEN-006 | PDF gerado no servidor com pdf-lib; permissão de cada relatório pela matriz; CSV no padrão brasileiro (ponto e vírgula, vírgula decimal, abre no Excel). |
| | SPEC-018, PR #87 | Relatórios e exportações ficam fora do modo suporte. |
| | SPEC-025, OPEN-003 a OPEN-005 | Exportação fora dos Relatórios, nos dois planos, com a permissão dos módulos que ela mostra: modelo da exportação do Catálogo. |
| | SPEC-027, OPEN-007 e OPEN-010 | A lista de Compras exige *Estoque: ver* e *Financeiro: ver*; o relatório de compras ficou como evolução, numa Spec própria. |
| **Caso de uso / fluxo** | Relatórios (SPEC-013); Catálogo (SPEC-006) | Ver seção 5. |
| **Entidades** | `Compra`, `ItemCompra`, `ContaPagarReceber`, `Fornecedor`, `Item`, `Subcategoria`, `MaterialServico` | Só leitura. Ver seção 7. |
| **ADRs** | ADR-002 (multi-tenant), ADR-003 (autorização no servidor) | Ver seção 8. |

### Texto da baseline (aprovado em 14/12/2026)

- **RF92 (novo):** O sistema deve permitir **exportar o Catálogo** em CSV e PDF, com os itens da lista e os filtros aplicados (busca, tipo, categoria, subcategoria, sem NCM, sem código ou arquivados): código, nome, tipo, categoria, subcategoria, unidade, NCM, custo, preço atual, comissão, estoque atual e mínimo dos produtos, materiais dos serviços (só no CSV) e situação. Nos dois planos, para quem vê o Catálogo e o Estoque; fora do modo suporte (SPEC-030).
- **RF71 (alterado):** No plano pago, o sistema deve permitir **exportar relatórios** de vendas, fluxo de caixa, contas e **compras** por período, em CSV e PDF. [...] O relatório de compras traz, por compra, o número, a data, a situação, o fornecedor, o nº do documento (ou "Sem nota fiscal"), os produtos com quantidade e custo unitário, os valores (produtos, frete, outras despesas, desconto e total), a forma de pagar e quanto das contas já foi pago e quanto falta (SPEC-030).
- **RF47 (alterado):** acrescenta "A exportação do Catálogo (RF92) vale nos dois planos."
- O `requisitos_ears.md` recebe o RF92 e as alterações no mesmo formato.

---

## 3. Escopo

### Incluído

1. **Relatório "Compras"** nos Relatórios do plano pago (OPEN-003):
   - período pela data da compra, com os atalhos e as datas dos outros relatórios;
   - uma linha por compra, com os produtos numa coluna (OPEN-002);
   - compras canceladas com a situação e o motivo, fora dos totais (OPEN-004);
   - quanto das contas da compra já foi pago e quanto falta (OPEN-005);
   - linha de total;
   - CSV e PDF.
2. **Exportação do Catálogo** (OPEN-006 a OPEN-010):
   - botão "Exportar" na lista do Catálogo, com CSV e PDF (OPEN-008);
   - os itens da lista, com a busca e os filtros aplicados, inclusive a lista de arquivados (OPEN-009);
   - as colunas da seção 5.3 (OPEN-007);
   - para quem vê o Catálogo e o Estoque (OPEN-010);
   - nos dois planos (OPEN-006).
3. **Permissões** conferidas no servidor, nas telas e nas rotas dos arquivos.
4. **Modo suporte:** nenhum dos dois arquivos é baixado, como os outros relatórios.

### Fora do escopo

| Comportamento | Onde fica |
|---|---|
| Relatório de compras por produto (quanto se comprou de cada produto no período, somado) | Fora, salvo se a OPEN-002 for (b) ou (c): evolução. |
| Botão de exportar na própria lista de Compras | Fora (OPEN-003, opção c): o relatório fica nos Relatórios, como os outros. |
| Importar o Catálogo de uma planilha (cadastro em lote) | Fora: evolução, com regras próprias de validação e de conflito de nome e código. |
| Formato XLSX | Fora, como na SPEC-025: o CSV abre no Excel. |
| Lista de preços para o cliente (com logotipo, sem custo) | Fora: a exportação é para uso interno e para a contabilidade. |
| Histórico de custo e de preço de cada item | Fora: o histórico de custo sai na exportação da LGPD (SPEC-014) e o custo numa data, no inventário (SPEC-025). |
| Gráficos de compras nos Relatórios | Fora: só o arquivo. |
| Agendar ou enviar os arquivos por e-mail | Fora. |
| Juros no crédito parcelado | Pendência 13 do Mapa. |

---

## 4. Dependências

- **Specs:**
  - SPEC-013: tela dos Relatórios, período, geradores de CSV e PDF e regras de plano;
  - SPEC-027: compras, produtos de cada compra, contas a pagar da compra e a lista de Compras;
  - SPEC-026: fornecedores, inclusive o anonimizado;
  - SPEC-028: pagamentos com desconto e acréscimo, que entram no "pago" e no "a pagar" das contas;
  - SPEC-006, SPEC-020, SPEC-021 e SPEC-024: itens, materiais dos serviços, subcategoria, NCM e código interno, e os filtros da lista do Catálogo;
  - SPEC-007: estoque atual e mínimo (manual ou sugerido);
  - SPEC-025: modelo da exportação fora dos Relatórios, nos dois planos;
  - SPEC-005: matriz módulo × ação;
  - SPEC-001: isolamento;
  - SPEC-016: botões, menus e avisos;
  - SPEC-018 e SPEC-019: modo suporte e negócio suspenso.
- **Decisões arquiteturais:** ADR-002 (isolamento), ADR-003 (autorização no servidor).
- **Pré-requisitos externos:** nenhum.

---

## 5. Comportamento esperado

### 5.1 Relatório "Compras" (OPEN-002 a OPEN-005)

1. Na tela dos Relatórios, a seção de exportação ganha **"Compras"**, ao lado de Vendas, Fluxo de caixa, Contas e Rentabilidade, com os botões CSV e PDF. Ela aparece para quem tem *Estoque: ver* **e** *Financeiro: ver* (OPEN-003), as mesmas permissões da lista de Compras.
2. **Período:** o mesmo dos outros relatórios (atalhos "Este mês", "Mês passado", "Últimos 3 meses", "Últimos 12 meses" ou datas, até 5 anos). Entram as compras com **data da compra** dentro do período, no horário do negócio.
3. **Uma linha por compra** (OPEN-002), em ordem de data e de número, com as colunas da seção 5.2.
4. **Canceladas** (OPEN-004): entram com a situação "Cancelada" e o motivo, e ficam fora dos totais.
5. **Total:** quantidade de compras registradas e canceladas, e a soma dos produtos, do frete, das outras despesas, do desconto, do total, do pago e do a pagar das compras não canceladas.
6. **Sem compras no período:** como nos outros relatórios, o PDF sai com o cabeçalho e "Nenhuma compra no período.", e o CSV, só com os títulos das colunas e o total zerado.
7. O conteúdo é o do momento da geração: as contas pagas depois mudam o "Pago" e o "A pagar" de um período já exportado.

### 5.2 Colunas do relatório "Compras"

| Coluna | De onde vem |
|---|---|
| **Nº** | Número da compra |
| **Data** | Data da compra |
| **Situação** | "Registrada" ou "Cancelada"; na cancelada, também o motivo e a data do cancelamento |
| **Fornecedor** | Nome do fornecedor; o anonimizado sai como nas telas da SPEC-026 |
| **Documento** | Nº do documento, ou "Sem nota fiscal" |
| **Produtos** | Cada produto como "100 × Embalagem P a 1,20", com o código interno na frente quando houver, separados por "; " (OPEN-002) |
| **Produtos (R$)** | Soma das linhas |
| **Frete**, **Outras despesas**, **Desconto** | Da compra |
| **Total** | Produtos + frete + outras despesas − desconto |
| **Forma de pagar** | "À vista", "A prazo 3x" ou "Entrada + 2x" |
| **Pago** | Soma do que já foi pago nas contas da compra, considerando o desconto e o acréscimo dos pagamentos (SPEC-028) (OPEN-005) |
| **A pagar** | O que falta nas contas abertas ou pagas em parte da compra (OPEN-005) |

- No PDF, a coluna de produtos continua nas linhas de baixo, como os pagamentos do relatório de Contas (até 10 linhas, depois reticências); o CSV traz a lista inteira.
- Nome do produto e código são os **atuais**, como na rentabilidade e no inventário (SPEC-024, SPEC-025). O produto arquivado leva "(arquivado)".
- O nome do arquivo segue o padrão: `he-compras-AAAA-MM-DD-a-AAAA-MM-DD.csv` e `.pdf`.

### 5.3 Exportação do Catálogo (OPEN-006 a OPEN-010)

1. A lista do Catálogo ganha o botão **"Exportar"**, com as opções **CSV (planilha)** e **PDF** (OPEN-008), para quem tem *Catálogo: ver* **e** *Estoque: ver* (OPEN-010), nos dois planos (OPEN-006).
2. **Itens** (OPEN-009): os da lista que está na tela, com a busca e os filtros aplicados (tipo, categoria, subcategoria, sem NCM, sem código). Na lista de **itens arquivados**, a exportação traz os arquivados. A paginação não limita: o arquivo traz todos os itens que atendem aos filtros.
3. **Colunas** (OPEN-007):

| Coluna | De onde vem | Observação |
|---|---|---|
| **Código** | Código interno (SPEC-024) | Vazio quando não há |
| **Nome** | Nome do item | |
| **Tipo** | "Produto" ou "Serviço" | |
| **Categoria** e **Subcategoria** | Do item (SPEC-020) | Subcategoria vazia quando não há |
| **Unidade** | Sigla da unidade, como no inventário (UN, PAR, KG) | |
| **NCM** | Do produto (SPEC-021) | Vazio no serviço e no produto sem NCM |
| **Custo** | Custo do produto; no serviço, o custo total com os materiais, como na lista | |
| **Preço** | Preço oficial atual | "Sem preço" quando o item ainda não tem preço (RN23) |
| **Comissão %** | Comissão do item (RF52) | Vazio quando não há |
| **Estoque** e **Mínimo** | Saldo atual e o mínimo (manual ou sugerido) do produto | Vazio no serviço |
| **Materiais** | Nos serviços, os materiais e as quantidades, como "1 × Embalagem P; 2 × Fita" | Só no CSV (OPEN-008) |
| **Situação** | "Ativo" ou "Arquivado" | |

4. **PDF** (OPEN-008): as mesmas linhas, sem a coluna de materiais, para caber na página deitada. O cabeçalho traz o nome do negócio, o filtro aplicado (por exemplo, "Categoria: Acessórios") e quando e por quem foi gerado.
5. **Total:** quantidade de produtos e de serviços. Não há soma de valores: o valor do estoque fica com o inventário (SPEC-025).
6. **Sem itens:** o botão fica desabilitado quando a lista está vazia.
7. **Nome do arquivo:** `he-catalogo-AAAA-MM-DD.csv` e `.pdf`, com a data da geração.

### 5.4 Permissões, planos e suporte

1. **Relatório "Compras":** plano pago (RF71) e *Estoque: ver* **e** *Financeiro: ver* (OPEN-003), conferidos no servidor também na rota do arquivo. No plano gratuito, a tela dos Relatórios continua com a oferta do plano pago.
2. **Exportação do Catálogo:** *Catálogo: ver* **e** *Estoque: ver*, nos dois planos (OPEN-006 e OPEN-010), como o inventário. Quem não tem as duas não vê o botão, e a rota recusa no servidor.
3. **Modo suporte (SPEC-018, RN37):** o botão do Catálogo não aparece, e as duas rotas recusam o contexto de suporte.
4. **Negócio suspenso (RN39):** os dois arquivos continuam disponíveis, porque são leitura.

### 5.5 Mensagens

| Situação | Mensagem |
|---|---|
| Relatório no plano gratuito (pela rota) | "Os relatórios fazem parte do plano pago." (a mesma de hoje) |
| Período inválido | As mesmas dos outros relatórios |
| Exportar o Catálogo sem *Catálogo: ver* e *Estoque: ver* (pela rota) | Leva à página "sem acesso", como os relatórios |
| Exportar no modo suporte (pela rota) | A recusa do modo suporte de hoje |

---

## 6. Regras e invariantes

| ID | Invariante | Como verificar |
|---|---|---|
| **INV-001** | O relatório de compras traz exatamente as compras com data dentro do período, e o total soma só as não canceladas. | Teste de integração com compras dentro e fora do período e canceladas. |
| **INV-002** | O "Pago" mais o "A pagar" de uma compra registrada é igual ao total dela, descontando os descontos e somando os acréscimos dos pagamentos. | Teste unitário da tabela; teste de integração com pagamento em parte, com desconto e estornado. |
| **INV-003** | O CSV e o PDF de um mesmo pedido têm as mesmas linhas e os mesmos totais. | Teste unitário da tabela, como nos outros relatórios. |
| **INV-004** | A exportação do Catálogo traz exatamente os itens que a lista mostra com os mesmos filtros, sem o limite da página. | Teste de integração comparando a lista e o arquivo, com mais de uma página. |
| **INV-005** | Quem não tem a permissão de cada arquivo é recusado no servidor: o relatório de compras exige *Estoque: ver* e *Financeiro: ver*; a exportação do Catálogo, *Catálogo: ver* e *Estoque: ver*. | Teste de integração com permissões customizadas. |
| **INV-006** | Os arquivos só trazem dados do próprio negócio. | Teste de integração com dois negócios. |
| **INV-007** | Gerar os arquivos não altera nenhum dado. | Teste de integração comparando os dados antes e depois. |

---

## 7. Modelo de domínio envolvido

| Entidade | Uso | Mudança |
|---|---|---|
| `Compra` | Número, data, situação, fornecedor, documento, valores, condição, cancelamento | Nenhuma |
| `ItemCompra` | Produto, quantidade e custo unitário de cada linha | Nenhuma |
| `ContaPagarReceber` e pagamentos | Pago e a pagar das contas da compra | Nenhuma |
| `Fornecedor` | Nome, ou o anonimizado | Nenhuma |
| `Item`, `Subcategoria`, `MaterialServico` | Colunas da exportação do Catálogo | Nenhuma |

**Sem mudança no schema** e sem migração.

---

## 8. Impacto arquitetural

- `src/lib/dominio/relatorios.ts`: o relatório "compras" na lista dos relatórios, com o nome do arquivo.
- `src/lib/db/relatorios.ts`: a consulta das compras do período, com os produtos e as contas, numa ida ao banco por arquivo.
- `src/lib/relatorios/tabelas.ts`: as tabelas "Compras" e "Catálogo", reaproveitando os geradores de CSV e PDF.
- `src/lib/relatorios/servicos.ts`: a permissão do relatório de compras (Estoque e Financeiro — ver).
- `src/lib/db/catalogo.ts`: a listagem do Catálogo sem a paginação, com os mesmos filtros da tela, para o arquivo.
- Rota do arquivo do Catálogo (por exemplo, `/catalogo/exportar`), com a guarda de permissão e de suporte no servidor, como a do inventário.
- Telas: o "Compras" na tela dos Relatórios e o botão "Exportar" no Catálogo.
- Sem tabela nova, sem permissão nova, sem integração externa e sem mudança na Política de Privacidade (nada novo é guardado).

---

## 9. Contratos necessários (conceituais)

| Contrato | Entrada | Saída | Erros |
|---|---|---|---|
| **Exportar relatório** (SPEC-013) | relatório `compras`, formato (`csv` ou `pdf`), período | o arquivo `he-compras-…` | `Plano`; `SemPermissao`; `PeriodoInvalido`; `ForaDoSuporte` |
| **Compras do período** (dados) | período | compras com fornecedor, produtos e o pago e o a pagar das contas | — |
| **Tabela de compras** (função pura) | compras | colunas, linhas e totais | — |
| **Exportar o Catálogo** | formato, filtros da lista | o arquivo `he-catalogo-…` | `SemPermissao`; `ForaDoSuporte` |
| **Tabela do Catálogo** (função pura) | itens, se mostra o estoque, formato | colunas, linhas e totais | — |

---

## 10. Requisitos não funcionais aplicáveis

| RNF | Aplicação nesta Spec | Verificação |
|---|---|---|
| **RNF01** | Botões e menus de exportação nos Relatórios e no Catálogo em 390, 768 e 1440 px, sem rolagem horizontal. | Capturas em 390, 768 e 1440 px, claro e escuro, em build de produção com login; axe sem violações. |
| **RNF02** | Arquivos isolados por negócio. | INV-006. |
| **RNF04** | Nada novo é guardado; os arquivos são gerados na hora e não ficam no servidor. | Revisão do código. |
| **RNF06** | Relatório de compras de 12 meses com 1.000 compras e exportação do Catálogo com 1.000 itens em até 3 s cada, no build local. | Medição no build local. |

---

## 11. Critérios de aceitação

**CA-01 — Relatório de compras.** Dadas, em novembro, as compras nº 1 (a prazo, R$ 220,00, paga) e nº 2 (à vista, R$ 150,00, a pagar) da fornecedora e a nº 3 de outro fornecedor, cancelada, quando alguém do plano pago baixa o CSV de Compras de "Mês passado" em dezembro, então o arquivo traz as três compras com as colunas da seção 5.2, a nº 3 como "Cancelada" com o motivo, e o total de R$ 370,00, com pago de R$ 220,00 e a pagar de R$ 150,00.

**CA-02 — Produtos.** Dada a compra nº 1 com 100 Embalagens P a R$ 1,20 e 50 Embalagens G a R$ 2,00, então a coluna de produtos mostra os dois, com quantidade e custo unitário; no PDF, a coluna continua nas linhas de baixo.

**CA-03 — Pagamento em parte.** Dada uma compra de R$ 300,00 com a entrada de R$ 100,00 paga com desconto de R$ 5,00 e duas parcelas abertas, então o "Pago" é R$ 95,00 e o "A pagar" é R$ 200,00.

**CA-04 — Período.** Dadas compras em 31/10 e 01/11, quando o relatório é de novembro, então só a de 01/11 aparece.

**CA-05 — Permissões do relatório.** Dado um membro com *Financeiro: ver* sem *Estoque: ver*, então "Compras" não aparece nos Relatórios, e a rota do arquivo leva à página "sem acesso". No plano gratuito, a rota leva à oferta do plano pago.

**CA-06 — Exportar o Catálogo.** Dado um Catálogo com 3 produtos e 2 serviços, quando alguém com *Catálogo: ver* e *Estoque: ver* exporta o CSV sem filtros, então o arquivo traz os 5 itens com as colunas da seção 5.3 e o total "3 produtos, 2 serviços".

**CA-07 — Filtros.** Dada a lista filtrada pela categoria Acessórios, com 60 itens em mais de uma página, quando alguém exporta, então o arquivo traz os 60 itens, e nenhum de outra categoria. Na lista de arquivados, o arquivo traz só os arquivados.

**CA-08 — Permissões da exportação.** Dado um membro com *Catálogo: ver* sem *Estoque: ver*, então o botão "Exportar" não aparece no Catálogo, e a rota do arquivo leva à página "sem acesso".

**CA-09 — Planos.** Dado um negócio do plano gratuito, então a exportação do Catálogo funciona, e o relatório de compras não.

**CA-10 — Suporte e suspensão.** Dado o Administrador em modo suporte, então o botão do Catálogo não aparece e as duas rotas recusam. Dado um negócio suspenso no plano pago, então os dois arquivos saem.

**CA-11 — Visual.** Dadas a tela dos Relatórios e a lista do Catálogo com os botões novos, em 390, 768 e 1440 px, claro e escuro, então nada rola na horizontal, e o axe não aponta violações.

---

## 12. Casos de teste derivados

| # | Teste | Tipo | Cobre |
|---|---|---|---|
| T01 | Tabela de compras: colunas, produtos, situação, pago e a pagar com desconto e acréscimo, totais sem as canceladas; CSV e PDF iguais | Unitário | CA-01, CA-02, CA-03, INV-002, INV-003 |
| T02 | Compras do período no banco: data na borda do período, canceladas, fornecedor anonimizado, pagamento em parte e estornado; outro negócio fora | Integração | CA-01, CA-03, CA-04, INV-001, INV-006 |
| T03 | Permissões e plano do relatório de compras, inclusive pela rota | Integração | CA-05, CA-09 |
| T04 | Tabela do Catálogo: colunas, custo do serviço com materiais, "Sem preço", estoque vazio no serviço, PDF sem materiais | Unitário | CA-06, INV-003 |
| T05 | Exportação do Catálogo no banco com os filtros da lista, mais de uma página, arquivados e permissões customizadas; outro negócio fora; nada alterado | Integração | CA-07, CA-08, INV-004, INV-005, INV-006, INV-007 |
| T06 | Suporte e negócio suspenso nas duas rotas | Integração | CA-10 |
| T07 | Roteiro no navegador: baixar os dois arquivos em CSV e PDF, abrir o CSV numa planilha e o PDF, conferir com as telas de Compras e do Catálogo | Manual com captura | CA-01 a CA-10 |
| T08 | Telas em 390, 768 e 1440 px, claro e escuro, em build de produção com login, e axe | Manual com captura | CA-11 |
| T09 | Homologação: as compras do mês e o Catálogo do negócio de teste, conferidos com as telas | Manual (uma vez) | CA-01 a CA-10 |

---

## 13. Questões em aberto

A equipe decide cada questão na entrevista. A opção recomendada é só um ponto de partida.

### OPEN-001 — Uma Spec ou duas

- **(a) Uma Spec só,** com o relatório de compras e a exportação do Catálogo, como a pendência 12 do Mapa os registrou.
- **(b) Duas Specs:** esta fica só com o relatório de compras, e a exportação do Catálogo vira a SPEC-031.

**Recomendada: (a).** As duas são exportações em CSV e PDF com os mesmos geradores, sem mudança no banco, e juntas cabem em duas etapas pequenas (seção 14).

**Decisão (14/12/2026): (a).** Uma Spec só, com o relatório de compras e a exportação do Catálogo (escolha da equipe).

### OPEN-002 — Linhas do relatório de compras

- **(a) Uma linha por compra,** com os produtos numa coluna, como o relatório de Vendas.
- **(b) Uma linha por produto de cada compra,** com os dados da compra repetidos em cada linha. Serve para somar por produto na planilha, mas o frete, o total e as contas da compra se repetem, e a soma da coluna de total fica errada.
- **(c) As duas:** o CSV com uma linha por produto e o PDF com uma linha por compra.

**Recomendada: (a).** Segue o padrão do relatório de Vendas, e o total da coluna é o total das compras. Se a contabilidade pedir as compras por produto, ele pode entrar depois como outro relatório.

**Decisão (14/12/2026): (a).**

### OPEN-003 — Plano, lugar e permissão do relatório de compras

- **(a) Nos Relatórios do plano pago,** com *Estoque: ver* **e** *Financeiro: ver*, as mesmas da lista de Compras (SPEC-027, OPEN-007).
- **(b) Nos Relatórios, nos dois planos.** Muda a regra de que os relatórios exportáveis são do plano pago (RF47, RF71).
- **(c) Botão de CSV na própria lista de Compras,** nos dois planos, com os filtros da lista.

**Recomendada: (a).** Segue o padrão dos Relatórios (RF71) e a proposta da pendência 12, sem regra nova de plano.

**Decisão (14/12/2026): (a).**

### OPEN-004 — Compras canceladas no relatório

- **(a) Entram,** com a situação "Cancelada" e o motivo, fora dos totais, como as vendas canceladas no relatório de Vendas.
- **(b) Não entram.**

**Recomendada: (a).** A contabilidade vê que a nota foi registrada e desfeita, e o total continua certo.

**Decisão (14/12/2026): (a).**

### OPEN-005 — Contas da compra no relatório

- **(a) "Pago" e "A pagar"** de cada compra, na hora da geração (seção 5.2).
- **(b) As contas uma a uma,** com vencimento e situação, numa coluna que quebra no PDF.
- **(c) Sem as contas:** elas já saem no relatório de Contas.

**Recomendada: (a).** Responde "quanto ainda devo desta compra" sem repetir o relatório de Contas, que já traz cada conta com os pagamentos.

**Decisão (14/12/2026): (a).**

### OPEN-006 — Onde fica e em qual plano a exportação do Catálogo

- **(a) Botão "Exportar" na lista do Catálogo, nos dois planos,** como o inventário (SPEC-025). Altera o RF47.
- **(b) Relatório "Catálogo" nos Relatórios, só no plano pago.**

**Recomendada: (a).** É o cadastro do próprio negócio, não um relatório de período, e a usuária que pediu precisa dele para conferir e revisar o cadastro. Exportar os próprios dados não deveria depender do plano, como o inventário.

**Decisão (14/12/2026): (a).**

### OPEN-007 — Colunas da exportação do Catálogo

- **(a) Completas:** código, nome, tipo, categoria, subcategoria, unidade, NCM, custo, preço, comissão, estoque e mínimo, materiais dos serviços e situação (seção 5.3).
- **(b) Enxutas:** código, nome, tipo, categoria, unidade, NCM, custo, preço e estoque.

**Recomendada: (a).** São os campos que a pendência 12 citou, mais os que o cadastro já tem. Numa planilha, sobrar coluna é melhor que faltar.

**Decisão (14/12/2026): (a).**

### OPEN-008 — Formato da exportação do Catálogo

- **(a) CSV e PDF,** com o PDF sem a coluna de materiais, para caber na página.
- **(b) Só CSV.**
- **(c) CSV e PDF com as mesmas colunas,** com o PDF em letra menor.

**Recomendada: (a).** O CSV serve para a planilha e para levar a outro sistema; o PDF, para imprimir e conferir. Os materiais, que podem ser muitos, ficam no CSV.

**Decisão (14/12/2026): (a).**

### OPEN-009 — Quais itens entram na exportação do Catálogo

- **(a) Os da lista, com a busca e os filtros aplicados,** inclusive a lista de arquivados.
- **(b) Sempre todos os itens ativos,** sem filtro.
- **(c) Todos os itens, ativos e arquivados,** com a coluna de situação.

**Recomendada: (a).** Quem filtrou a categoria Acessórios espera receber os Acessórios. Sem filtros, sai o Catálogo inteiro dos ativos, que é a (b).

**Decisão (14/12/2026): (a).**

### OPEN-010 — Quem exporta o Catálogo e as colunas de estoque

- **(a) Quem tem *Catálogo: ver*;** as colunas de estoque e de mínimo só para quem também tem *Estoque: ver*.
- **(b) Só quem tem *Catálogo: ver* e *Estoque: ver*,** como o inventário (SPEC-025).
- **(c) Só quem tem *Catálogo: editar*.**

**Recomendada: (a).** Quem vê o Catálogo já vê o custo e o preço na tela, e o arquivo não mostra nada além disso. O estoque fica de fora para quem não pode vê-lo.

**Decisão (14/12/2026): (b).** Escolha da equipe: a exportação do Catálogo exige *Catálogo: ver* e *Estoque: ver*, como o inventário, e o arquivo traz sempre as colunas de estoque.

**Decisões derivadas da baseline (sem questão nova):**
- **CSV** no padrão brasileiro dos Relatórios e **PDF** com o gerador deles (SPEC-013, OPEN-002 e OPEN-006);
- **modo suporte:** nenhum dos dois arquivos (RN37 e PR #87);
- **negócio suspenso:** os dois arquivos continuam, porque são leitura (RN39);
- **fornecedor anonimizado** sai como nas telas (SPEC-026);
- **nome e código** do produto são os atuais, como na rentabilidade e no inventário (SPEC-024, SPEC-025);
- **sem mudança na Política de Privacidade:** nada novo é guardado, e os arquivos são gerados na hora.

---

## 14. Definition of Done da Spec

A SPEC-030 estará concluída quando:

- [x] as questões OPEN-001 a OPEN-010 tiverem sido decididas e registradas (14/12/2026), com a baseline ajustada (RF92 incluído; RF71 e RF47 alterados);
- [x] todos os critérios de aceitação (CA-01 a CA-11) estiverem implementados;
- [x] todos os invariantes (INV-001 a INV-007) estiverem preservados;
- [x] os testes derivados (T01 a T09) estiverem aprovados, com o CI verde em cada PR (a T09, homologação, em 15/12/2026);
- [x] os RNFs aplicáveis (RNF01, RNF02, RNF04, RNF06) tiverem sido verificados como descrito na seção 10 (o RNF06 em 15/12/2026);
- [x] não existir divergência conhecida entre a implementação e esta Spec;
- [x] toda divergência em relação à baseline tiver sido explicitamente analisada e registrada nos documentos.

**Implementação por etapas (prevista):** (1) relatório "Compras" nos Relatórios; (2) exportação do Catálogo; (3) roteiro, evidências e homologação. Cada etapa num PR de até cerca de 400 linhas.

**Etapa 1 (14/12/2026)** — relatório "Compras" nos Relatórios, em CSV e PDF ([evidências](evidencias/SPEC-030/README.md#etapa-1--relatório-compras-14122026)): CA-01 a CA-05 e CA-09 (parte do relatório), INV-001, INV-002, INV-003, INV-006 e INV-007 (no relatório), T01 a T03. Sem divergência com a Spec ou a baseline. Notas de implementação, dentro do que a Spec deixa em aberto:
- os produtos de cada compra saem em ordem alfabética, e o código vem antes do nome separado por " · ", como nas telas;
- a cancelada sai como "Cancelada em DD/MM/AAAA: motivo", com o pago e o a pagar zerados (as contas dela são canceladas e os pagamentos, estornados);
- no PDF, a coluna Fornecedor corta os nomes longos com reticências, como no relatório de Contas; o CSV traz o nome inteiro;
- a oferta do plano pago na tela dos Relatórios passou a citar as compras.

**Etapa 2 (14/12/2026)** — exportação do Catálogo, em CSV e PDF ([evidências](evidencias/SPEC-030/README.md#etapa-2--exportação-do-catálogo-14122026)): CA-06 a CA-10 (parte do Catálogo) e CA-11 (parte do Catálogo), INV-003 a INV-007 (na exportação), T04 e T05; T06 em parte (a guarda do suporte é conferida no código da rota e da tela, e o negócio suspenso não tem guarda nova, porque a exportação é leitura). Sem divergência com a Spec ou a baseline. Notas de implementação, dentro do que a Spec deixa em aberto:
- o "Exportar" é uma linha acima da lista, com o texto "Exportar a lista com os filtros aplicados" e os botões CSV e PDF, como a exportação dos Relatórios: no celular, os botões ficam embaixo do texto (padrão da etapa 1); a Spec fala em botão com as opções; a equipe decidiu manter os dois botões, CSV e PDF, como nos Relatórios (14/12/2026);
- a lista do Catálogo não tem paginação, mas mostra no máximo 1.000 itens; o arquivo não tem esse limite e usa a mesma consulta e a mesma ordem da tela (INV-004);
- o mínimo é o mesmo da tela do Estoque: o manual, ou o sugerido pelo consumo;
- o cabeçalho do PDF mostra o filtro como "Itens ativos · Categoria: Acessórios › Brincos", e a busca, quando há, cortada em 30 letras;
- o formato inválido na rota volta para a lista, com os mesmos filtros.

**Etapa 3 (15/12/2026)** — homologação e desempenho ([evidências](evidencias/SPEC-030/README.md#homologação-t09-15122026)):
- **Desempenho (RNF06).** No build local, o relatório de compras de 12 meses com 1.000 compras saiu em até 0,14 s no CSV e 0,71 s no PDF, e o Catálogo com 1.000 itens, em até 0,05 s no CSV e 0,36 s no PDF (meta: 3 s cada).
- **Homologação (T09).** O roteiro está em [`evidencias/SPEC-030/homologacao.md`](evidencias/SPEC-030/homologacao.md). A equipe conferiu, no negócio de teste, o relatório "Compras" de novembro (7 compras, 2 canceladas, total de R$ 509,55, com R$ 73,55 pagos e R$ 436,00 a pagar, iguais às contas), o de dezembro vazio e com uma compra cancelada, o período de um dia e a exportação do Catálogo sem filtros e com categoria, busca e tipo, com os números da tela. O passo dos arquivados foi pulado, porque o negócio de teste não tem itens arquivados.
- **Correção no celular.** A homologação achou uma rolagem para o lado nos Relatórios no celular (CA-11), anterior a esta Spec: a grade dos cartões do ranking crescia até caber o nome mais longo. A equipe decidiu corrigir num PR `fix/` (15/12/2026, PR #198). Na revisão, pediu também que o nome longo aparecesse inteiro, quebrando em linhas, o que vale para o Painel. O passo foi refeito e aprovado.

**T09 aprovada; SPEC-030 concluída.**

**Regra fundamental:** a implementação obedece a esta Spec aprovada. Se surgir conflito entre código, Spec e documentos de modelagem, o comportamento não é alterado em silêncio. A divergência é registrada com duas propostas, (1) corrigir a implementação ou (2) alterar a baseline, e a decisão é da equipe.
