# SPEC-029 — Recebimento das vendas pelo contas a receber

> **Status:** ✅ **Concluída em 14/12/2026.** Aprovada em 01/12/2026. A entrevista começou em 30/11/2026 e terminou em 01/12/2026. A equipe decidiu as questões em aberto (seção 13): a OPEN-001 por uma opção diferente da recomendada, e as demais pela recomendada:
> - **toda venda gera conta a receber**, inclusive a paga na hora, e o caixa só muda quando o recebimento é confirmado (OPEN-001, a pedido da usuária);
> - o **débito** vence no dia seguinte e é recebido sozinho, com a taxa da maquininha, como o crédito (OPEN-002);
> - a **data de recebimento** é escolhida em cada pagamento da venda e pode ser mudada depois, no Financeiro (OPEN-003);
> - a venda pode ter a data de até **90 dias atrás** (OPEN-004);
> - na venda com data antiga, as contas de cartão já vencidas são **recebidas na hora** (OPEN-005);
> - a venda num mês já encerrado mostra um **aviso** antes do registro (OPEN-006);
> - a baixa de estoque fica **na data da venda** (OPEN-007);
> - o número da venda segue a **ordem de registro** (OPEN-008);
> - confirmar o recebimento exige a **permissão do Financeiro** (OPEN-009);
> - a venda em Dinheiro vem com **"Recebido agora"** marcado (OPEN-010);
> - ao cancelar a venda, a **conta não recebida é cancelada**, sem reembolso (OPEN-011);
> - as **vendas já registradas ficam como estão** (OPEN-012).
>
> A baseline foi ajustada: RN45 nova; RF24, RF28, RF33, RN09, RN10 e RN12 alterados. **Implementada por etapas** (seção 14): as etapas 1 a 3 foram feitas e homologadas de 01/12/2026 a 04/12/2026, e a etapa 4 (roteiro final, desempenho e documentos), em 04/12/2026. A homologação final (T11) foi feita em 13 e 14/12/2026, com vendas do negócio de teste, sem divergência. As notas estão no fim da seção 9. Gerada conforme `docs/Prompt_SDD_Specs.pdf` (prompt complementar), a pedido da equipe. Origem: recomendações da usuária com CNPJ que usa o HE no dia a dia (14/11/2026), mais o pedido de 21/11/2026 de lançar no dia certo uma venda esquecida (pendência 11 do Mapa). É a segunda Spec dessas recomendações e usa o desconto da SPEC-028.
>
> **Mapa:** [`MAPA_DE_SPECS.md`](../MAPA_DE_SPECS.md)
> - **Altera:**
>   - [SPEC-008](SPEC-008.md): toda forma de pagamento gera conta a receber; forma Transferência; data de recebimento por pagamento; "Recebido agora"; data da venda de até 90 dias atrás (antes, 7 dias, OPEN-002 dela);
>   - [SPEC-009](SPEC-009.md): o recebimento automático passa a valer também para o débito e nunca para as outras formas; o vencimento da conta de venda aberta pode ser mudado;
>   - [SPEC-011](SPEC-011.md): o cancelamento avisa o que ainda não foi recebido;
>   - [SPEC-028](SPEC-028.md): a taxa da maquininha passa a valer também nas contas do débito (OPEN-004 dela).
> - **Usa:** [SPEC-005](SPEC-005.md) (permissões), [SPEC-007](SPEC-007.md) (movimentações de estoque), [SPEC-010](SPEC-010.md) (taxa média, RBT12 e Calculadora), [SPEC-012](SPEC-012.md) (Painel), [SPEC-013](SPEC-013.md) (relatórios), [SPEC-014](SPEC-014.md) (exportação), [SPEC-016](SPEC-016.md) (faixa do caixa e componentes), [SPEC-018](SPEC-018.md) e [SPEC-019](SPEC-019.md) (modo suporte e negócio suspenso), [SPEC-025](SPEC-025.md) (inventário numa data) e [SPEC-026](SPEC-026.md) (forma do recebimento, filtros e origem das contas).

---

## 1. Identificação

| Campo | Valor |
|---|---|
| **ID** | SPEC-029 |
| **Nome** | Recebimento das vendas pelo contas a receber |
| **Objetivo** | Fazer **toda venda gerar conta a receber**, inclusive a paga na hora, para alguém confirmar o recebimento. O caixa só muda com o recebimento confirmado. Cada pagamento da venda tem a sua data de recebimento, que pode ser mudada depois. O débito é recebido sozinho no dia seguinte, com a taxa da maquininha. A venda ganha a forma Transferência e pode ser registrada com a data de até 90 dias atrás. |
| **Valor entregue** | O caixa bate com o banco: o Pix que ainda não caiu não aparece como recebido, a parte combinada para depois fica em aberto com a data certa, e a taxa do débito sai sozinha. A venda esquecida é lançada no dia em que aconteceu. |

### O que muda nas vendas

Hoje, os pagamentos em Dinheiro, Pix e Débito entram direto no caixa ao registrar a venda, pelo valor cheio. Só o Crédito vira contas a receber, uma por parcela, recebidas sozinhas em cada vencimento com a taxa da maquininha (SPEC-028). A venda aceita a data de até 7 dias atrás.

Com esta Spec:
- **Toda forma vira conta a receber:** Dinheiro, Pix, Transferência, Débito e Crédito.
- **O caixa só muda no recebimento confirmado:**
  - no Financeiro, por quem pode registrar recebimentos;
  - ou já no registro da venda, com **"Recebido agora"**, que vem marcado no Dinheiro.
  - Quem só vende, sem acesso ao Financeiro, registra a venda, e o recebimento fica para quem tem a permissão.
- **Data de recebimento:** em Dinheiro, Pix e Transferência, cada pagamento tem a sua data, com o padrão no dia da venda. Depois, o vencimento da conta aberta pode ser mudado no Financeiro.
- **Cartões:** o Débito vence no dia seguinte, e o Crédito, uma vez por mês, como hoje. Os dois são recebidos sozinhos no vencimento, com a taxa média da maquininha.
- **Venda com data antiga:** até 90 dias atrás, com aviso quando a data é de um mês que já terminou.

### Exemplo que originou a Spec

Uma loja vende R$ 300,00 em 01/12/2026. O cliente paga R$ 100,00 no Pix na hora, combina mais R$ 100,00 no Pix para 10/12 e passa R$ 100,00 no débito. A maquininha cobra 2%, e a taxa média informada na Calculadora é de 2,00%. Os valores são fictícios.
- **Hoje:**
  - os R$ 200,00 do Pix e do Débito entram no caixa na hora, inclusive os R$ 100,00 que só vão cair em 10/12;
  - o débito entra pelo valor cheio, R$ 100,00, mas a maquininha deposita R$ 98,00;
  - não há onde registrar que a segunda parte do Pix fica para 10/12.
- **Com esta Spec:**
  - nascem três contas a receber: o Pix de R$ 100,00 vencendo em 01/12, o Pix de R$ 100,00 vencendo em 10/12 e o Débito de R$ 100,00 vencendo em 02/12;
  - quem fez a venda e pode registrar recebimentos marca "Recebido agora" no primeiro Pix, e o caixa ganha R$ 100,00. Se não puder, a dona confirma depois, no Financeiro;
  - em 02/12, o débito é recebido sozinho: R$ 98,00 no caixa e R$ 2,00 de desconto, "Taxa da maquininha";
  - o Pix de 10/12 fica em aberto até alguém confirmar. Se o cliente pedir mais prazo, a dona muda o vencimento para 15/12.

Em outro dia, a dona percebe que esqueceu de lançar uma venda em Dinheiro de 20/11. Ela registra a venda com a data de 20/11, e o HE avisa que a venda entra em novembro, que já terminou. Com "Recebido agora", o dinheiro entra no caixa de 20/11, e a baixa de estoque fica nessa data.

---

## 2. Rastreabilidade

