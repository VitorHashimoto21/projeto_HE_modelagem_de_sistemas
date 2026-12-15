# Homologação da SPEC-030 (T09) — roteiro para a equipe

> **Resultado (15/12/2026):** ✅ todos os passos aprovados. O 4.4 foi pulado, porque o negócio de teste não tem itens arquivados. O 5.1 achou uma rolagem para o lado nos Relatórios no celular; ela foi corrigida no PR #198, e o passo foi refeito e aprovado. Os números, as capturas e as observações estão no [README](README.md#homologação-t09-15122026).

Este roteiro fecha a SPEC-030 no ambiente de **homologação** (a DEVELOP publicada em <https://he-homol.vercel.app>). As etapas 1 (relatório "Compras", PR #195) e 2 (exportação do Catálogo, PR #196) já foram verificadas em build local ([README](README.md)). A T09 (seção 12 da Spec) confere as duas com **os dados do negócio de teste**:
- as compras de novembro e de dezembro, no relatório "Compras", em CSV e PDF;
- o Catálogo, em CSV e PDF, com e sem filtros;
- os botões no celular.

Use só o **negócio de teste** (Studio Raiz Cabelo e…), com o Dono. Para cada passo:
- marque o resultado;
- guarde as capturas com o nome `t09_<passo>_<descrição>.png` (por exemplo, `t09_1-2_csv_compras_novembro.png`);
- guarde também os **arquivos baixados** (CSV e PDF), com o mesmo padrão de nome (por exemplo, `t09_1-2_compras_novembro.csv`).

Suba as capturas e os arquivos num branch `temp/capturas-spec-030-homologacao`, como nas Specs anteriores. **Eu confiro cada passo e cubro o nome do Dono, os nomes e os dados dos fornecedores e o CNPJ antes de registrar.** Nos CSVs, troco os nomes por "Fornecedor A", "Fornecedor B"; dos PDFs, entra uma captura com a tarja.

O desempenho (RNF06: 1.000 compras e 1.000 itens em até 3 s cada) não faz parte deste roteiro: eu meço no build local, num banco à parte, e registro junto.

## 0. Antes de começar

| Item | O que fazer |
|---|---|
| Plano | Confira em Configurações › Plano que o negócio de teste está no **plano pago**. O relatório "Compras" é do plano pago (RF71); a exportação do Catálogo vale nos dois. |
| Planilha | Tenha à mão o Excel, o LibreOffice ou o Google Planilhas para abrir o CSV, e um leitor de PDF. |
| Compras de novembro | Em **Compras**, com o período de novembro, anote o número, a data, o total e a situação de cada compra (as de teste da SPEC-027, nº 6 e nº 7, devem estar lá) e o total da lista. |
| Contas das compras | Em Financeiro › Contas, origem "Compra", anote, de cada compra de novembro, quanto já foi pago e quanto falta. |
| Catálogo | Em **Catálogo**, sem filtros, anote quantos produtos e quantos serviços aparecem. Escolha 2 produtos (de preferência o Shampoo e o Condicionador Phytoervas) e 1 serviço com materiais, e anote o código, o custo, o preço e a comissão de cada um. No **Estoque**, anote o saldo e o mínimo dos 2 produtos. |

## 1. Relatório de compras de novembro (CA-01, CA-02, CA-03)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 1.1 | **Relatórios**, período **"Mês passado"** | Na seção "Exportar", a linha **"Compras"** aparece depois de Contas, com os botões CSV e PDF | ✅ |
| 1.2 | Baixar o **CSV de Compras** e abrir na planilha | O arquivo se chama `he-compras-2026-11-01-a-2026-11-30.csv` e abre com os acentos certos e uma coluna por campo. Há **uma linha por compra** de novembro, nas colunas Nº, Data, Situação, Fornecedor, Documento, Produtos, Produtos (R$), Frete, Outras despesas, Desconto, Total, Forma de pagar, Pago e A pagar. Por último, a linha de total. | ✅ |
| 1.3 | Conferir os **produtos** da compra nº 6 | "4 × Shampoo Phytoervas Iluminador 500mL a 17,00; 6 × Condicionador Phytoervas Iluminador 500mL a 22,00" (com o código na frente, se o produto tiver), frete 10,00 e total 210,00 | ✅ |
| 1.4 | Conferir o **Documento** e a **Forma de pagar** | O nº da nota de cada compra (T14-001, T14-002), ou "Sem nota fiscal". A nº 6 como "Entrada + 2x" e a nº 7 como "À vista". | ✅ |
| 1.5 | Conferir o **Pago** e o **A pagar** de cada compra com o que você anotou no Financeiro | Batem. Em cada compra registrada, Pago + A pagar = Total, contando os descontos e os acréscimos dos pagamentos. | ✅ |
| 1.6 | Conferir a **linha de total** com a lista de Compras de novembro | A quantidade de compras registradas e o total batem com a lista. As canceladas, se houver, aparecem com "Cancelada em DD/MM/AAAA: motivo", ficam fora do total e têm o pago e o a pagar zerados. | ✅ |
| 1.7 | Baixar o **PDF de Compras** | `he-compras-2026-11-01-a-2026-11-30.pdf`, com o nome do negócio, o período e quando foi gerado no cabeçalho. As mesmas linhas e o mesmo total do CSV. Os produtos continuam nas linhas de baixo, dentro da compra. | ✅ |

## 2. Relatório de compras de dezembro, com uma compra cancelada (CA-01, CA-04)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 2.1 | **Relatórios**, período **"Este mês"**, e baixar o **PDF** e o **CSV de Compras**, antes de registrar qualquer compra em dezembro | Se não houver compras em dezembro: o PDF com o cabeçalho e "Nenhuma compra no período.", e o CSV só com os títulos das colunas e o total zerado. Se já houver, as compras de dezembro e nenhuma de novembro. | ✅ |
| 2.2 | Estoque › **Registrar compra** de teste: 1 unidade de um produto qualquer, do fornecedor de teste, documento "T09-001", à vista | "Compra nº N registrada." | ✅ |
| 2.3 | Abrir a compra e **Cancelar compra**, com o motivo "Teste da homologação" | A compra fica "Cancelada", com o motivo. O estoque e a conta voltam ao que eram. | ✅ |
| 2.4 | **Relatórios**, "Este mês", baixar o **CSV de Compras** | A compra nº N aparece como "Cancelada em {hoje}: Teste da homologação", com o pago e o a pagar zerados. O total conta "1 cancelada" e não soma o valor dela. | ✅ |
| 2.5 | Escolher as **datas** de um dia só, o dia da compra nº 6 (de-até no mesmo dia), e baixar o CSV | Só as compras com a data daquele dia; nenhuma do dia anterior nem do seguinte | ✅ |

## 3. Exportação do Catálogo sem filtros (CA-06)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 3.1 | Abrir o **Catálogo**, sem filtros | Acima da lista, a linha "**Exportar a lista** com os filtros aplicados", com os botões CSV e PDF | ✅ |
| 3.2 | Baixar o **CSV** e abrir na planilha | `he-catalogo-2026-12-DD.csv` (DD é o dia de hoje), com as colunas Código, Nome, Tipo, Categoria, Subcategoria, Unidade, NCM, Custo, Preço, Comissão %, Estoque, Mínimo, Materiais e Situação. Os itens ativos da lista e o total "N produtos, M serviços", com os números que você anotou. | ✅ |
| 3.3 | Conferir os **2 produtos** que você anotou | O código, o custo, o preço e a comissão iguais aos da tela; o estoque e o mínimo iguais aos do Estoque; o NCM e a unidade do cadastro; a situação "Ativo". | ✅ |
| 3.4 | Conferir o **serviço** que você anotou | O custo total com os materiais, como na lista do Catálogo; o estoque e o mínimo vazios; os materiais como "2 × Nome do material"; o NCM vazio. | ✅ |
| 3.5 | Se algum item não tiver preço oficial | O Preço dele sai como "Sem preço". | ✅ |
| 3.6 | Baixar o **PDF** | `he-catalogo-2026-12-DD.pdf`, deitado, com o nome do negócio, "Itens ativos" e quando foi gerado no cabeçalho. As mesmas linhas e o mesmo total do CSV, **sem a coluna de materiais**. | ✅ |

## 4. Exportação do Catálogo com filtros (CA-07)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 4.1 | Filtrar uma **categoria** (e uma subcategoria, se houver) e baixar o **PDF** | O cabeçalho mostra o filtro, como "Itens ativos · Categoria: Cabelo › Shampoos". Só os itens da lista filtrada, nenhum de outra categoria, e o total deles. | ✅ |
| 4.2 | **Buscar** uma palavra (por exemplo, "phyto") e baixar o **CSV** | Só os itens que a lista mostra com a busca | ✅ |
| 4.3 | Filtrar o **tipo** Serviço e baixar o CSV | Só os serviços, e o total "0 produtos, M serviços" | ✅ |
| 4.4 | Abrir os **itens arquivados** e baixar o CSV (pule se não houver arquivados) | Só os arquivados, com a situação "Arquivado" | ⏭️ (sem arquivados) |
| 4.5 | **Buscar** uma palavra que não existe (por exemplo, "zzzz") | A lista fica vazia, e os botões CSV e PDF ficam **desabilitados** | ✅ |

## 5. No celular (CA-11)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 5.1 | Abrir os **Relatórios** no celular e rolar até "Exportar" | Em cada relatório, inclusive "Compras", o nome fica em cima e os botões CSV e PDF embaixo. Nada corta nem rola para o lado. | ✅ (depois do PR #198) |
| 5.2 | Abrir o **Catálogo** no celular | O texto "Exportar a lista com os filtros aplicados" em cima e os botões CSV e PDF embaixo. Nada corta nem rola para o lado. | ✅ |
| 5.3 | Baixar um dos arquivos pelo celular | O arquivo baixa e abre | ✅ |

## 6. Opcional: outro membro (CA-05, CA-08)

Só se a equipe tiver o login de outro membro do negócio de teste. As permissões já foram conferidas no build local, nas etapas 1 e 2.

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 6.1 | Com o Dono, em Equipe, deixar o membro com *Financeiro: ver* e **sem** *Estoque: ver*. Entrar com o membro e abrir os Relatórios. | "Compras" não aparece na exportação | ✅ |
| 6.2 | Com o Dono, deixar o membro com *Catálogo: ver* e **sem** *Estoque: ver*. Entrar com o membro e abrir o Catálogo. | A linha "Exportar a lista" não aparece | ✅ |
| 6.3 | Com o Dono, **voltar as permissões** do membro ao que eram | As permissões de antes | ✅ |

**Depois:** a compra cancelada do passo 2 pode ficar no negócio de teste: ela não mexe no estoque nem no caixa. Os arquivos baixados não ficam no servidor (RNF04).
