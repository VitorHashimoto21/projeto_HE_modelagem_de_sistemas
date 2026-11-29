# Homologação final da SPEC-027 (T14) — roteiro para a equipe

> **Resultado (29/11/2026):** ✅ todos os passos aprovados, sem divergência. O inventário saiu com a posição de 29/11/2026, porque a tela não aceita datas futuras. Os números, as capturas e as observações estão no [README](README.md#homologação-final-t14-29112026).

Este roteiro fecha a SPEC-027 no ambiente de **homologação** (a DEVELOP publicada em <https://he-homol.vercel.app>). As etapas 1 a 3 já foram homologadas uma a uma ([README](README.md)). A T14 (seção 12 da Spec) confere tudo junto, com **compras reais do negócio de teste**: o estoque, as contas, o caixa, o custo e o **inventário do fim do mês**.

Use só o **negócio de teste** (Studio Raiz Cabelo e…), com o Dono. Para cada passo:
- marque o resultado;
- guarde as capturas em `docs/specs/evidencias/SPEC-027/homologacao/`, com o nome `t14_<passo>_<descrição>.png` (por exemplo, `t14_1-2_resumo.png`).

Se preferir, suba as capturas num branch, como nas etapas anteriores. **Eu cubro o nome do Dono, os nomes e os dados dos fornecedores e dos clientes antes de registrar.**

## 0. Antes de começar

| Item | O que fazer |
|---|---|
| Notas de compra | Separe duas ou três notas (ou pedidos) reais de fornecedores deste mês, com os produtos, as quantidades e os valores. Se não houver, use compras de teste com valores plausíveis. |
| Produtos | Os produtos das notas precisam estar no Catálogo como produtos físicos. Se faltar algum, use "Novo produto" na própria compra. |
| Antes | Anote o saldo do caixa e, de cada produto das notas, o saldo e o custo atuais (Estoque e Catálogo). |

## 1. Compra a prazo (com entrada, se a nota tiver)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 1.1 | Estoque › **Registrar compra**: fornecedor, nº da nota, produtos com a quantidade e o custo unitário da nota, frete e desconto se houver, "A prazo" com os vencimentos da nota | O total bate com o total da nota || ✅ |
| 1.2 | **Revisar** | Cada produto mostra o saldo de agora e o novo, e os três custos (atual, desta compra e médio), com o **médio marcado**. As contas a pagar batem com a entrada e as parcelas da nota. || ✅ |
| 1.3 | **Confirmar** | "Compra nº N registrada." e o aviso de revisar o preço na Calculadora para cada produto cujo custo mudou || ✅ |
| 1.4 | Conferir o **estoque** de cada produto | Saldo de antes + quantidade da nota. No histórico do produto: "Entrada — Compra nº N" || ✅ |
| 1.5 | Conferir as **contas a pagar** (Financeiro › Contas, origem "Compra") | Uma conta por parcela (e a entrada), com o fornecedor, o nº da nota e a categoria Fornecedores || ✅ |
| 1.6 | Conferir o **caixa** | Não mudou: a compra só sai do caixa quando cada conta é paga || ✅ |
| 1.7 | Conferir o **custo** de cada produto (Catálogo ou Calculadora) | O custo médio do resumo; quem escolheu outro custo vê o escolhido || ✅ |

## 2. Pagamento e compra à vista

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 2.1 | Pagar a entrada (ou a 1ª parcela) da compra do passo 1 no Financeiro, com a forma usada de verdade | O caixa sai na data do pagamento; a compra aparece como paga em parte || ✅ |
| 2.2 | Registrar uma compra **à vista** de outra nota e pagar a conta dela no Financeiro | Uma conta "Compra nº N — à vista" vencendo na data da compra; depois do pagamento, o caixa sai pelo total || ✅ |

## 3. Lista e ligações

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 3.1 | **Compras**: filtrar o fornecedor e o mês | Só as compras do fornecedor no mês, com o total comprado (sem as canceladas) || ✅ |
| 3.2 | Abrir o **fornecedor** | As compras dele e o total comprado || ✅ |
| 3.3 | Abrir o **detalhe** de uma compra | Os produtos, as contas com os pagamentos, as entradas no estoque e o registro (quem, quando) || ✅ |

## 4. Inventário do fim do mês (a partir de 30/11/2026)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 4.1 | Estoque › **Inventário**, com a data **30/11/2026** (o último dia do mês) | Cada produto das compras aparece com a quantidade ao fim do dia e o custo que vale nessa data, o mesmo que a compra deixou || ✅ (29/11) |
| 4.2 | Baixar o **CSV** e o **PDF** do inventário | Os mesmos números da tela. É o arquivo que vai para a contabilidade || ✅ |
| 4.3 | Conferir com as notas | Saldo de antes + compras − vendas do período = quantidade do inventário || ✅ |

## 5. No celular

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 5.1 | Abrir "Registrar compra", a lista e o detalhe no celular | Nada corta nem rola para o lado || ✅ |

**Depois:** se alguma compra do teste não deve ficar, cancele-a pelo detalhe ("Cancelar compra", com o motivo). O estoque, as contas, os pagamentos e o custo voltam (CA-12).