| Tipo | Itens | Como esta Spec atende / altera |
|---|---|---|
| **RF** | RF24 | **Alterado:** a venda ganha a forma **Transferência**. |
| | RF28 | **Alterado:** as parcelas do crédito continuam mensais a partir da data da venda; o débito vence no dia seguinte; Dinheiro, Pix e Transferência vencem na data de recebimento escolhida. O vencimento da conta de venda aberta pode ser mudado depois (RN45). |
| | RF33 | **Alterado:** toda venda gera automaticamente as contas a receber dos pagamentos; o caixa recebe o valor quando o recebimento é confirmado. |
| | RF25, RF26, RF27 | Usados: pagamento misto, inclusive com a mesma forma repetida (por exemplo, dois Pix com datas diferentes); soma igual ao total; crédito em até 12x. |
| | RF29, RF31, RF32 | Usados: o recebimento confirmado é um pagamento de conta, com a forma, no caixa, na categoria Vendas. |
| | RF39 | Usado: o RBT12 continua pela data e pelo valor da venda, recebida ou não. |
| | RF51 | Usado: a taxa média da maquininha passa a ser descontada também no recebimento do débito. |
| | RF65, RF66 | Usados: cancelamento e troca, com o aviso do que não foi recebido. |
| | RF68 | Usado: as contas das vendas entram na projeção de caixa pelo vencimento. |
| **RN** | **RN45** (nova) | Recebimento das vendas: toda venda gera conta a receber; o caixa só recebe o valor confirmado; confirmar exige *Financeiro: criar*; só as contas de cartão são recebidas sozinhas; a data de recebimento vai do dia da venda a 12 meses depois e pode ser mudada com registro; a venda pode ter a data de até 90 dias atrás, com aviso se o mês já terminou; as vendas anteriores ficam como estão. |
| | RN09 | **Alterada:** Dinheiro, Pix e Transferência geram uma conta a receber na data de recebimento escolhida; o caixa só muda quando o recebimento é confirmado. |
| | RN10 | **Alterada:** o cartão gera contas a receber (o crédito, uma por parcela, mensais; o débito, uma, no dia seguinte), recebidas sozinhas no vencimento com a taxa média da maquininha. |
| | RN12 | **Alterada:** a venda dispara a baixa de estoque, na data da venda, e as contas a receber, e não mais lançamentos diretos no caixa. |
| | RN06 | Usada: o estoque insuficiente é conferido pelo saldo de hoje, também na venda com data antiga. |
| | RN11 | Usada: a divisão das parcelas do crédito não muda. |
| | RN14 | Usada: o saldo do caixa reflete só o que foi recebido de fato. |
| | RN21 | Usada: o faturamento, o RBT12 e o CMV% continuam pelo valor e pela data da venda, recebida ou não. |
| | RN22, RN44 | Usadas: o recebimento é um pagamento de conta, com desconto e acréscimo quando houver; a taxa da maquininha vale nas contas de cartão (crédito e débito). |
| | RN25, RN26 | Usadas: no cancelamento, as contas abertas são canceladas, e o reembolso e o crédito de troca saem só do que foi recebido. |
| | RN37, RN39 | Mantidas: o suporte não registra venda, não confirma recebimento e não muda vencimento; o negócio suspenso também não. |
| **RNF** | RNF01 | Venda, detalhe da venda e mudança do vencimento em 390, 768 e 1440 px, nos temas claro e escuro. |
| | RNF02 | Contas das vendas e mudanças de vencimento isoladas por negócio. |
| | RNF05 | Recebimento, "Recebido agora" e mudança de vencimento auditáveis: quem, quando e o quê, nunca alterados nem apagados. |
| | RNF06 | Registrar a venda e listar as contas dentro dos tempos de hoje (seção 10). |
| **Decisões anteriores** | SPEC-008, OPEN-002 | Data da venda de até 7 dias atrás. **Substituída** pela OPEN-004 desta Spec: até 90 dias. |
| | SPEC-008, OPEN-003 | Vencimento mensal das parcelas do crédito. Mantido. |
| | SPEC-009, OPEN-008 | Recebimento automático das parcelas do cartão no vencimento. Passa a valer também para o débito e nunca para Dinheiro, Pix e Transferência (OPEN-002). |
| | SPEC-009 (conta de venda) | A conta de venda não era editável. Passa a ter só o **vencimento** mudável, enquanto aberta ou parcial (OPEN-003). |
| | SPEC-011, OPEN-003 | Reembolso na forma escolhida. Mantido. |
| | SPEC-016, 5.3 | Faixa do caixa com o saldo e o "Hoje" pelos lançamentos. Mantida: passa a mostrar só o que foi recebido. |
| | SPEC-028, OPEN-003 e OPEN-004 | Taxa sugerida e automática nas contas de cartão; o débito ficou para esta Spec. |
| | SPEC-019, OPEN-005 | Lista fechada de correções do suporte; ação nova nasce proibida. |
| **Caso de uso / fluxo** | Registrar venda (SPEC-008), Financeiro (SPEC-009) | Ver seção 5. |
| **Entidades** | `Pagamento`, `Parcela`, `ContaPagarReceber`, `LancamentoFinanceiro`, nova `MudancaVencimento` | Ver seção 7. |
| **ADRs** | ADR-002 (multi-tenant), ADR-003 (autorização no servidor), ADR-005 (regras puras em TypeScript) | Ver seção 8. |

---

## 3. Escopo

### Incluído

1. **Toda venda gera contas a receber** (OPEN-001):
   - Dinheiro, Pix e Transferência: uma conta por pagamento, vencendo na data de recebimento;
   - Débito: uma conta, vencendo no dia seguinte à venda;
   - Crédito: uma conta por parcela, como hoje.
2. **Forma Transferência** na venda.
3. **Data de recebimento** em cada pagamento em Dinheiro, Pix e Transferência, do dia da venda a 12 meses depois (OPEN-003). A mesma forma pode se repetir na venda, com datas diferentes.
4. **"Recebido agora"** em cada pagamento em Dinheiro, Pix e Transferência, só para quem tem *Financeiro: criar*: marcado no Dinheiro e desmarcado nas outras formas (OPEN-009, OPEN-010).
5. **Recebimento automático dos cartões:** débito e crédito recebidos sozinhos no vencimento, com a taxa média da maquininha (OPEN-002); Dinheiro, Pix e Transferência nunca.
6. **Mudar o vencimento** da conta de venda aberta ou parcial, por quem tem *Financeiro: editar*, com o registro de cada mudança (OPEN-003).
7. **Venda com data de até 90 dias atrás** (OPEN-004 a OPEN-008):
   - as contas de cartão já vencidas são recebidas na hora (OPEN-005);
   - aviso antes do registro quando o mês da venda já terminou (OPEN-006);
   - baixa de estoque na data da venda (OPEN-007);
   - número pela ordem de registro (OPEN-008).
8. **Detalhe da venda:** a situação de cada pagamento (a receber, recebido, atrasado ou cancelado), com a ligação para a conta para quem vê o Financeiro.
9. **Cancelamento e troca** (OPEN-011): as contas não recebidas são canceladas, e um aviso mostra o valor ainda não confirmado antes de cancelar.
10. **Financeiro, Painel e relatórios:**
    - a origem "Venda" nos filtros das contas, para todas as formas;
    - a forma Transferência no gráfico de formas de pagamento;
    - a faixa do caixa com só o que foi recebido.
11. **Vendas já registradas** ficam como estão (OPEN-012).
12. **Permissões, plano, suporte e suspensão** (5.9).

### Fora do escopo

| Comportamento | Onde fica |
|---|---|
| Colaborador sem acesso ao Financeiro confirmar o recebimento, inclusive do Dinheiro | Fora (OPEN-009, confirmado pela usuária): quem só vende não vê o Financeiro. |
| Taxas diferentes para débito e crédito, ou por número de parcelas | Fora (SPEC-028, OPEN-003): vale a taxa média da Calculadora. Pode voltar como evolução. |
| Prazo de depósito da maquininha configurável (por exemplo, débito em D+2, crédito em D+30) | Fora: o débito vence no dia seguinte, e o crédito, mensal. O vencimento de cada conta pode ser mudado à mão (OPEN-003). |
| Taxa no Pix e na Transferência | Fora: o desconto pode ser informado à mão no recebimento (SPEC-028). |
| "Recebido agora" no débito e no crédito | Fora: os cartões são recebidos sozinhos no vencimento (OPEN-002). |
| Mudar a forma, o valor ou as parcelas de um pagamento depois da venda | Fora: o caminho é cancelar a venda, como hoje (SPEC-011). |
| Selo "registrada depois" na venda com data antiga | Fora (OPEN-008): o número segue a ordem de registro. |
| Converter as vendas antigas em contas recebidas | Fora (OPEN-012). |
| Recebimento parcial de um Pix ou de uma Transferência no registro da venda | Fora: a venda divide o valor em pagamentos; o recebimento parcial é feito no Financeiro, como em qualquer conta. |
| Conciliação com o extrato do banco ou da maquininha; antecipação de recebíveis | Fora. |
| Reembolso por Transferência no cancelamento | Fora: as formas de reembolso continuam as de hoje (SPEC-011, OPEN-003). |

---

## 4. Dependências

- **Specs:**
  - SPEC-008: registro da venda, formas de pagamento, parcelas e data da venda;
  - SPEC-009: contas, pagamentos, recebimento automático e fluxo de caixa;
  - SPEC-028: desconto e taxa da maquininha no recebimento;
  - SPEC-011: cancelamento e troca;
  - SPEC-026: forma do recebimento, filtros, origem e totais das contas;
  - SPEC-007 e SPEC-025: movimentações de estoque e inventário numa data;
  - SPEC-010: taxa média, RBT12, Simples estimado e Calculadora;
  - SPEC-012 e SPEC-016: Painel, projeção de caixa e faixa do caixa;
  - SPEC-013: relatórios;
  - SPEC-005: matriz módulo × ação;
  - SPEC-014: exportação dos dados;
  - SPEC-018 e SPEC-019: modo suporte, lista fechada de correções e negócio suspenso.
- **Decisões arquiteturais:** ADR-002 (isolamento), ADR-003 (autorização no servidor), ADR-005 (regras puras em TypeScript).
- **Pré-requisitos externos:** nenhum.

---

## 5. Comportamento esperado

### 5.1 Pagamentos na venda (OPEN-001, OPEN-003, OPEN-010)

