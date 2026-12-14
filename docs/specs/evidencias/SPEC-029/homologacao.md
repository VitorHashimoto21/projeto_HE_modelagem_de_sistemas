# Homologação final da SPEC-029 (T11) — roteiro para a equipe

> **Resultado (14/12/2026):** ✅ todos os passos aprovados, sem divergência. As vendas foram feitas em 13/12/2026, e os débitos foram recebidos sozinhos em 14/12/2026. Os números, as capturas e as observações estão no [README](README.md#homologação-final-t11-14122026).

Este roteiro fecha a SPEC-029 no ambiente de **homologação** (a DEVELOP publicada em <https://he-homol.vercel.app>). As etapas 1 a 3 já foram homologadas uma a uma ([README](README.md)). A T11 (seção 12 da Spec) confere tudo junto, com **vendas do dia a dia do negócio de teste**:
- o Pix a confirmar;
- o Dinheiro recebido agora;
- o débito com a taxa;
- um pagamento com data combinada;
- uma venda esquecida do mês anterior.

Use só o **negócio de teste** (Studio Raiz Cabelo e…), com o Dono. Para cada passo:
- marque o resultado;
- guarde as capturas em `docs/specs/evidencias/SPEC-029/homologacao/`, com o nome `t11_<passo>_<descrição>.png` (por exemplo, `t11_1-2_conta_do_pix.png`).

Se preferir, suba as capturas num branch, como nas etapas anteriores. **Eu cubro o nome do Dono e os nomes dos clientes antes de registrar.**

## 0. Antes de começar

| Item | O que fazer |
|---|---|
| Taxa da maquininha | Em Calculadora › Parâmetros, anote a **taxa média da maquininha**. Os valores esperados abaixo usam essa taxa. |
| Caixa | Anote o **saldo** e o **"Hoje"** da faixa do caixa, no topo das telas. |
| RBT12 | Na Calculadora, anote o **RBT12**, que aparece em "Faturamento médio mensal". |
| Vendas | Use serviços e produtos do Catálogo com valores plausíveis, de preferência com um cliente. |

## 1. Pix a confirmar (CA-01, CA-11)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 1.1 | **Nova venda** no PIX, **sem** "Recebido agora" | "Venda nº N registrada. A receber: R$ …". O saldo e o "Hoje" da faixa **não mudam**. | ✅ |
| 1.2 | Abrir o detalhe da venda | O PIX "A receber em {hoje}", com "Registrar recebimento" | ✅ |
| 1.3 | **Registrar recebimento** | A conta "Venda nº N — PIX" abre com a forma **Pix já escolhida** | ✅ |
| 1.4 | Registrar o valor inteiro | A conta fica "Recebida". O saldo e o "Hoje" da faixa sobem o valor da venda. | ✅ |

## 2. Dinheiro recebido agora (CA-02)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 2.1 | **Nova venda** em Dinheiro, com **"Recebido agora"** marcado (vem marcado) | "Venda nº N registrada.", sem valor a receber. O saldo sobe na hora. | ✅ |
| 2.2 | Abrir o detalhe da venda | O Dinheiro "Recebido em {hoje}" | ✅ |
| 2.3 | Abrir a conta "Venda nº N — Dinheiro" no Financeiro | Quitada, com o recebimento de hoje, na forma Dinheiro, por você | ✅ |

## 3. Débito com a taxa (CA-05)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 3.1 | **Nova venda** no Débito | O texto do cartão: recebido sozinho no dia seguinte, com a taxa. O caixa não muda. A conta "Venda nº N — Débito" vence **amanhã**. | ✅ |
| 3.2 | **No dia seguinte**, abrir o Financeiro ou o Painel | A conta fica "Recebida", com o valor menos a taxa no caixa, o desconto "Taxa da maquininha", a forma Débito e "Recebido automaticamente" | ✅ |

Se quiser fechar no mesmo dia, mude o vencimento da conta para hoje (passo 4.3). A conferência recebe a conta na hora, com a taxa, como na homologação da etapa 3a.

## 4. Pagamento com data combinada (CA-04, CA-08)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 4.1 | **Nova venda** com duas formas: uma parte no PIX com "Recebido agora" e o resto no PIX ou na Transferência, com **"Recebimento em"** numa data combinada deste mês ou do próximo | Duas contas: a primeira recebida e a segunda "A receber em {data combinada}" | ✅ |
| 4.2 | No **Painel**, "Caixa nos próximos meses" | A entrada da segunda conta aparece no mês da data combinada | ✅ |
| 4.3 | Na conta da segunda parte, **Mudar vencimento** para outra data | A conta e a venda passam a vencer na nova data, com "Vencimento mudado de … para … em … por …" no detalhe da conta | ✅ |

## 5. Venda esquecida do mês anterior (CA-09, CA-10)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 5.1 | **Nova venda** no Crédito em 2x ou 3x, com a **data da venda** no começo de novembro (por exemplo, 03/11/2026), e **Finalizar venda** | O diálogo "Registrar venda em novembro de 2026?" | ✅ |
| 5.2 | **Voltar** | Nada é gravado, e a venda continua na tela | ✅ |
| 5.3 | **Finalizar venda** e **Registrar mesmo assim** | A venda ganha o próximo número e fica com a data de novembro. A 1ª parcela, que venceu em dezembro antes de hoje, já sai "Recebida", com a taxa, na data do vencimento. As outras ficam "A receber". | ✅ |
| 5.4 | **Vendas**, com o período de novembro | A venda aparece no dia em que aconteceu | ✅ |
| 5.5 | **Calculadora** | O RBT12 subiu o valor da venda | ✅ |

## 6. No celular (CA-16)

| # | Passo | Esperado | ✓ |
|---|---|---|---|
| 6.1 | Abrir a Nova venda com duas formas, o detalhe de uma venda e o "Mudar vencimento" no celular | Nada corta nem rola para o lado | ✅ |

**Depois:** as vendas podem ficar no negócio de teste. Se alguma não deve ficar, cancele-a pelo detalhe ("Cancelar venda"). A conta não recebida é cancelada, e o reembolso vale só para o que foi recebido (CA-12).
