# Diagrama de Caso de Uso

## ERP + Calculadora de Precificação para Microempreendedores e Autônomos

*Documento complementar — construído a partir dos RF, RNF e Regras de Negócio*

---

```mermaid
flowchart LR
    Dono(["👤 Dono"])
    Gerente(["👤 Gerente"])
    Colaborador(["👤 Colaborador"])

    subgraph Sistema["Sistema: ERP + Calculadora de Precificacao"]
        direction TB
        UC0("Cadastrar Negocio - consulta CNPJ")
        UC1("Autenticar-se")
        UC2("Alternar entre Negocios")
        UC3("Convidar Colaborador")
        UC4("Definir Permissoes")
        UC5("Cadastrar Produto Fisico")
        UC6("Cadastrar Servico")
        UC6a("Vincular Materiais ao Servico")
        UC7("Registrar Entrada de Estoque")
        UC8("Registrar Saida Manual de Estoque")
        UC9("Consultar Alertas de Estoque Baixo")
        UC10("Calcular Preco de Venda")
        UC10a("Confirmar Preco de Venda")
        UC10b("Consultar Historico de Precos")
        UC11("Registrar Venda")
        UC11a("Registrar Pagamento")
        UC11b("Parcelar no Cartao de Credito")
        UC11c("Dar Baixa Automatica no Estoque")
        UC11d("Gerar Contas a Receber da Venda")
        UC11e("Marcar Recebido Agora")
        UC12("Consultar Fluxo de Caixa")
        UC12a("Registrar Despesa Operacional")
        UC13("Gerenciar Contas a Pagar e Receber")
        UC13a("Mudar Vencimento da Conta de Venda")
        UC14("Consultar Dashboard")
        UC15("Gerenciar Plano do Negocio")
        UC16("Gerenciar Despesas Fixas e Parametros de Precificacao")
        UC17("Ver Semaforo e Ponto de Equilibrio")
        UC18("Cancelar ou Trocar Venda")
        UC19("Consultar Projecao de Caixa")
        UC20("Registrar Compra de Fornecedor")
        UC20a("Gerar Contas a Pagar da Compra")
        UC20b("Atualizar Custo do Produto")
        UC21("Consultar Compras")
        UC22("Corrigir ou Cancelar Compra")
    end

    Dono --- UC0
    Dono --- UC1
    Dono --- UC2
    Dono --- UC3
    Dono --- UC4
    Dono --- UC5
    Dono --- UC6
    Dono --- UC7
    Dono --- UC8
    Dono --- UC9
    Dono --- UC10
    Dono --- UC11
    Dono --- UC12
    Dono --- UC13
    Dono --- UC13a
    Dono --- UC14
    Dono --- UC15
    Dono --- UC12a
    Dono --- UC16
    Dono --- UC17
    Dono --- UC18
    Dono --- UC19
    Dono --- UC20
    Dono --- UC21
    Dono --- UC22

    Gerente --- UC1
    Gerente --- UC2
    Gerente --- UC5
    Gerente --- UC6
    Gerente --- UC7
    Gerente --- UC8
    Gerente --- UC9
    Gerente --- UC10
    Gerente --- UC11
    Gerente --- UC12
    Gerente --- UC13
    Gerente --- UC13a
    Gerente --- UC14
    Gerente --- UC12a
    Gerente --- UC16
    Gerente --- UC17
    Gerente --- UC18
    Gerente --- UC19
    Gerente --- UC20
    Gerente --- UC21
    Gerente --- UC22

    Colaborador --- UC1
    Colaborador --- UC2
    Colaborador --- UC7
    Colaborador --- UC8
    Colaborador --- UC9
    Colaborador --- UC11
    Colaborador --- UC14
    Colaborador -.->|extend via permissao customizada| UC10
    Colaborador -.->|extend via permissao customizada| UC12a
    Colaborador -.->|extend via permissao customizada| UC18
    Colaborador -.->|extend via permissao customizada| UC20
    Colaborador -.->|extend via permissao customizada| UC11e
    Colaborador -.->|extend via permissao customizada| UC13a

    UC6 -.->|include| UC6a
    UC11 -.->|include| UC11a
    UC11 -.->|include| UC11c
    UC11 -.->|include| UC11d
    UC11a -.->|extend se Credito| UC11b
    UC11a -.->|extend se Dinheiro, PIX ou Transferencia| UC11e
    UC13 -.->|extend se conta de venda aberta| UC13a
    UC10 -.->|extend| UC10a
    UC10a -.->|include| UC10b
    UC20 -.->|include| UC7
    UC20 -.->|include| UC20a
    UC20 -.->|include| UC20b
```

## Legenda

| Elemento | Significado |
|---|---|
| Linha contínua (`---`) | Associação direta entre ator e caso de uso |
| `-.->\|include\|` | O caso de uso de origem sempre executa o caso de uso de destino como parte do seu fluxo |
| `-.->\|extend\|` | O caso de uso de destino só ocorre condicionalmente, estendendo o fluxo do caso de uso de origem |

## Casos de uso por ator

| Ator | Casos de uso |
|---|---|
| **Dono** | Todos os casos de uso principais, incluindo Cadastrar Negócio (consulta CNPJ), Convidar Colaborador, Definir Permissões e Gerenciar Plano do Negócio (exclusivos do Dono). |
| **Gerente** | Todos, exceto Cadastrar Negócio, Convidar Colaborador, Definir Permissões e Gerenciar Plano do Negócio. |
| **Colaborador** | Autenticar-se, Alternar entre Negócios, Registrar Entrada/Saída de Estoque, Consultar Alertas de Estoque Baixo, Registrar Venda, Consultar Dashboard (restrito a vendas do dia e alertas de estoque — RF63; sem semáforo). Acesso a Calcular Preço de Venda, Registrar Despesa Operacional, Cancelar ou Trocar Venda, às compras, a Marcar Recebido Agora e a Mudar Vencimento da Conta de Venda apenas via permissão customizada (RF06). |

**Compras de fornecedores (SPEC-027):** registrar exige *Estoque: criar* e *Financeiro: criar*; ver as compras, *Estoque: ver* e *Financeiro: ver*; corrigir o fornecedor e o documento, *Financeiro: editar*; cancelar, *Estoque: excluir* e *Financeiro: excluir*. Por padrão, o Dono e o Gerente fazem tudo, e o Colaborador não vê as compras. O suporte do HE vê as compras com o fornecedor mascarado e nunca registra, corrige nem cancela (RN37).

**Recebimento das vendas (SPEC-029):** toda venda gera as contas a receber dos seus pagamentos, de qualquer forma, com *Vendas: criar*. "Recebido agora" (Dinheiro, PIX e Transferência) e confirmar o recebimento no Financeiro exigem *Financeiro: criar* (OPEN-009); mudar o vencimento de uma conta de venda aberta, *Financeiro: editar*; ver as contas e o histórico das mudanças, *Financeiro: ver*. As contas de cartão (débito e crédito) são recebidas sozinhas no vencimento, com a taxa da maquininha. Por padrão, o Dono e o Gerente fazem tudo, e o Colaborador registra a venda sem "Recebido agora" e não vê as contas. O suporte do HE vê as contas das vendas e as mudanças de vencimento e nunca confirma recebimento nem muda vencimento; no negócio suspenso, tudo isso é recusado (CA-15).