1. As formas são Dinheiro, Pix, **Transferência**, Débito e Crédito (até 12x). A venda aceita até 10 pagamentos, e a mesma forma pode aparecer mais de uma vez.
2. Cada pagamento em **Dinheiro, Pix ou Transferência** tem:
   - o valor;
   - **"Recebimento em"**: a data em que o dinheiro entra, com o padrão no dia da venda. Vai do dia da venda a 12 meses depois;
   - **"Recebido agora"** (OPEN-010), só para quem tem *Financeiro: criar*: marcado no Dinheiro e desmarcado no Pix e na Transferência. Marcado, o campo "Recebimento em" some, e o recebimento é registrado na data da venda. Na venda com data passada, o rótulo é "Recebido na data da venda".
3. Cada pagamento no **Débito** mostra "Recebido sozinho no dia seguinte". No **Crédito**, aparece "Uma conta por parcela, recebida sozinha em cada vencimento". Com a taxa média maior que zero, os dois acrescentam "com a taxa da maquininha ({taxa}%)".
4. Quem não tem *Financeiro: criar* não vê "Recebido agora", e todas as contas da venda nascem em aberto. Se o pedido chegar ao servidor com "Recebido agora" mesmo assim, a venda inteira é recusada, e nada é gravado (5.10).
5. A confirmação da venda continua igual (SPEC-008). Depois do registro, a mensagem traz, além do número, o que ficou a receber: "Venda nº {n} registrada. A receber: {valor}." Sem nada a receber, fica só a primeira frase.

### 5.2 Contas a receber da venda (OPEN-001, OPEN-002)

Ao registrar a venda, na mesma transação da baixa de estoque, cada pagamento gera:

| Forma | Contas | Vencimento | Descrição |
|---|---|---|---|
| Dinheiro, Pix, Transferência | Uma | A data de "Recebimento em" (ou a data da venda, com "Recebido agora") | "Venda nº {n} — {forma}" |
| Débito | Uma | O dia seguinte à data da venda | "Venda nº {n} — Débito" |
| Crédito | Uma por parcela (RN11) | Mensal, a partir da data da venda (RF28) | "Venda nº {n} — parcela {k}/{total}", como hoje |

- As contas são **a receber**, na categoria **Vendas**, e mostram o cliente pela própria venda, como as do crédito hoje.
- Com **"Recebido agora"**, a conta é recebida na mesma transação: um recebimento do valor cheio, na forma do pagamento, com a data da venda, registrado por quem fez a venda. O caixa ganha a entrada, ligada à conta, como em qualquer recebimento (RN22).
- Sem "Recebido agora", o **caixa não muda** no registro da venda.
- Nenhuma entrada no caixa é mais gravada direto pela venda (o lançamento de origem "Venda"). Toda entrada de uma venda nova vem do recebimento de uma conta.
- O crédito de troca (RN26) continua sem conta e sem lançamento.

### 5.3 Recebimento automático dos cartões (OPEN-002, OPEN-005)

- A conferência (rotina diária e abertura do Financeiro e do Painel, SPEC-009) recebe sozinha as contas de venda no **Débito** e no **Crédito** vencidas até hoje. O recebimento usa:
  - a data do vencimento;
  - a forma do pagamento da venda (Débito ou Cartão de crédito);
  - o desconto da taxa média em vigor, com o motivo "Taxa da maquininha" (SPEC-028, 5.2).
- As contas de **Dinheiro, Pix e Transferência nunca são recebidas sozinhas**. Vencidas sem recebimento, aparecem como atrasadas, como qualquer conta.
- A **sugestão da taxa** no recebimento manual (SPEC-028, 5.2) vale para as contas do débito e do crédito, e só para elas.
- Continuam valendo as regras da SPEC-028: sem taxa (zero), o recebimento é do valor cheio; a conta com pagamento estornado sai do recebimento automático.
- **Venda com data passada** (OPEN-005): ao registrar, as contas de cartão com vencimento até hoje são recebidas na mesma transação, cada uma na data do seu vencimento e com a taxa em vigor. As de Dinheiro, Pix e Transferência com data passada ficam abertas, a não ser que tenham "Recebido agora".

### 5.4 Confirmar o recebimento (OPEN-009)

- Quem tem *Financeiro: criar* confirma o recebimento com "Registrar recebimento", no detalhe da conta, como em qualquer conta (SPEC-009, SPEC-026, SPEC-028):
  - a forma vem preenchida com a do pagamento da venda, e quem registra pode trocá-la pela forma em que o dinheiro chegou (decisão da equipe na homologação da etapa 1, 01/12/2026);
  - o recebimento pode ser parcial, ter desconto ou acréscimo e ser estornado, como hoje.
- No **detalhe da venda**, cada conta a receber tem o botão "Registrar recebimento" para quem tem *Financeiro: criar*. O botão leva ao recebimento dessa conta.
- Em **Financeiro › Contas**, a origem "Venda no cartão" passa a se chamar **"Venda"** e reúne as contas de todas as formas. O filtro de forma do recebimento (SPEC-026) continua valendo.

### 5.5 Mudar a data de recebimento (OPEN-003)

1. No detalhe de uma conta de venda **aberta ou parcial**, quem tem *Financeiro: editar* escolhe **"Mudar vencimento"**.
2. A nova data vai do dia da venda a 12 meses depois dele. Vale para todas as formas, inclusive as contas de cartão, quando a maquininha deposita em outro dia.
3. Ao salvar, numa transação:
   - a conta e a parcela da venda passam a ter o novo vencimento;
   - o registro da mudança guarda a data anterior, a nova, quem mudou e quando.
4. O detalhe da conta mostra cada mudança: "Vencimento mudado de {anterior} para {nova} em {data} por {nome}".
5. Uma conta de cartão com o vencimento adiado só é recebida sozinha na nova data. Uma conta de cartão com o vencimento antecipado para hoje ou para antes é recebida na próxima conferência.
6. A conta quitada ou cancelada não muda de vencimento. A conta manual continua editável como hoje (SPEC-009). As contas de despesa fixa e de compra ficam como estão.

### 5.6 Venda com data antiga (OPEN-004 a OPEN-008)

- **Data da venda:** de hoje até **90 dias atrás**, no dia local de São Paulo. A troca continua com a data de hoje (SPEC-011).
- **Mês já encerrado** (OPEN-006): quando a data é de um mês anterior ao atual, ao confirmar a venda aparece o diálogo da seção 5.10, com "Registrar mesmo assim" e "Voltar". A venda entra no faturamento, no RBT12, no Simples estimado e na Calculadora pela competência da data da venda (RN21), como qualquer venda.
- **Estoque** (OPEN-007): a baixa fica com a data da venda, como hoje. O estoque insuficiente é conferido pelo saldo de hoje (RN06). O inventário das datas entre a venda e hoje muda; a tela do inventário já avisa disso (SPEC-025).
- **Número** (OPEN-008): a venda ganha o próximo número, pela ordem de registro. A lista ordenada pela data mostra a venda no dia em que aconteceu.
- **Contas:** os vencimentos contam a partir da data da venda, e as contas de cartão já vencidas são recebidas na hora (5.3).

### 5.7 Detalhe e lista da venda

- No detalhe da venda, cada pagamento mostra a forma, o valor e a situação:
  - "A receber em {data}";
  - "Atrasado desde {data}";
  - "Recebido em {data}", com o valor recebido e o desconto, se houver;
  - "Recebido em parte: {valor} de {total}";
  - "Cancelado".
- Para o crédito, a situação aparece por parcela, como hoje.
- Para quem tem *Financeiro: ver*, cada situação leva à conta. Para os demais, a situação aparece sem a ligação.
- Nas vendas anteriores a esta Spec, os pagamentos em Dinheiro, Pix e Débito aparecem como "Recebido na venda", como hoje.
- A lista de vendas não muda.

### 5.8 Cancelamento e troca (OPEN-011)

- O cancelamento continua igual (RN25):
  - as contas abertas e parciais da venda ficam canceladas, inclusive as de Dinheiro, Pix e Transferência;
  - o reembolso e o crédito de troca (RN26) saem só do que foi recebido;
  - nenhum reembolso é feito do que não foi confirmado.
- Antes de confirmar o cancelamento ou a troca, quando a venda tem valor ainda não recebido em Dinheiro, Pix ou Transferência, aparece o aviso da seção 5.10. Ele diz que, se o cliente já pagou, o recebimento deve ser confirmado no Financeiro antes de cancelar. O aviso não aparece para as parcelas do crédito, que a maquininha estorna.
- O recebido continua somando o caixa direto das vendas antigas (OPEN-012) e o recebido das contas.

### 5.9 Permissões, plano, suporte e suspensão (OPEN-009)

- **Permissões, sem mudar a matriz:**

  | Ação | Permissão |
  |---|---|
  | Registrar venda | *Vendas: criar*, como hoje |
  | "Recebido agora" e confirmar o recebimento | *Financeiro: criar* |
  | Mudar o vencimento | *Financeiro: editar* |
  | Ver as contas das vendas e a ligação no detalhe da venda | *Financeiro: ver* |
  | Cancelar venda | A permissão da SPEC-011, como hoje |

- **Plano:** nos dois planos. O relatório de Contas continua no plano pago.
- **Modo suporte:** o Administrador vê as contas das vendas, os recebimentos e as mudanças de vencimento nos módulos liberados. Registrar venda, confirmar recebimento e mudar vencimento não estão na lista fechada de correções (RN37) e são recusados.
- **Negócio suspenso:** registrar venda, confirmar recebimento e mudar vencimento são recusados (RN39). O recebimento automático, como as outras rotinas, não roda em negócio suspenso (SPEC-019).

### 5.10 Mensagens

| Situação | Mensagem |
|---|---|
| Data da venda fora do limite | "Use uma data entre hoje e 90 dias atrás" |
| "Recebimento em" fora do limite | "Use uma data entre o dia da venda e 12 meses depois" |
| "Recebido agora" sem *Financeiro: criar* | "Só quem registra recebimentos no Financeiro pode marcar \"Recebido agora\"." |
| "Recebido agora" no débito ou no crédito | "Os cartões são recebidos sozinhos no vencimento." |
| Venda num mês que já terminou (diálogo) | Título "Registrar venda em {mês de ano}?". Texto: "Esse mês já terminou. A venda muda o faturamento, o RBT12, o Simples estimado e a Calculadora desse mês." Botões "Registrar mesmo assim" e "Voltar". |
| Cancelamento com valor não recebido (aviso) | "{valor} desta venda ainda não teve o recebimento confirmado. Se o cliente já pagou, confirme o recebimento no Financeiro antes de cancelar: o que não foi confirmado não entra no reembolso nem no crédito de troca." |
| Nova data do vencimento fora do limite | "Use uma data entre o dia da venda ({data}) e 12 meses depois" |
| Mudar o vencimento de conta quitada ou cancelada | "Esta conta já foi recebida ou cancelada; o vencimento não muda." |
| Mudar o vencimento de conta que não é de venda | "Só o vencimento das contas de venda muda por aqui." |
| Suporte ou negócio suspenso | As mensagens da SPEC-019. |

---

## 6. Regras e invariantes

| ID | Invariante | Como verificar |
|---|---|---|
| **INV-001** | Toda venda registrada depois desta Spec tem, para cada pagamento (fora o crédito de troca), ao menos uma conta a receber, e a soma das contas da venda é o total menos o crédito de troca. Nenhuma venda nova grava entrada no caixa sem uma conta. | Teste de integração com cada forma e com pagamento misto. |
| **INV-002** | O caixa só recebe valor confirmado: toda entrada de uma venda nova é o recebimento de uma conta da venda ("Recebido agora", recebimento manual ou automático). | Teste de integração: venda sem "Recebido agora" não muda o saldo. |
| **INV-003** | "Recebido agora" e o recebimento só são gravados para quem tem *Financeiro: criar*, conferido no servidor; sem a permissão, a venda inteira é recusada. | Teste de integração com membro sem a permissão. |
| **INV-004** | O recebimento automático só recebe contas de venda no Débito e no Crédito, com o desconto da SPEC-028 (INV-005 dela); nunca contas de Dinheiro, Pix ou Transferência. | Teste de integração da conferência com todas as formas vencidas. |
| **INV-005** | O vencimento de uma conta de venda fica entre a data da venda e 12 meses depois dela e só muda com a conta aberta ou parcial. Toda mudança fica registrada (anterior, nova, quem e quando) e nunca é alterada nem apagada. A conta e a parcela têm sempre o mesmo vencimento. | Teste unitário da validação; teste de integração com gravação direta e com mudanças repetidas. |
| **INV-006** | A data da venda fica entre hoje e 90 dias atrás (dia local), e a baixa de estoque usa a mesma data. | Teste unitário da validação; teste de integração. |
| **INV-007** | No cancelamento, as contas abertas e parciais da venda ficam canceladas, e reembolso + crédito de troca = recebido (SPEC-011, INV-004), sem contar o que não foi confirmado. | Teste de integração com contas recebidas e não recebidas. |
| **INV-008** | O suporte nunca registra venda, confirma recebimento nem muda vencimento; o negócio suspenso também não. | Teste de integração no contexto de suporte e com o negócio suspenso. |
| **INV-009** | Contas, recebimentos e mudanças de vencimento só trazem dados do próprio negócio. | Teste de integração com dois negócios. |
| **INV-010** | A migração não cria, não altera e não apaga contas nem lançamentos das vendas anteriores. | Teste de integração com vendas gravadas antes da migração. |

---

## 7. Modelo de domínio envolvido

| Entidade | Uso | Mudança |
|---|---|---|
| `Pagamento` | Cada forma de pagamento da venda | Forma **+ Transferência** |
| `Parcela` | Uma por conta da venda | Passa a existir também para Dinheiro, Pix, Transferência e Débito (uma parcela, vencendo na data de recebimento); o vencimento acompanha o da conta |
| `ContaPagarReceber` | Conta a receber de cada parcela | Nenhuma coluna nova; o vencimento da conta de venda passa a mudar (OPEN-003) |
| `LancamentoFinanceiro` | Recebimento das contas | Nenhuma; as vendas novas deixam de gravar o lançamento direto de origem "Venda" |
| **`MudancaVencimento`** (nova) | Registro de cada mudança de vencimento | negócio, conta, vencimento anterior, novo vencimento, quem mudou e quando; só inserção |
| `Venda` | A venda | Nenhuma; a data aceita até 90 dias atrás |

**Mudanças previstas no schema:**
- `TRANSFERENCIA` no enum da forma de pagamento da venda;
- a tabela `MudancaVencimento`, ligada à conta e ao usuário, só com inserção (gatilho `he_somente_insercao`, como o histórico do plano) e com a política de isolamento por negócio;
- CHECK na mudança: a nova data é diferente da anterior;
- nenhuma migração de dados: as vendas e as contas existentes ficam como estão (OPEN-012).

---

## 8. Impacto arquitetural

- `prisma/schema.prisma` e uma migração (seção 7).
- `src/lib/dominio/venda.ts`:
  - a forma Transferência;
  - o vencimento de cada forma (o dia seguinte no débito);
  - os limites da data da venda (90 dias) e da data de recebimento (12 meses);
  - o mês já encerrado, para o aviso;
  - o valor não recebido, para o aviso do cancelamento.

  Tudo sem framework nem banco (ADR-005).
- `src/lib/vendas/validacao.ts`: data de recebimento e "Recebido agora" por pagamento, a forma Transferência e o limite de 90 dias.
- `src/lib/db/vendas.ts`:
  - `gravarVenda` cria a parcela e a conta de toda forma e não grava mais o lançamento direto. Com "Recebido agora", recebe a conta na mesma transação. Na venda com data passada, recebe as contas de cartão já vencidas;
  - o detalhe traz a situação de cada conta;
  - o cancelamento devolve o valor não recebido para o aviso.
- `src/lib/db/financeiro.ts`:
  - o recebimento automático só nas contas de cartão (débito e crédito), com a forma da venda;
  - a sugestão da taxa só nelas;
  - "Mudar vencimento" da conta de venda, com o registro;
  - o detalhe da conta com as mudanças;
  - a origem "Venda" para todas as formas.
- `src/lib/db/dashboard.ts` e `src/lib/relatorios/tabelas.ts`: a forma Transferência no gráfico e nos relatórios.
- `src/lib/db/lgpd.ts`: a tabela nova entra na exportação.
- **Ações e telas:**
  - Nova venda: forma Transferência, "Recebimento em", "Recebido agora", os textos do cartão, o limite de 90 dias e o diálogo do mês encerrado;
  - detalhe da venda com a situação de cada pagamento e o "Registrar recebimento";
  - aviso no cancelamento e na troca;
  - "Mudar vencimento" no detalhe da conta.
- **Documentos:** modelo lógico (a tabela nova e a forma), modelo de domínio e casos de uso, na última etapa.
- SPEC-019: nenhuma correção nova; `correcoes.ts` não muda.
- Sem integração externa nova e sem dependência nova.

---

## 9. Contratos necessários (conceituais)

| Contrato | Entrada | Saída | Erros |
|---|---|---|---|
| **Registrar venda** (SPEC-008) | id do carrinho, linhas, cliente opcional, data (até 90 dias atrás), pagamentos (forma, valor, parcelas, **+ recebimentoEm?**, **+ recebidoAgora?**) | venda (número, total, pagamentos, contas e o valor a receber) | `CampoInvalido` (data, data de recebimento, "Recebido agora" no cartão), `SemPermissao` ("Recebido agora" sem *Financeiro: criar*), mais os da SPEC-008 |
| **Detalhar venda** (SPEC-008) | id | + situação de cada pagamento e parcela, com o id da conta para quem vê o Financeiro | Sem mudança |
| **Prévia do cancelamento** (SPEC-011) | id | + valor não recebido em Dinheiro, Pix e Transferência | Sem mudança |
| **Cancelar venda e troca** (SPEC-011) | os de hoje | os de hoje | Sem mudança |
| **Mudar vencimento** | contaId, nova data | {vencimento} | `CampoInvalido`, `ContaEncerrada`, `NaoEhContaDeVenda`, `ContaNaoEncontrada`, `SemPermissao`, `ForaDaListaDeCorrecoes`, `NegocioSuspenso` |
| **Detalhar conta** (SPEC-009) | id | + mudanças de vencimento; a forma da venda | Sem mudança |
| **Sugerir taxa** (SPEC-028) | contaId | taxa só nas contas de venda no débito e no crédito | Sem mudança |
| **Conferir** (rotina, SPEC-009) | hoje | {contasCriadas, parcelasRecebidas}, agora com o débito | Sem mudança |

### Notas da implementação

**Etapa 1 (01/12/2026)** — contas de toda forma, Transferência, data de recebimento e "Recebido agora" ([evidências](evidencias/SPEC-029/README.md#etapa-1--contas-de-toda-forma-transferência-data-de-recebimento-e-recebido-agora-01122026)):
- **O que entrou:**
  - a forma Transferência (migração `20261201120000_recebimento_das_vendas`, sem dado novo);
  - a venda grava a conta a receber de toda forma, sem o lançamento direto no caixa;
  - "Recebido agora", só com *Financeiro: criar*, conferido no servidor;
  - a data de recebimento de cada pagamento;
  - o débito vencendo no dia seguinte;
  - a mensagem com o valor a receber.
- **Ajuste da divisão das etapas (seção 14).** Algumas partes previstas para outras etapas entraram nesta, para a regra nova não chegar à homologação com um efeito errado:
  - **O recebimento automático só nos cartões, com a forma da venda, e a taxa sugerida só neles** (previstos na etapa 2). Sem isso, a conferência receberia sozinha as contas de PIX, Dinheiro e Transferência, como se fossem de cartão de crédito.
  - **A origem "Venda" nas contas** (antes "Venda no cartão"), **a Transferência no gráfico de formas de pagamento** e o **texto da gaveta de recebimento**, que só fala do recebimento automático nas contas de cartão (previstos na etapa 3).
  - **A tabela das mudanças de vencimento** passou para a etapa 3, junto do "Mudar vencimento", que é quem a usa.
- **Taxa no texto dos cartões (5.1, item 3).** Para quem não vê o Financeiro, o texto aparece sem a taxa, como a taxa média no Painel e nos Relatórios (SPEC-016, nota N5).
- **Tela.** Com cinco formas, o seletor passou a ter duas linhas, e o botão de remover a forma foi para a linha do valor. Assim, "Transferência" cabe no celular.
- **Testes.** Vinte testes de antes esperavam a entrada direta no caixa ou não conheciam a forma nova. Eles foram ajustados ao requisito, sem desligar nenhum; a lista está nas evidências.
- **Verificação.**
  - Testes: 776 de unidade e 525 de integração, com 9 novos de unidade e 13 novos de integração.
  - Roteiro no navegador: 41 verificações.
  - Telas em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal e sem violações no axe.

**Homologação da etapa 1 (02/12/2026)** ([evidências](evidencias/SPEC-029/README.md#homologação-da-etapa-1-02122026)). Feita pela equipe no negócio de teste, em 01 e 02/12/2026, sem divergência:
- o PIX a confirmar, o Dinheiro com "Recebido agora" e a venda em Dinheiro de um membro sem o Financeiro, que ficou a receber e foi recebida depois pelo Dono;
- o débito, recebido sozinho no dia seguinte com a taxa da maquininha descontada;
- o PIX vencido, que continuou em aberto, como atrasado.

**Decisão da equipe na homologação (01/12/2026):** a forma do recebimento continua editável. Na etapa 3, ela vem preenchida com a do pagamento da venda (5.4), e quem registra o recebimento pode trocá-la pela forma em que o dinheiro chegou de fato.

**Etapa 2 (02/12/2026)** — venda com data de até 90 dias, cartões vencidos recebidos no registro e aviso do mês encerrado ([evidências](evidencias/SPEC-029/README.md#etapa-2--venda-com-data-de-até-90-dias-cartões-vencidos-e-mês-encerrado-02122026)):
- **O que entrou:**
  - a data da venda de hoje até 90 dias atrás (OPEN-004). A troca continua com a data de hoje;
  - na venda com data passada, as contas de cartão vencidas até hoje são recebidas na mesma transação do registro (OPEN-005);
  - o diálogo do mês encerrado (OPEN-006), com o texto da 5.10.
- **Recebimento no registro igual ao automático.** A conta de cartão vencida é recebida como na conferência: na data do vencimento, com a taxa média em vigor, o motivo "Taxa da maquininha" e "Recebido automaticamente", sem a pessoa. Por isso, o recebimento acontece também na venda de quem não vê o Financeiro, como o automático, que não depende de permissão.
- **O diálogo é só na tela.** O servidor não pede uma confirmação a mais: o diálogo avisa e deixa seguir (OPEN-006), e os limites da data continuam conferidos no servidor. O diálogo de confirmação do HE ganhou a cor principal no botão, porque este é um aviso, e não uma ação que não se desfaz.
- **Sem mudança:** a baixa de estoque com a data da venda (OPEN-007) e o número pela ordem de registro (OPEN-008) já funcionavam assim. Os testes da etapa conferem os dois.
- **Testes.** Três testes de antes conferiam o limite de 7 dias da SPEC-008. Eles passaram a conferir os 90 dias, sem desligar nenhum; a lista está nas evidências.
- **Verificação.**
  - Testes: 780 de unidade e 530 de integração, com 4 novos de unidade e 5 novos de integração.
  - Roteiro no navegador: 40 verificações.
  - Telas em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal e sem violações no axe.

**Homologação da etapa 2 (03/12/2026)** ([evidências](evidencias/SPEC-029/README.md#homologação-da-etapa-2-03122026)). Feita pela equipe no negócio de teste, sem divergência:
- o crédito em 3x de 19/10, com o diálogo de outubro e a parcela vencida recebida no registro, com a taxa;
- o débito de ontem, recebido no registro, com a taxa;
- o Dinheiro e o PIX de 27/11, com o diálogo de novembro: o Dinheiro recebido na data da venda e o PIX entre os atrasados;
- o faturamento de novembro com as vendas de 27/11;
- a data de 91 dias recusada.

**Etapa 3a (03/12/2026)** — "Mudar vencimento" da conta de venda ([evidências](evidencias/SPEC-029/README.md#etapa-3a--mudar-vencimento-da-conta-de-venda-03122026)):
- **Divisão da etapa 3.** Por causa do tamanho do PR, a etapa 3 foi dividida em três partes:
  - 3a: o "Mudar vencimento", com a tabela das mudanças e a exportação dela;
  - 3b: o detalhe da venda com a situação de cada pagamento, o "Registrar recebimento" e a forma preenchida no recebimento;
  - 3c: o aviso no cancelamento e na troca.
- **O que entrou:**
  - a tabela `MudancaVencimento` (migração `20261203120000_mudanca_de_vencimento`), só com inclusões, isolada por negócio e recusada no negócio suspenso, com a nova data diferente da anterior;
  - o "Mudar vencimento" no detalhe da conta de venda aberta ou parcial, com *Financeiro: editar*. A conta e a parcela mudam na mesma transação, com a conta travada;
  - o histórico das mudanças no detalhe da conta, para quem vê o Financeiro;
  - as mudanças na exportação dos dados (`mudancas-vencimento.csv`), descritas no `LEIA-ME.txt`.
- **Mensagens que a 5.10 não trazia.** "Vencimento mudado para {data}." confirma a mudança. "Escolha uma data diferente do vencimento atual." recusa a mesma data, que a seção 7 já proíbe.
- **Quem mudou** é obrigatório no registro. As contas de usuário não são apagadas, só anonimizadas (SPEC-014), e por isso a ligação com quem mudou nunca fica vazia.
- **Verificação.**
  - Testes: 783 de unidade e 538 de integração, com 3 novos de unidade e 8 novos de integração.
  - Roteiro no navegador: 28 verificações.
  - Telas em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal e sem violações no axe.

**Homologação da etapa 3a (03/12/2026)** ([evidências](evidencias/SPEC-029/README.md#homologação-da-etapa-3a-03122026)). Feita pela equipe no negócio de teste, sem divergência:
- as recusas (data antes da venda e a mesma data), a nova data aceita e o histórico com três mudanças;
- a nova data no detalhe da venda;
- o débito antecipado para hoje, recebido sozinho com a taxa;
- o débito adiado, a receber na nova data;
- a conta recebida e a conta manual sem o "Mudar vencimento". A equipe confirmou que a conta manual continua editável por inteiro, como na SPEC-009 (5.5, item 6).

Ficou uma **observação anterior a esta Spec**. A equipe decidiu corrigi-la num PR `fix/` (03/12/2026), em vez de registrá-la como dívida técnica. A faixa do caixa da tela em que a conferência recebe uma conta sozinha continua com o saldo anterior até a próxima atualização ([evidências](evidencias/SPEC-029/README.md#homologação-da-etapa-3a-03122026)).

**Etapa 3b (03/12/2026)** — situação de cada pagamento no detalhe da venda e forma preenchida no recebimento ([evidências](evidencias/SPEC-029/README.md#etapa-3b--situação-de-cada-pagamento-no-detalhe-da-venda-e-forma-preenchida-no-recebimento-03122026)):
- **O que entrou:**
  - no detalhe da venda, a situação de cada pagamento, por parcela no crédito, com os textos da 5.7 e um selo curto ao lado;
  - a situação leva à conta para quem tem *Financeiro: ver*;
  - "Registrar recebimento" nas contas abertas ou parciais, para quem tem *Financeiro: ver* e *criar*. O detalhe da conta, para onde o botão leva, exige ver. O suporte nunca registra recebimento (RN37);
  - a venda anterior à SPEC-029 mostra "Recebido na venda" (CA-13), no lugar de "Entrou no caixa na data da venda.";
  - no recebimento da conta de venda, a forma da venda vem escolhida e pode ser trocada (5.4).
- **Como os textos da 5.7 aparecem:**
  - "Recebido em {data}: {valor}, com {desconto} de desconto". A data é a do último recebimento válido, sem os estornados, e o desconto só aparece quando existe;
  - a conta recebida em parte e já vencida junta dois textos da 5.7: "Recebido em parte: {valor} de {total} · Atrasado desde {data}".
- **Limpeza:** o rótulo antigo dos selos (`ROTULO_CONTA`) ficou sem uso e foi removido.
- **Verificação.**
  - Testes: 786 de unidade e 540 de integração, com 3 novos de unidade e 2 novos de integração.
  - Roteiro no navegador: 29 verificações.
  - Telas em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal e sem violações no axe.

**Homologação da etapa 3b (03/12/2026)** ([evidências](evidencias/SPEC-029/README.md#homologação-da-etapa-3b-03122026)). Feita pela equipe no negócio de teste, sem divergência com a Spec:
- a venda com cinco formas, com a situação de cada pagamento e o "Registrar recebimento" só nas contas abertas;
- a ligação de cada situação para a conta, com a forma da venda já escolhida e trocável, e a taxa sugerida nos cartões;
- o PIX recebido em parte, o PIX atrasado, o recebimento com desconto e a venda anterior à Spec ("Recebido na venda");
- o membro sem o Financeiro, sem as ligações e sem o botão.

Duas observações, decididas pela equipe. O selo da situação no detalhe da venda passa a ser o mesmo do Financeiro, num PR `fix/`: "Recebida em parte" estava cinza e sem ícone, e no Financeiro é amarelo, com o ícone de atenção. Os juros no crédito parcelado ficam fora desta Spec, como a pendência 13 do Mapa.

**Correção da faixa do caixa (03/12/2026)** ([evidências](evidencias/SPEC-029/README.md#correção-da-faixa-do-caixa-03122026)). A observação da homologação da 3a foi corrigida, como a equipe decidiu. Quando a nova data é hoje ou antes, a ação de "Mudar vencimento" roda a conferência logo depois de salvar. Assim a conta de cartão já sai recebida, e a faixa do caixa da mesma tela mostra o saldo novo. A 5.5 (item 5) não muda: a conta continua sendo recebida pela conferência. Defeito reproduzido antes em teste de integração e no navegador.

**Correção do selo da situação na venda (03/12/2026)** ([evidências](evidencias/SPEC-029/README.md#correção-do-selo-da-situação-na-venda-03122026)). A equipe decidiu isso na homologação da 3b. O detalhe da venda passa a usar o mesmo selo das contas do Financeiro, com os mesmos tons e ícones; antes, ele tinha uma tabela própria de selos. Os textos da 5.7 não mudam. O defeito foi reproduzido antes no navegador: o selo da venda e o do Financeiro diferiam nas 8 contas do roteiro.

**Verificação das duas correções (03/12/2026)** ([evidências](evidencias/SPEC-029/README.md#verificação-das-duas-correções-na-homologação-03122026)). A equipe verificou as duas correções na homologação, sem divergência. Na faixa do caixa, ao mudar o vencimento do débito para hoje, a mesma tela mostra a conta recebida e o saldo novo. No detalhe da venda, os selos são os do Financeiro: "Recebida em parte" em amarelo, e a conta atrasada com a situação e "Atrasada".

**Etapa 3c (04/12/2026)** — aviso do valor não recebido no cancelamento e na troca ([evidências](evidencias/SPEC-029/README.md#etapa-3c--aviso-do-valor-não-recebido-no-cancelamento-e-na-troca-04122026)):
- **O que entrou:** a prévia do cancelamento traz o valor ainda não recebido em Dinheiro, Pix e Transferência, sem os cartões (5.8). Com esse valor, o aviso da 5.10 aparece na tela de cancelar e na de trocar (CA-12).
- **Ajustes na mesma tela:**
  - "Parcelas do cartão canceladas" passou a "Contas em aberto canceladas", porque desde a etapa 1 as contas em aberto de toda forma são canceladas (5.8);
  - o resumo da troca tinha um parágrafo dentro do `<dl>`, uma violação do axe anterior a esta Spec; ele saiu do `<dl>` sem mudar o visual (CA-16).
- **Verificação.**
  - Testes: 788 de unidade e 547 de integração, com 1 novo de unidade e 3 novos de integração.
  - Roteiro no navegador: 33 verificações.
  - Telas em 390, 768 e 1440 px, claro e escuro, sem rolagem horizontal e sem violações no axe.

**Homologação da etapa 3c (04/12/2026)** ([evidências](evidencias/SPEC-029/README.md#homologação-da-etapa-3c-04122026)). Feita pela equipe no negócio de teste, sem divergência:
- a venda do CA-12, com o aviso dos R$ 100,00 no cancelamento e na troca, e a devolução de R$ 50,00;
- a troca coberta pelo crédito de R$ 50,00, com a conta do PIX cancelada e sem reembolso;
- a venda só no crédito, sem o aviso.

A equipe perguntou por que a troca não tem "Editar preço" nem "Editar materiais". É a decisão da SPEC-017 (OPEN-008): a troca usa o preço e os materiais do catálogo, e a diferença entre os itens e o crédito é paga ou devolvida.

**Etapa 4 (04/12/2026)** — roteiro final, desempenho e documentos ([evidências](evidencias/SPEC-029/README.md#etapa-4--roteiro-final-e-documentos-04122026)):
- **Sem código novo.** As suítes completas passam: 788 testes unitários e 547 de integração.
- **Roteiro final (T09 e T10).** Em build de produção, um roteiro de ponta a ponta percorre:
  - o Pix a confirmar com a faixa do caixa, o Dinheiro recebido agora e a data combinada com o Painel;
  - o "Mudar vencimento" e o débito antecipado, recebido com a taxa;
  - o Pix vencido, a Transferência, a venda esquecida com o diálogo do mês encerrado e o limite de 90 dias;
  - o cancelamento e a troca com o aviso, a venda anterior à Spec e a Colaboradora com e sem o Financeiro.

  Foram 90 verificações, todas aprovadas. As telas da 5.1, 5.5, 5.6, 5.7 e 5.8 foram conferidas em 390, 768 e 1440 px, claro e escuro: sem rolagem horizontal e sem violações no axe (CA-16).
- **Desempenho (RNF06).** Num banco à parte com 5.168 contas de venda, a lista filtrada pela origem "Venda" levou de 7 a 61 ms (meta: 1 s), e registrar uma venda com 10 pagamentos, um deles no Crédito em 12x, levou de 60 a 89 ms (meta: 2 s).
- **Documentos (seção 8).**
  - O modelo lógico ganhou a forma Transferência e a tabela `MUDANCA_VENCIMENTO`, e as decisões de modelagem passam a dizer que toda forma gera parcela e conta. A imagem exportada foi regerada em 09/12/2026 e agora mostra o diagrama inteiro: a de 29/11/2026 estava cortada embaixo, sem a `LANCAMENTO_FINANCEIRO` (nota na DT-03).
  - O modelo de domínio ganhou a `MudancaVencimento`, a forma Transferência e o "Recebido agora", com as regras e as jornadas.
  - O diagrama de casos de uso ganhou as contas a receber da venda, o "Recebido agora" e o "Mudar vencimento", com as permissões.
- **Divergência resolvida.** O diagrama de sequência do registro da venda (`DIAGRAMAS_COMPORTAMENTAIS.md`) ainda mostrava o fluxo anterior às SPEC-028 e SPEC-029, e a seção 8 não o lista. As duas propostas estão nas evidências. Em 09/12/2026, a equipe escolheu a 1: os diagramas da venda e do cancelamento foram atualizados no mesmo PR.
- **Homologação final (T11).** O roteiro para a equipe está em [`evidencias/SPEC-029/homologacao.md`](evidencias/SPEC-029/homologacao.md). Ele traz vendas do negócio de teste: o Pix a confirmar, o Dinheiro recebido agora, o débito com a taxa, um pagamento com data combinada e uma venda esquecida do mês anterior. É o último item da Definition of Done.

**Homologação final (T11) (14/12/2026)** ([evidências](evidencias/SPEC-029/README.md#homologação-final-t11-14122026)). Feita pela equipe no negócio de teste, com a taxa da maquininha de 3%. As vendas foram registradas em 13/12/2026, e os débitos foram recebidos sozinhos em 14/12/2026:
- o Pix a confirmar (venda nº 27), com o saldo igual até o recebimento, a forma Pix já escolhida e o saldo e o "Hoje" subindo depois;
- o Dinheiro recebido agora (nº 28);
- o débito (nº 29), recebido no dia seguinte com R$ 2,69 de taxa e "Recebido automaticamente";
- o PIX recebido agora com a Transferência em data combinada (nº 30), a entrada na projeção de dezembro e a mudança de vencimento com o histórico;
- a venda esquecida de 03/11/2026 (nº 32): o diálogo do mês encerrado, o "Voltar" sem gravar e a 1ª parcela do crédito, já vencida, recebida no registro com a taxa;
- as telas no celular.

O saldo confere do começo ao fim: de R$ 1.437,19 para R$ 1.854,08 em 13/12 e R$ 1.989,69 com os débitos de 14/12. O RBT12 subiu R$ 690,00 com a venda de R$ 115,00 em novembro, porque o negócio de teste tem só 2 meses com vendas, e a RN21 usa a média desses meses × 12. A venda nº 31 foi registrada com a data errada e cancelada pela equipe, sem efeito no caixa. **T11 aprovada; SPEC-029 concluída.**

---

## 10. Requisitos não funcionais aplicáveis

| RNF | Aplicação nesta Spec | Verificação |
|---|---|---|
| **RNF01** | Nova venda com vários pagamentos, detalhe da venda, diálogo do mês encerrado, aviso do cancelamento e "Mudar vencimento" legíveis no celular, sem rolagem horizontal. | Capturas em 390, 768 e 1440 px, claro e escuro, em build de produção com login; axe sem violações. |
| **RNF02** | Contas das vendas e mudanças de vencimento isoladas por negócio. | INV-009. |
| **RNF05** | Recebimento (com quem registrou ou "Recebido automaticamente") e mudanças de vencimento com quem e quando, nunca alterados nem apagados. | INV-002, INV-005. |
| **RNF06** | Registrar uma venda com 10 pagamentos (um deles no crédito em 12x) em até 2 s; a lista de contas filtrada pela origem "Venda" com 5.000 contas em até 1 s, como na SPEC-026. | Medição no build local. |

---

## 11. Critérios de aceitação

**CA-01 — Pix a confirmar.** Dado um membro com *Financeiro: criar*, quando ele registra uma venda de R$ 100,00 no Pix sem "Recebido agora", então nasce a conta a receber "Venda nº {n} — Pix", de R$ 100,00, vencendo no dia da venda, em aberto, e o caixa não muda. Quando ele registra o recebimento no Financeiro, a forma vem com Pix, a conta fica quitada, e o caixa ganha R$ 100,00.

**CA-02 — Dinheiro recebido agora.** Dado o mesmo membro, quando ele registra uma venda de R$ 50,00 em Dinheiro, com "Recebido agora" marcado (o padrão), então a conta nasce quitada, e o caixa ganha R$ 50,00 na data da venda, na forma Dinheiro, registrado por ele.

**CA-03 — Quem só vende.** Dado um Colaborador com *Vendas: criar* e sem *Financeiro: criar*, quando ele registra uma venda de R$ 50,00 em Dinheiro, então ele não vê "Recebido agora", a conta nasce em aberto, e o caixa não muda. Um pedido forjado com "Recebido agora" é recusado com a mensagem da 5.10, e nada é gravado.

**CA-04 — Data combinada.** Quando uma venda de R$ 100,00 é paga com R$ 50,00 no Pix, "Recebido agora", e R$ 50,00 no Pix com recebimento em 10/12/2026, então nascem duas contas: a primeira quitada e a segunda em aberto, vencendo em 10/12/2026. O Painel conta R$ 50,00 a receber, e a projeção de caixa traz a entrada em dezembro.

**CA-05 — Débito com a taxa.** Dada a taxa média de 2,00%, quando uma venda de R$ 100,00 no Débito é registrada em 01/12/2026, então nasce a conta "Venda nº {n} — Débito" vencendo em 02/12/2026, e o caixa não muda. Quando a conferência roda em 02/12/2026, então a conta fica quitada, com R$ 98,00 no caixa, desconto de R$ 2,00, "Taxa da maquininha", forma Débito e "Recebido automaticamente". Com a taxa zero, o recebimento é de R$ 100,00.

**CA-06 — Pix não é recebido sozinho.** Dada a conta de Pix do CA-01 vencida e sem recebimento, quando a conferência roda, então ela continua em aberto e aparece entre as atrasadas.

**CA-07 — Transferência.** Quando uma venda é paga por Transferência, então a forma aparece na venda e na conta, e o recebimento vem com a forma Transferência. O gráfico "Como os clientes pagam" mostra a Transferência.

**CA-08 — Mudar vencimento.** Dada a conta de Pix do CA-04, vencendo em 10/12/2026, quando um membro com *Financeiro: editar* muda o vencimento para 15/12/2026, então a conta e a parcela passam a vencer em 15/12/2026, e o detalhe mostra "Vencimento mudado de 10/12/2026 para 15/12/2026 em … por …". São recusados:
- um membro sem *Financeiro: editar*, que não vê o botão;
- uma data antes do dia da venda;
- uma conta quitada.

**CA-09 — Venda esquecida.** Dado hoje, 01/12/2026, e a taxa média de 3,00%, quando alguém registra uma venda de R$ 300,00 no Crédito em 3x com a data de 15/10/2026, então as parcelas vencem em 15/11/2026, 15/12/2026 e 15/01/2027. A primeira é recebida na hora, na data de 15/11/2026, com R$ 97,00 no caixa e R$ 3,00 de taxa, e as outras ficam em aberto. A baixa de estoque fica com a data de 15/10/2026, e a venda ganha o próximo número. Uma data de 91 dias atrás é recusada com "Use uma data entre hoje e 90 dias atrás".

**CA-10 — Mês encerrado.** Dado hoje, 01/12/2026, quando alguém confirma uma venda com a data de 28/11/2026, então aparece o diálogo "Registrar venda em novembro de 2026?". Com "Registrar mesmo assim", a venda entra no faturamento de novembro e no RBT12. Com "Voltar", nada é gravado. Uma venda de 01/12/2026 não mostra o diálogo.

**CA-11 — Faixa do caixa.** Dada uma venda de R$ 100,00 no Pix sem "Recebido agora", então o "Hoje" da faixa do caixa e o saldo não mudam. Depois da confirmação do recebimento, os dois sobem R$ 100,00.

**CA-12 — Cancelamento.** Dada uma venda de R$ 150,00 com R$ 50,00 em Dinheiro recebido e R$ 100,00 no Pix ainda não recebido, quando alguém abre o cancelamento, então aparece o aviso "R$ 100,00 desta venda ainda não teve o recebimento confirmado…". Ao cancelar, a conta do Pix fica cancelada, e o reembolso é de R$ 50,00. Numa troca da mesma venda, o crédito de troca é de até R$ 50,00.

**CA-13 — Vendas antigas.** Dada uma venda no Pix registrada antes desta Spec, com a entrada direta no caixa, então ela continua sem conta a receber, o detalhe mostra "Recebido na venda", e o cancelamento reembolsa o valor, como hoje.

**CA-14 — Faturamento.** Dada uma venda de R$ 100,00 ainda não recebida, então o faturamento do mês, o RBT12 e a Calculadora já contam os R$ 100,00 (RN21).

**CA-15 — Suporte e suspensão.** Dado o Administrador em modo suporte com Vendas e Financeiro em "ver e corrigir", então ele vê as contas das vendas e as mudanças de vencimento, mas não confirma recebimento nem muda vencimento. Dado um negócio suspenso, então registrar venda, confirmar recebimento e mudar vencimento são recusados.

**CA-16 — Visual.** Dadas as telas da 5.1, 5.5, 5.6, 5.7 e 5.8, em 390, 768 e 1440 px, claro e escuro, então nada rola na horizontal, e o axe não aponta violações.

---

## 12. Casos de teste derivados

| # | Teste | Tipo | Cobre |
|---|---|---|---|
| T01 | Validação da venda: data até 90 dias, "Recebimento em", "Recebido agora" só no Dinheiro, Pix e Transferência, forma Transferência; vencimento de cada forma; mês encerrado; valor não recebido do cancelamento | Unitário | CA-04, CA-09, CA-10, CA-12, INV-005, INV-006 |
| T02 | Gravação da venda: contas de cada forma, pagamento misto, "Recebido agora" com e sem a permissão, caixa sem lançamento direto | Integração | CA-01 a CA-04, CA-07, CA-11, INV-001 a INV-003 |
| T03 | Recebimento automático: débito e crédito com e sem taxa, Dinheiro, Pix e Transferência fora; venda com data passada com as parcelas vencidas recebidas no ato | Integração | CA-05, CA-06, CA-09, INV-004 |
| T04 | Mudar vencimento: conta e parcela, registro, mudanças repetidas, recusas, conta de cartão adiada e antecipada na conferência | Integração | CA-08, INV-005 |
| T05 | Cancelamento e troca com contas recebidas e não recebidas | Integração | CA-12, INV-007 |
| T06 | Vendas antigas intactas na migração; faturamento e RBT12 com venda não recebida | Integração | CA-13, CA-14, INV-010 |
| T07 | Permissões, suporte e negócio suspenso | Integração | CA-03, CA-08, CA-15, INV-003, INV-008, INV-009 |
| T08 | Painel, relatórios, origem "Venda" nas contas e exportação com a Transferência e a tabela nova | Unitário + integração | CA-04, CA-07 |
| T09 | Roteiro no navegador: as vendas dos CA-01 a CA-12, o detalhe da venda, a confirmação no Financeiro, a mudança de vencimento e a faixa do caixa | Manual com captura | CA-01 a CA-15 |
| T10 | Telas em 390, 768 e 1440 px, claro e escuro, em build de produção com login, e axe | Manual com captura | CA-16 |
| T11 | Homologação: vendas reais com Pix a confirmar, Dinheiro recebido agora, débito com a taxa, um pagamento com data combinada e uma venda esquecida do mês anterior | Manual (uma vez) | CA-01, CA-02, CA-04, CA-05, CA-09, CA-10 |

---

## 13. Questões em aberto

Decididas pela equipe na entrevista de 30/11/2026 a 01/12/2026:

| ID | Decisão |
|---|---|
| **OPEN-001** — Venda paga na hora | **Tudo a confirmar** (escolhida pela equipe; a recomendada era outra). Toda forma, inclusive Dinheiro, vira conta a receber, e o caixa só muda quando alguém confirma o recebimento, como pediu a usuária. Consequências conferidas com a usuária em 01/12/2026 e aceitas: quem só vende não vê o Financeiro e não confirma recebimento, nem do Dinheiro; a faixa do caixa mostra só o que teve o recebimento confirmado. Descartadas: Dinheiro direto no caixa e as outras formas a confirmar (a recomendada); tudo direto no caixa, com uma conta já recebida só para histórico. |
| **OPEN-002** — Débito | **Automático no dia seguinte** (recomendada): a conta vence no dia seguinte e é recebida sozinha com a taxa média da maquininha, como o crédito (SPEC-028). Quem quiser corrige pelo valor exato depositado. Descartadas: vencer no dia da venda e confirmar à mão, com a taxa sugerida; débito sem taxa. |
| **OPEN-003** — Data de recebimento | **Na venda e depois** (recomendada): cada pagamento em Dinheiro, Pix ou Transferência tem a data de recebimento, inclusive quando é o único pagamento (dúvida da equipe, respondida na entrevista). Depois, quem tem *Financeiro: editar* muda o vencimento da conta aberta. Descartadas: só depois, na conta; só na venda. |
| **OPEN-004** — Limite da data da venda | **90 dias** (recomendada), igual ao Financeiro, ao Estoque e às Compras. Substitui os 7 dias da SPEC-008 (OPEN-002 dela). Descartados: 30 dias; o ano corrente. |
| **OPEN-005** — Conta já vencida na venda com data antiga | **Receber na hora** (recomendada): as parcelas de cartão já vencidas são recebidas no registro, com a taxa, na data de cada vencimento. As de Pix e Dinheiro ficam abertas para confirmar. Descartado: tudo aberto. |
| **OPEN-006** — Venda num mês já encerrado | **Avisar** (recomendada): antes de confirmar, um aviso diz que a venda muda o faturamento e o RBT12 daquele mês, e a pessoa confirma e segue. Descartados: exigir uma permissão maior; registrar sem aviso. |
| **OPEN-007** — Estoque da venda com data antiga | **Na data da venda** (recomendada): a baixa fica com a data da venda, e o inventário daquela data muda. Vale a regra de hoje para o saldo. Descartado: baixa com a data do registro. |
| **OPEN-008** — Número da venda com data antiga | **Ordem de registro** (recomendada): o próximo número, como hoje. Descartado: um selo "registrada depois". |
| **OPEN-009** — Quem confirma o recebimento | **A permissão do Financeiro** (recomendada): quem pode registrar pagamento de conta (*Financeiro: criar*). O Colaborador que só vende não confirma. Descartado: quem registrou a venda também confirma. |
| **OPEN-010** — Dinheiro em um passo | **"Recebido agora" marcado** (recomendada): marcado no Dinheiro e desmarcado nas outras formas; quem tem a permissão da OPEN-009 deixa marcado, e a conta já nasce recebida. Descartado: sempre dois passos. |
| **OPEN-011** — Cancelar venda com conta não recebida | **Cancelar a conta** (recomendada): a conta aberta fica cancelada, e o reembolso vale só para o que já foi recebido. Descartado: perguntar no cancelamento se o dinheiro já entrou. |
| **OPEN-012** — Vendas já registradas | **Ficam como estão** (recomendada): o que entrou no caixa continua lá, sem conta nova; a regra vale para as vendas registradas depois. Descartado: gerar as contas recebidas das vendas antigas. |

**Decisões derivadas do pedido e da baseline (sem questão nova).** A equipe conferiu e concordou com todas em 01/12/2026, antes do merge da Spec, inclusive o limite de 12 meses da data de recebimento, o "Recebido agora" fora dos cartões, a mudança de vencimento só nas contas de venda e o aviso no cancelamento:
- **Transferência** entra como forma da venda, como previsto na pendência 11 do Mapa (14/11/2026). Ela tem a data de recebimento e o "Recebido agora", como o Pix.
- **"Recebido agora" só em Dinheiro, Pix e Transferência.** Os cartões seguem a maquininha (OPEN-002). Marcado, o recebimento tem a data da venda.
- **Limite da data de recebimento** (na venda e na mudança): do dia da venda a 12 meses depois, o mesmo horizonte do crédito em 12x.
- **Mudar vencimento só nas contas de venda.** A conta manual continua editável por inteiro (SPEC-009), e as de despesa fixa e de compra ficam como estão. Cada mudança é registrada, para a auditoria (RNF05).
- **Aviso no cancelamento** do valor não recebido em Dinheiro, Pix e Transferência. Pela OPEN-011, esse valor não entra no reembolso nem no crédito de troca. O aviso evita uma troca sem crédito quando o cliente já pagou e o recebimento só não foi confirmado.
- **Pedido forjado com "Recebido agora"** sem a permissão: a venda inteira é recusada, e não só a marcação, para nada ser gravado diferente do que a pessoa viu.
- **A sugestão da taxa** (SPEC-028) só vale para as contas de venda no débito e no crédito, e não para as de Pix, Dinheiro e Transferência.
- **O faturamento, o RBT12, o CMV% e a Calculadora** continuam pela data e pelo valor da venda (RN21). Confirmar o recebimento não muda esses números.
- **Formas de reembolso** continuam as de hoje (SPEC-011).
- **Sem dado pessoal novo:** o registro da mudança de vencimento guarda quem mudou, como os outros registros do negócio. A Política de Privacidade não muda, e a tabela nova entra na exportação dos dados (SPEC-014).

---

## 14. Definition of Done da Spec

A SPEC-029 estará concluída quando:

- [x] as questões OPEN-001 a OPEN-012 tiverem sido decididas e registradas (01/12/2026), com a baseline ajustada: RN45 incluída; RF24, RF28, RF33, RN09, RN10 e RN12 alterados;
- [x] todos os critérios de aceitação (CA-01 a CA-16) estiverem implementados;
- [x] todos os invariantes (INV-001 a INV-010) estiverem preservados;
- [x] os testes derivados (T01 a T11) estiverem aprovados, com o CI verde em cada PR (a T11, homologação final, em 14/12/2026);
- [x] os RNFs aplicáveis (RNF01, RNF02, RNF05, RNF06) tiverem sido verificados como descrito na seção 10;
- [x] não existir divergência conhecida entre a implementação e esta Spec;
- [x] toda divergência em relação à baseline tiver sido explicitamente analisada e registrada nos documentos: a do diagrama de sequência da venda está nas notas da etapa 4, decidida pela equipe em 09/12/2026.

**Implementação por etapas** (referência: até cerca de 400 linhas por revisão). Divisão prevista, que pode ser ajustada na implementação, como nas SPEC-027 e SPEC-028:
1. o banco (a forma Transferência) e a gravação da venda com as contas de toda forma, junto da tela da venda (data de recebimento e "Recebido agora"), para a regra nova não chegar à homologação sem a tela. Entraram também o recebimento automático só nos cartões (com o débito), a taxa só neles, a origem "Venda" e a Transferência no gráfico (nota da etapa 1). **Feita em 01/12/2026 e homologada em 02/12/2026**;
2. a venda com data de até 90 dias, com as contas de cartão vencidas recebidas na hora e o aviso do mês encerrado. **Feita em 02/12/2026 e homologada em 03/12/2026**;
3. o Financeiro e as ligações: a tabela das mudanças de vencimento e o "Mudar vencimento", o detalhe da venda com a situação de cada pagamento, o aviso do cancelamento, a forma pré-preenchida no recebimento e a exportação. Dividida em três partes (nota da etapa 3a): 3a, o "Mudar vencimento" e a exportação da tabela nova, **feita e homologada em 03/12/2026**; 3b, o detalhe da venda e a forma preenchida, **feita e homologada em 03/12/2026**; 3c, o aviso no cancelamento e na troca, **feita e homologada em 04/12/2026**;
4. o roteiro final, os documentos (modelo lógico, de domínio e casos de uso) e a homologação. **Feita em 04/12/2026, e a homologação final (T11), em 14/12/2026.**

**Regra fundamental:** a implementação obedece a esta Spec aprovada. Se surgir conflito entre código, Spec e documentos de modelagem, o comportamento não é alterado em silêncio. A divergência é registrada com duas propostas, (1) corrigir a implementação ou (2) alterar a baseline, e a decisão é da equipe.
