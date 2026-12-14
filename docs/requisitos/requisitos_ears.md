# Requisitos em Notação EARS

## ERP + Calculadora de Precificação para Microempreendedores e Autônomos

*Documento complementar — conversão dos Requisitos Funcionais e Não Funcionais para o padrão EARS (Easy Approach to Requirements Syntax)*

---

## 1. Autenticação, Multiempresa e Permissões

| ID | Padrão | Requisito EARS |
|---|---|---|
| RF01 | Ubíquo | O sistema deve permitir que o usuário realize cadastro e login utilizando e-mail e senha. |
| RF02 | Ubíquo | O sistema deve permitir que um usuário cadastre mais de um negócio associado à mesma conta. |
| RF03 | Orientado a evento | **QUANDO** o usuário selecionar outro negócio vinculado à sua conta, o sistema deve alternar o contexto ativo mantendo a sessão de login corrente. |
| RF04 | Ubíquo | O sistema deve permitir que o Dono do negócio convide colaboradores para acessar o sistema. |
| RF05 | Ubíquo | O sistema deve disponibilizar três papéis de acesso para atribuição a colaboradores: Dono (acesso total), Gerente (acesso total exceto configurações) e Colaborador (acesso restrito a Vendas, Estoque e Dashboard restrito). |
| RF06 | Feature opcional | **ONDE** o Dono configurar permissões granulares customizadas para um colaborador (matriz módulo × ação: ver, criar, editar, excluir/cancelar), o sistema deve aplicar essas permissões em vez do papel fixo padrão. |
| RF72 | Complexo (Evento + Indesejado) | **QUANDO** o Dono convidar um colaborador, o sistema deve enviar por e-mail um link de uso único e com validade, que ao ser aceito torna o convidado membro do negócio com o papel do convite, mesmo que ele ainda não tenha conta; **SE** o link estiver expirado, cancelado ou já usado, **ENTÃO** o sistema deve recusar o aceite. |
| RN01 | Ubíquo | O sistema deve restringir o acesso de cada colaborador exclusivamente aos negócios aos quais ele foi convidado, exceto o acesso de suporte liberado pelo Dono (RN30, RN31) e o acesso de emergência (RN38). |
| RN02 | Comportamento indesejado | **SE** um usuário sem o papel de Dono tentar convidar/remover colaboradores ou alterar permissões, **ENTÃO** o sistema deve impedir a ação e manter as permissões inalteradas. |
| RF58 | Orientado a evento | **QUANDO** o usuário informar o CNPJ (numérico ou com letras) no cadastro de um negócio, o sistema deve consultar a base pública de CNPJ da Receita Federal e preencher razão social, CNAE principal e regime tributário (Simples Nacional/MEI). |
| RF59 | Complexo (Evento + resposta condicional) | **QUANDO** o CNAE principal for obtido, o sistema deve sugerir o Anexo do Simples (ou o tipo de atividade, para MEI) e permitir edição; **SE** a consulta estiver indisponível, **ENTÃO** o sistema deve permitir o preenchimento manual desses dados; **SE** o usuário não possuir CNPJ, **ENTÃO** o sistema deve cadastrar o negócio no regime Autônomo e solicitar o percentual de imposto que ele paga. |
| RN24 | Ubíquo | O sistema deve aplicar um único Anexo do Simples por negócio sobre todo o faturamento (RBT12) do negócio. |
| RF69 | Complexo (Estado + Evento) | **ENQUANTO** o CNAE do negócio do Simples for sujeito ao Fator R, **QUANDO** o cálculo de preço for solicitado, o sistema deve calcular Fator R = folha de salários ÷ receita bruta, ambas no mesmo período usado no RBT12, aplicar o Anexo III se Fator R ≥ 28% ou o Anexo V caso contrário (valores parametrizáveis), e avisar quando o anexo efetivo mudar. |
| RN28 | Comportamento indesejado | **SE** um negócio sujeito ao Fator R ainda não tiver RBT12, **ENTÃO** o sistema deve usar o Anexo V até haver histórico de vendas. |
| RF74 | Complexo (Estado + Indesejado) | **ENQUANTO** a conta tiver o papel de Administrador da plataforma (concedido apenas por script), o sistema deve mostrar o painel de negócios somente com metadados, só depois do 2º fator verificado na sessão; **SE** a conta for membro de algum negócio ou tiver convite pendente, **ENTÃO** o sistema deve recusar a concessão do papel. |
| RF75 | Orientado a evento | **QUANDO** o Dono liberar o acesso do suporte informando motivo, módulos, o nível de cada módulo (ver ou ver e corrigir) e prazo (1 h, 24 h, 3 dias ou 7 dias; 1 h ou 12 h com correção), o sistema deve registrar a liberação, que vale até expirar ou até o Dono revogá-la. |
| RF76 | Complexo (Estado + Indesejado) | **ENQUANTO** houver liberação ativa, o sistema deve permitir que o Administrador veja somente os módulos liberados, com dados pessoais mascarados, e faça só as correções da lista fechada nos módulos marcados para correção; **SE** o Administrador tentar outra escrita ou acessar o negócio sem liberação ativa nem acesso de emergência aprovado, **ENTÃO** o sistema deve recusar a operação. |
| RF77 | Orientado a evento | **QUANDO** houver liberação, revogação, entrada, tela aberta, correção, desfazimento, pedido ou acesso de emergência, suspensão, troca de plano pela plataforma ou saída do modo suporte, o sistema deve registrar o evento com data, hora e autor e exibi-lo ao Dono em "Acessos do suporte". |
| RF78 | Comportamento indesejado | **SE** a versão aceita da Política de Privacidade e dos Termos for diferente da vigente, **ENTÃO** o sistema deve exigir o novo aceite antes de liberar o uso do app, permitindo apenas Minha conta e Sair. |
| RF82 | Complexo (Estado + Indesejado) | **ENQUANTO** a sessão de uma conta de Administrador não tiver o 2º fator verificado, o sistema deve mostrar só as telas do 2º fator e Sair; **SE** uma ação crítica for pedida sem código verificado nos últimos 10 min, **ENTÃO** o sistema deve pedir o código de novo antes de executá-la. |
| RF83 | Complexo (Evento + Indesejado) | **QUANDO** o Administrador fizer uma correção permitida, o sistema deve gravar o antes e o depois na mesma transação e mostrá-los ao Dono; **QUANDO** o Dono desfizer a correção em até 30 dias, o sistema deve gravar a compensação em nome do Dono; **SE** o registro tiver mudado depois da correção, **ENTÃO** o sistema deve recusar o desfazer. |
| RF84 | Complexo (Evento + Indesejado) | **QUANDO** outra conta de Administrador aprovar um pedido de emergência dentro de 12 h, o sistema deve abrir para quem pediu um acesso somente leitura aos módulos pedidos, por até 4 h, e mostrar o pedido e o acesso ao Dono; **SE** quem pediu tentar aprovar o próprio pedido, **ENTÃO** o sistema deve recusar. |
| RF85 | Orientado a evento | **QUANDO** um Administrador suspender ou reativar um negócio com motivo e descrição, o sistema deve aplicar a situação imediatamente, registrar o evento e avisar o Dono. |
| RN30 | Comportamento indesejado | **SE** o Administrador tentar acessar dados operacionais de um negócio sem liberação ativa do Dono nem acesso de emergência aprovado, **ENTÃO** o sistema deve recusar o acesso. |
| RN31 | Comportamento indesejado | **SE** alguém que não seja o Dono tentar liberar ou revogar o acesso do suporte, **ENTÃO** o sistema deve recusar a operação. |
| RN32 | Comportamento indesejado | **SE** houver tentativa de alterar ou apagar um registro de auditoria do suporte, **ENTÃO** o sistema deve recusar a operação. |
| RN37 | Comportamento indesejado | **SE** o Administrador tentar, em qualquer modo, uma ação fora da lista fechada de correções (inclusive vendas, clientes, fornecedores, equipe, configurações, plano, acesso do suporte e LGPD), **ENTÃO** o sistema deve recusar a operação. |
| RN38 | Complexo (Estado + Indesejado) | **ENQUANTO** houver acesso de emergência ativo, o sistema deve permitir só leitura com máscara e sem exportação e mostrar o acesso ao Dono, que pode encerrá-lo; **SE** o negócio tiver liberação ativa ou estiver encerrado, **ENTÃO** o sistema deve recusar o pedido de emergência. |
| RN39 | Complexo (Estado + Indesejado) | **ENQUANTO** o negócio estiver suspenso, o sistema deve permitir leitura, exportação dos dados e exclusão de conta; **SE** houver tentativa de escrita nos módulos ou em Configurações (exceto o acesso do suporte), **ENTÃO** o sistema deve recusá-la. |

---

## 2. Cadastro de Produto

| ID | Padrão | Requisito EARS |
|---|---|---|
| RF07 | Ubíquo | O sistema deve permitir o cadastro de itens dos tipos Produto Físico ou Serviço. |
| RF08 | Complexo (Estado + Evento) | **ENQUANTO** o tipo do item selecionado for Produto Físico, **QUANDO** o usuário submeter o formulário de cadastro, o sistema deve exigir o preenchimento de nome, custo, unidade de medida e categoria, aceitando estoque mínimo como campo opcional, o NCM como opcional ou obrigatório conforme a opção de nota fiscal do negócio (RF80, RN35), e sem solicitar quantidade em estoque.; **QUANDO** uma compra de fornecedor for registrada, o sistema deve atualizar o custo do produto pela escolha feita na compra e registrar a mudança no histórico de custo (RF91). |
| RF09 | Complexo (Estado + Evento) | **ENQUANTO** o tipo do item selecionado for Serviço, **QUANDO** o usuário submeter o formulário de cadastro, o sistema deve exigir o preenchimento de nome, custo e categoria, e deve perguntar se há materiais/insumos associados. |
| RF10 | Ubíquo | O sistema deve exigir que todo produto/serviço tenha uma unidade de medida definida (ex.: unidade, kg, litro, hora, caixa). |
| RF11 | Ubíquo | O sistema deve exigir que todo produto/serviço seja associado a uma categoria da lista fixa: Serviços, Produtos, Alimentação, Vestuário, Acessórios, Beleza, Saúde, Casa, Tecnologia, Outros. |
| RF79 | Complexo (Evento + Indesejado) | **QUANDO** o usuário criar uma subcategoria numa categoria fixa ou associá-la a um item, o sistema deve gravá-la para o negócio e permitir filtrar e buscar por ela no Catálogo e no Estoque; **SE** o nome já existir na categoria ou a subcategoria for de outra categoria ou de outro negócio, **ENTÃO** o sistema deve recusar a operação. |
| RF80 | Complexo (Estado + Evento + Indesejado) | **ENQUANTO** o item for Produto Físico, **QUANDO** o usuário informar um NCM, o sistema deve conferi-lo na tabela oficial vigente, mostrar a descrição e permitir buscá-lo por código ou por palavras; **SE** um NCM novo ou trocado não estiver na tabela vigente, **ENTÃO** o sistema deve recusar a gravação; **SE** o NCM já gravado deixar de estar vigente, **ENTÃO** o sistema deve mantê-lo e avisar que precisa de revisão. |
| RF87 | Complexo (Evento + Indesejado) | **QUANDO** o usuário informar o código interno de um produto ou serviço, o sistema deve gravá-lo em maiúsculas, mostrá-lo no Catálogo, no Estoque, na Nova venda e na troca, no detalhe da venda, na rentabilidade por item e na exportação, e encontrá-lo pela busca; **QUANDO** o usuário digitar na busca da Nova venda ou da troca o código exato de um item vendável e confirmar com Enter, o sistema deve adicionar o item à venda sem enviá-la; **SE** o código tiver formato inválido ou já estiver em uso por outro item ativo do negócio, **ENTÃO** o sistema deve recusar a gravação. |
| RF92 | Complexo (Evento + Indesejado) | **QUANDO** o usuário com permissão de ver o Catálogo e o Estoque exportar o Catálogo, o sistema deve gerar o arquivo em CSV ou PDF com os itens da lista e os filtros aplicados, sem o limite da página, com código, nome, tipo, categoria, subcategoria, unidade, NCM, custo, preço atual, comissão, estoque atual e mínimo, materiais dos serviços (só no CSV) e situação, nos dois planos; **SE** o usuário não tiver as duas permissões ou estiver no modo suporte, **ENTÃO** o sistema deve recusar a exportação. |
| RF12 | Orientado a evento | **QUANDO** o usuário indicar que um Serviço possui materiais, o sistema deve permitir vincular múltiplos Produtos Físicos já cadastrados no Estoque como materiais desse serviço. |
| RF13 | Orientado a evento | **QUANDO** um material for vinculado a um Serviço, o sistema deve preencher automaticamente a quantidade padrão de 1 unidade por execução, permitindo que o usuário edite esse valor. |
| RF14 | Ubíquo | O sistema deve tratar o registro da quantidade em estoque de um Produto Físico como uma operação separada, disponível somente após a conclusão do cadastro do produto. |
| RN03 | Orientado a evento | **QUANDO** um Produto Físico for criado, o sistema deve inicializar seu estoque com quantidade igual a zero. |
| RN04 | Orientado a estado | **ENQUANTO** o item for do tipo Serviço, o sistema deve excluí-lo do controle de estoque e permitir vincular materiais; **ENQUANTO** for Produto Físico, deve incluí-lo no controle de estoque. |
| RF64 | Feature opcional | **ONDE** o usuário informar manualmente o preço de venda de um item, o sistema deve salvá-lo como preço oficial e registrar no histórico a origem Manual. |
| RN23 | Comportamento indesejado | **SE** o usuário tentar adicionar a uma venda um item sem preço oficial confirmado, **ENTÃO** o sistema deve impedir a inclusão e orientar a definição do preço. |
| RN33 | Ubíquo | O sistema deve sugerir a margem padrão pela categoria do item, sem considerar a subcategoria, e não deve alterar preço, custo, estoque nem regras fiscais por causa da subcategoria. |
| RN34 | Comportamento indesejado | **SE** houver sugestão de NCM (pelos outros itens da mesma subcategoria), **ENTÃO** o sistema deve mostrá-la com o aviso de que a responsabilidade pela classificação é do negócio e só preencher o campo com a confirmação do usuário; o NCM não deve alterar preço, margem, custo, estoque nem impostos calculados. |
| RN35 | Complexo (Estado + Indesejado) | **ENQUANTO** a opção "Emito nota fiscal de produtos" estiver ligada, o sistema deve exigir o NCM no cadastro e na edição de produto físico; **SE** uma venda ou troca incluir produto físico sem NCM, **ENTÃO** o sistema deve recusá-la, sem considerar os materiais consumidos por serviços nem bloquear produto com NCM fora da tabela vigente. |
| RN40 | Complexo (Estado + Indesejado) | **ENQUANTO** um item estiver ativo, o sistema deve impedir que outro item ativo do mesmo negócio use o mesmo código interno, sem gerar nem sugerir códigos e sem usar o código em cálculo ou regra fiscal; **SE** um item arquivado for reativado com um código em uso por outro item ativo, **ENTÃO** o sistema deve recusar a reativação. |
| RN05 | Orientado a evento | **QUANDO** um Serviço com materiais vinculados for vendido, o sistema deve dar baixa automática no estoque desses materiais, na quantidade configurada; **ONDE** a quantidade usada for ajustada na venda, o sistema deve baixar a quantidade ajustada (SPEC-017). |

---

## 3. Estoque

| ID | Padrão | Requisito EARS |
|---|---|---|
| RF15 | Orientado a evento | **QUANDO** o usuário registrar uma entrada de estoque, manual ou por uma compra de fornecedor (RF91), **O SISTEMA DEVE** armazenar a quantidade informada e a data da movimentação e, na compra, a ligação com ela. |
| RF16 | Orientado a evento | **QUANDO** uma venda for registrada, **O SISTEMA DEVE** dar baixa automática no estoque dos itens e materiais envolvidos. |
| RF17 | Orientado a evento | **QUANDO** o usuário registrar uma baixa manual de estoque, **O SISTEMA DEVE** exigir a seleção de um motivo dentre: Perda, Quebra, Uso interno, Doação ou Outro. |
| RF18 | Orientado a evento | **QUANDO** o usuário tentar finalizar uma venda com itens cujas quantidades excedam o saldo em estoque, **O SISTEMA DEVE** bloquear a finalização e exibir um alerta de 'Estoque Insuficiente' para os itens específicos. |
| RF19 | Orientado a estado | **ENQUANTO** o estoque atual de um produto estiver igual ou abaixo do estoque mínimo, o sistema deve exibir um alerta visual associado ao produto. |
| RF20 | Complexo (Evento + resposta condicional) | **QUANDO** um produto completar seu primeiro ciclo (ao menos uma entrada e uma saída), o sistema deve sugerir o estoque mínimo como ⌈consumo médio diário dos últimos 90 dias × dias de cobertura do negócio (padrão 7)⌉, e deve permitir que o usuário sobrescreva esse valor manualmente a qualquer momento. |
| RF21 | Ubíquo | O sistema deve exibir o alerta de estoque baixo tanto na notificação do sistema (dashboard/lista) quanto no indicador visual do cadastro do produto. |
| RF88 | Complexo (Evento + Indesejado) | **QUANDO** o usuário com permissão de ver o Estoque e o Catálogo escolher uma data até hoje no Inventário, o sistema deve mostrar e exportar em CSV e PDF os produtos com quantidade diferente de zero ao fim daquele dia, inclusive arquivados, com código, descrição, unidade, NCM, quantidade, custo unitário naquela data, valor total e o total do estoque, nos dois planos; **SE** a data for futura, ou o acesso vier do modo suporte, **ENTÃO** o sistema deve recusar. |
| RN06 | Orientado a evento | **QUANDO** o estoque de um produto for insuficiente para a venda, **O SISTEMA DEVE** impedir a operação e não registrar a venda. |
| RN07 | Orientado a estado | **ENQUANTO** um produto sem estoque mínimo manual não tiver completado ao menos 1 ciclo de entrada e saída registrado, **O SISTEMA DEVE** manter o alerta de estoque baixo desativado para esse produto. |
| RN08 | Complexo (Evento + Opcional) | **QUANDO** um produto completar o primeiro ciclo de entrada e saída, o sistema deve sugerir o estoque mínimo automaticamente; **ONDE** o usuário informar um valor manual, o sistema deve utilizá-lo no lugar do sugerido. |
| RN41 | Complexo (Evento + Estado) | **QUANDO** o inventário de uma data for gerado, o sistema deve usar o saldo ao fim daquele dia refeito pelas movimentações (pela data da ocorrência, no horário do negócio) e o custo do histórico vigente naquele dia, sem alterar estoque, custo nem preço; **ENQUANTO** a data for anterior ao início do histórico de custo, o sistema deve usar o primeiro custo registrado e marcar a linha. **QUANDO** o custo de um item mudar, o sistema deve registrá-lo no histórico, que nunca é alterado nem apagado. |

---

## 4. Venda

| ID | Padrão | Requisito EARS |
|---|---|---|
| RF22 | Feature opcional | **ONDE** o usuário informar um cliente na venda, o sistema deve associar a venda a esse cliente, que pode ser cadastrado na própria venda com os dados opcionais do RF81. |
| RF22b | Ubíquo | O sistema deve permitir o registro de uma venda sem cliente identificado. |
| RF81 | Complexo (Evento + Indesejado) | **QUANDO** o usuário cadastrar ou editar um cliente (pessoa física ou empresa), o sistema deve exigir só o nome, aceitar documento, nome fantasia, inscrições estadual e municipal, e-mail, telefone e endereço opcionais, preencher o endereço pelo CEP e os dados da empresa (inclusive telefone e e-mail) pelo CNPJ quando a consulta responder, sem trocar o que já foi digitado, e mostrar o selo "completo para nota"; **SE** o CPF ou CNPJ for inválido ou já pertencer a outro cliente ativo do negócio, **ENTÃO** o sistema deve recusar a gravação. |
| RN36 | Complexo (Estado + Indesejado) | **ENQUANTO** o usuário não tiver permissão de editar clientes (*Vendas: editar*), o sistema deve entregar o documento, o e-mail, o telefone e o endereço dos clientes mascarados (do endereço, só município e UF); **SE** uma consulta externa for feita, **ENTÃO** o sistema não deve enviar o CPF; o selo "completo para nota" não deve bloquear a venda; o nome do cliente deve aparecer nas contas a receber para quem vê o Financeiro. |
| RF23 | Ubíquo | O sistema deve permitir que uma venda contenha múltiplos itens, combinando produtos físicos e/ou serviços. |
| RF24 | Ubíquo | O sistema deve suportar as formas de pagamento Dinheiro, PIX, Transferência, Cartão de Débito e Cartão de Crédito. |
| RF25 | Feature opcional | **ONDE** o usuário utilizar mais de uma forma de pagamento na mesma venda, o sistema deve permitir o registro do pagamento misto entre elas. |
| RF26 | Comportamento indesejado | **SE** a soma dos valores informados nas formas de pagamento for diferente do valor total da venda, **ENTÃO** o sistema deve impedir a conclusão do registro da venda, validando tanto na interface quanto no servidor. |
| RF27+RF28 | Complexo (Estado + Evento) | **ENQUANTO** a forma de pagamento selecionada for Cartão de Crédito, **QUANDO** o usuário definir o parcelamento (em até 12 vezes), o sistema deve gerar automaticamente as datas de vencimento das parcelas de forma mensal, a partir da data da venda; **QUANDO** a forma for Cartão de Débito, o vencimento deve ser o dia seguinte à venda; **QUANDO** a forma for Dinheiro, PIX ou Transferência, o vencimento deve ser a data de recebimento escolhida (padrão: o dia da venda). |
| RN09 | Orientado a evento | **QUANDO** uma venda for paga em Dinheiro, PIX ou Transferência, o sistema deve gerar uma conta a receber vencendo na data de recebimento escolhida e só lançar no caixa quando o recebimento for confirmado. |
| RN10 | Orientado a evento | **QUANDO** uma venda for paga (total ou parcialmente) em cartão, o sistema deve gerar contas a receber (no crédito, uma por parcela, mensais; no débito, uma, no dia seguinte) e recebê-las sozinho no vencimento, com o desconto da taxa média da maquininha. |
| RN12 | Orientado a evento | **QUANDO** uma venda for registrada, o sistema deve disparar a baixa de estoque dos itens envolvidos, na data da venda, e gerar as contas a receber correspondentes no Financeiro. |
| RF65 | Comportamento indesejado | **SE** um usuário sem papel de Dono ou Gerente (e sem permissão granular) tentar cancelar uma venda, **ENTÃO** o sistema deve impedir a ação; **QUANDO** um usuário autorizado cancelar uma venda, o sistema deve exigir o motivo e registrar quem cancelou e quando. |
| RN25 | Orientado a evento | **QUANDO** uma venda for cancelada, o sistema deve, em uma única transação, marcá-la como Cancelada, devolver o estoque dos produtos e materiais, cancelar as contas a receber abertas e estornar os valores já recebidos (exceto o crédito de troca), removendo-a do RBT12, do faturamento e do CMV%. |
| RF66 | Feature opcional | **ONDE** o operador optar por troca no cancelamento, o sistema deve registrar uma nova venda vinculada à original com itens de valor total menor ou igual ao original e reembolsar a diferença na forma escolhida. |
| RN26 | Comportamento indesejado | **SE** o crédito de troca solicitado for maior que o valor da venda original já recebido no caixa, **ENTÃO** o sistema deve limitar o crédito a esse valor e exigir que o restante da nova venda seja pago por outra forma. |
| RN11 | Orientado a evento | **QUANDO** um pagamento em cartão de crédito for parcelado, o sistema deve dividir o valor igualmente entre as parcelas, arredondando em centavos e somando a diferença à 1ª parcela, sem descontar a taxa da maquininha da parcela; a taxa é descontada no recebimento da conta (RN44). |

---

## 5. Financeiro

| ID | Padrão | Requisito EARS |
|---|---|---|
| RF29 | Ubíquo | O sistema deve manter um fluxo de caixa com registro de entradas, saídas e saldo atualizado. |
| RF30 | Complexo (Ubíquo + Opcional) | O sistema deve permitir o cadastro de contas a pagar e contas a receber, com data de vencimento e categoria; **ONDE** o usuário informar, o sistema deve guardar o fornecedor (conta a pagar), o cliente (conta a receber) e o nº do documento, e permitir corrigi-los a qualquer momento sem mudar valores.; **QUANDO** a conta a pagar nascer de uma compra, o sistema deve copiar o fornecedor e o nº do documento da compra e marcar a origem "Compra". |
| RF31 | Complexo (Evento + Indesejado) | **QUANDO** o usuário registrar um pagamento ou recebimento de uma conta, o sistema deve guardar a forma do pagamento, o desconto e o acréscimo (com o motivo), abater da conta o valor mais o desconto menos o acréscimo e, se parcial, manter o restante em aberto; **SE** a forma não for informada ou o abatido passar do restante, **ENTÃO** o sistema deve recusar o registro. |
| RF32 | Ubíquo | O sistema deve classificar todo lançamento financeiro em uma das categorias fixas: Vendas, Fornecedores, Impostos, Salário, Outros. |
| RF33 | Orientado a evento | **QUANDO** uma venda for registrada, o sistema deve gerar automaticamente as contas a receber dos pagamentos no módulo Financeiro, na categoria Vendas; o lançamento no caixa vem do recebimento confirmado. |
| RN14 | Orientado a estado | **ENQUANTO** uma conta a receber de cartão de crédito não tiver sido recebida, o sistema deve manter esse valor fora do saldo de caixa atual. |
| RN13 | Orientado a evento | **QUANDO** um lançamento ou conta a receber for gerado automaticamente por uma venda, o sistema deve classificá-lo na categoria Vendas. |
| RN22 | Orientado a evento | **QUANDO** o usuário registrar um pagamento ou recebimento (total ou parcial) de uma conta, o sistema deve gerar um lançamento no fluxo de caixa do valor pago ou recebido, vinculado à conta, com a categoria da conta e a forma do pagamento, e atualizar o status da conta; o desconto e o acréscimo não geram lançamento. |
| RF67 | Orientado a evento | **QUANDO** a rotina agendada diária executar ou o usuário acessar o Financeiro ou o Dashboard, o sistema deve gerar a conta a pagar do mês para cada despesa fixa ativa (e para o DAS, se MEI) ainda sem conta naquela competência, com vencimento, categoria e fornecedor definidos na despesa. |
| RF89 | Complexo (Evento + Indesejado) | **QUANDO** o usuário com permissão no Financeiro cadastrar ou editar um fornecedor (pessoa física ou empresa), o sistema deve exigir só o nome, aceitar os mesmos campos opcionais do cliente, preencher o endereço pelo CEP e os dados da empresa pelo CNPJ quando a consulta responder e mostrar o selo "completo para nota"; **SE** o CPF ou CNPJ for inválido ou já pertencer a outro fornecedor ativo do negócio, **ENTÃO** o sistema deve recusar a gravação. O detalhe do fornecedor deve mostrar também as compras dele e o total comprado. |
| RF90 | Orientado a evento | **QUANDO** o usuário buscar ou filtrar a lista de contas (descrição ou nº do documento, vencimento, data do pagamento, fornecedor ou cliente, forma, categoria e origem, inclusive "Compra"), o sistema deve mostrar só as contas que atendem a todos os filtros, dentro do histórico do plano, com os totais da lista filtrada (quantidade, total, pago, descontos, acréscimos e em aberto). |
| RF91 | Complexo (Evento + Indesejado) | **QUANDO** o usuário com permissão de criar no Estoque e no Financeiro confirmar uma compra de fornecedor, o sistema deve, numa só transação, dar a entrada de cada produto no estoque, gerar as contas a pagar (à vista e entrada, com vencimento na data da compra, e as parcelas), sem lançar no caixa, atualizar o custo de cada produto pela escolha feita na compra e atribuir o número sequencial; **SE** faltar o fornecedor, o nº do documento (sem marcar compra sem nota fiscal) ou um produto válido, ou se o nº já existir numa compra não cancelada do mesmo fornecedor, **ENTÃO** o sistema deve recusar a compra sem gravar nada. |
| RN42 | Complexo (Estado + Indesejado) | **ENQUANTO** o usuário não tiver permissão de editar no Financeiro, o sistema deve entregar o documento, o e-mail, o telefone e o endereço dos fornecedores mascarados (do endereço, só município e UF); **SE** uma consulta externa for feita, **ENTÃO** o sistema não deve enviar o CPF; **QUANDO** um fornecedor for excluído, o sistema deve apagá-lo se não tiver contas nem despesas fixas, ou anonimizá-lo mantendo as contas. |
| RN43 | Complexo (Evento + Indesejado) | **QUANDO** uma compra de fornecedor for registrada, o sistema deve gravá-la inteira ou nada, com total = produtos + frete + outras despesas − desconto rateados no custo das linhas, contas a pagar para o pagamento à vista, a entrada e as parcelas, sem lançar no caixa até o pagamento de cada conta e o custo de cada produto pela escolha da compra (médio ponderado, já marcado; desta compra; ou o atual); **QUANDO** a compra for cancelada com motivo, o sistema deve tirar do estoque, cancelar as contas em aberto e estornar os valores pagos numa só transação; **SE** algum saldo não cobrir a quantidade da compra, **ENTÃO** o sistema deve recusar o cancelamento; a compra nunca é apagada. |
| RN44 | Complexo (Evento + Indesejado) | **QUANDO** um pagamento ou recebimento de conta tiver desconto ou acréscimo, o sistema deve exigir o motivo e lançar no caixa só o valor pago ou recebido; **QUANDO** a rotina receber uma parcela de cartão vencida, o sistema deve descontar a taxa média da maquininha; **QUANDO** o usuário com permissão estornar um pagamento de conta, o sistema deve gravar o lançamento contrário e reabrir a conta; **SE** a conta for cancelada ou de venda cancelada, **ENTÃO** o sistema deve recusar o estorno. |
| RN45 | Complexo (Evento + Estado + Indesejado) | **QUANDO** uma venda for registrada, o sistema deve gerar as contas a receber de todos os pagamentos e só lançar no caixa o recebimento confirmado; **ENQUANTO** o usuário não tiver *Financeiro: criar*, o sistema não deve permitir "Recebido agora" nem o recebimento; **SE** a data da venda for anterior a 90 dias, **ENTÃO** o sistema deve recusar o registro; **QUANDO** a data da venda for de um mês encerrado, o sistema deve avisar antes do registro; **QUANDO** o usuário com *Financeiro: editar* mudar o vencimento de uma conta de venda aberta, o sistema deve registrar a mudança. |

---

## 6. Calculadora de Precificação

| ID | Padrão | Requisito EARS |
|---|---|---|
| RF34 | Orientado a evento | **QUANDO** o usuário solicitar o cálculo de preço de um item, o sistema deve calcular o preço de venda sugerido utilizando a fórmula Preço = Custo Total ÷ (1 − (Desp. Fixas% + Desp. Variáveis% + Imposto% + Margem%)). |
| RF35 | Orientado a estado | **ENQUANTO** o item calculado for um Serviço com materiais vinculados, o sistema deve somar ao custo base o custo dos materiais vinculados, considerando a quantidade configurada de cada material. |
| RF36 | Orientado a evento | **QUANDO** o usuário iniciar o cálculo de preço de um item, o sistema deve sugerir a margem padrão da categoria do item (tabela parametrizável inicializada com os percentuais de presunção da Lei 9.249/1995), permitindo edição pelo usuário. |
| RF37 | Orientado a evento | **QUANDO** o usuário utilizar a Calculadora de Precificação, o sistema deve exibir o regime tributário do negócio (MEI, Simples Nacional ou Autônomo, obtido no cadastro) para conferência. |
| RF38 | Complexo (Estado + Evento) | **ENQUANTO** o negócio for do Simples Nacional, **QUANDO** o cálculo de preço for solicitado, o sistema deve calcular a alíquota efetiva pelo Anexo do negócio e pela faixa em que limite inicial < RBT12 ≤ limite final: (RBT12 × Alíquota nominal − Parcela a deduzir) ÷ RBT12. **ENQUANTO** o negócio for Autônomo, o sistema deve usar como Imposto% o percentual informado no cadastro. |
| RF39 | Ubíquo | O sistema deve calcular automaticamente o RBT12 somando o valor total de todas as vendas não canceladas registradas nos 12 meses anteriores ao mês do cálculo, independentemente da forma de pagamento ou do recebimento, proporcionalizando quando houver menos de 12 meses de histórico (RN21). |
| RF40 | Orientado a evento | **QUANDO** o cálculo de preço for concluído, o sistema deve exibir o resultado ao usuário e aguardar confirmação explícita antes de salvar o valor como preço de venda oficial. |
| RF41 | Orientado a evento | **QUANDO** um novo preço for confirmado pelo usuário, o sistema deve registrar essa alteração no histórico de preços do produto/serviço. |
| RN16 | Orientado a evento | **QUANDO** um novo preço for confirmado, o sistema deve criar um novo registro de histórico, preservando todos os registros anteriores. |
| RF60 | Orientado a estado | **ENQUANTO** o negócio for MEI, o sistema deve somar o valor mensal do DAS às despesas fixas e utilizar Imposto% = 0 no markup e no ponto de equilíbrio. |
| RF61 | Comportamento indesejado | **SE** o RBT12 de um negócio MEI ultrapassar o limite anual de faturamento do MEI, **ENTÃO** o sistema deve exibir um alerta ao usuário. |
| RF48 | Ubíquo | O sistema deve permitir o cadastro das despesas fixas mensais do negócio, com descrição e valor mensal. |
| RF49 | Orientado a evento | **QUANDO** o usuário solicitar o cálculo de preço, o sistema deve calcular Desp. Fixas% dividindo o total de despesas fixas mensais pelo faturamento médio mensal (RBT12 ÷ meses com vendas, até 12). |
| RF50 | Orientado a estado | **ENQUANTO** o negócio não possuir histórico de vendas, o sistema deve solicitar capacidade mensal e ticket médio, recomendar faturamento estimado = capacidade × ticket médio e permitir que o usuário edite esse valor. |
| RF51 | Ubíquo | O sistema deve permitir que o usuário informe a taxa média de cartão/maquininha (%) do negócio para uso no cálculo de preço. |
| RF52 | Feature opcional | **ONDE** o usuário informar um percentual de comissão para um produto/serviço, o sistema deve somá-lo às despesas variáveis no cálculo de preço desse item e mostrar a comissão separada da taxa de cartão, com o valor em reais no preço sugerido e no preço oficial. |
| RF53 | Orientado a evento | **QUANDO** a Calculadora exibir a margem de lucro, o sistema deve informar que a Margem% é o ganho líquido do dono por venda, e não o lucro total do negócio. |
| RF54 | Comportamento indesejado | **SE** o faturamento estimado for menor que o ponto de equilíbrio mensal, **ENTÃO** o sistema deve exibir um alerta na Calculadora. |
| RN19 | Comportamento indesejado | **SE** a soma de Desp. Fixas% + Desp. Variáveis% + Imposto% + Margem% for maior ou igual a 100%, **ENTÃO** o sistema deve bloquear o cálculo e informar que o preço é inviável com os parâmetros atuais. |
| RN20 | Ubíquo | O sistema deve utilizar a taxa de cartão e a comissão na formação do preço e a taxa de cartão também como desconto sugerido e automático no recebimento das contas de venda no cartão (RN44), sem gerar repasse automático de comissão no MVP. |
| RN21 | Complexo (Evento + Indesejado) | **QUANDO** uma venda for registrada, inclusive com pagamento em cartão de crédito ainda não recebido, o sistema deve considerar seu valor total no faturamento bruto do mês da venda e, a partir do mês seguinte, no RBT12; **SE** houver menos de 12 meses anteriores com vendas, **ENTÃO** o sistema deve usar RBT12 = média mensal desses meses × 12 ou, sem nenhum mês anterior, faturamento mensal estimado × 12. |
| RN15 | Ubíquo | O sistema deve utilizar sempre o último preço confirmado pelo usuário como preço de venda oficial do produto/serviço nas vendas; **ONDE** um membro com permissão ajustar o preço de uma linha da venda, informando o motivo, o sistema deve cobrar o preço ajustado e registrar o preço oficial do momento, quem ajustou e o motivo (SPEC-017). |
| RN17 | Ubíquo | O sistema deve manter as faixas e percentuais de alíquota de MEI e Simples Nacional como configuração parametrizável, permitindo atualização sem alteração de código. |

---

## 7. Dashboard

| ID | Padrão | Requisito EARS |
|---|---|---|
| RF42 | Orientado a estado | **ENQUANTO** o usuário for Dono ou Gerente, o sistema deve exibir na tela inicial um resumo do dia contendo vendas do dia, saldo em caixa e alertas de estoque baixo. |
| RF43 | Ubíquo | O sistema deve exibir um gráfico de vendas por dia dos últimos 30 dias e permitir alternar para vendas por mês dos últimos 12 meses. |
| RF44 | Ubíquo | O sistema deve estruturar o dashboard de forma extensível, permitindo a adição de novos indicadores sem redesenho completo da tela. |
| RF55 | Ubíquo | O sistema deve calcular e exibir o ponto de equilíbrio mensal PE = Despesas fixas ÷ (1 − CMV% − Imposto% − Taxa média de cartão%). |
| RF56 | Ubíquo | O sistema deve calcular o faturamento meta mensal = Despesas fixas ÷ (1 − CMV% − Imposto% − Taxa média de cartão% − Margem meta%). |
| RF57 | Orientado a estado | **ENQUANTO** o faturamento bruto do mês for menor que o PE, o sistema deve exibir o semáforo em Vermelho; **ENQUANTO** estiver entre o PE e a Meta, em Amarelo; **ENQUANTO** for maior ou igual à Meta, em Verde. Sem margem meta configurada, o sistema deve indicar apenas a posição em relação ao PE e solicitar a configuração da meta. |
| RF62 | Complexo (Evento + Estado) | **QUANDO** uma venda for registrada, o sistema deve gravar o custo unitário de cada item vendido; **ENQUANTO** o negócio não possuir histórico de vendas, o sistema deve usar o CMV% estimado informado pelo usuário no lugar do CMV% apurado. |
| RF63 | Orientado a estado | **ENQUANTO** o usuário for Colaborador, o sistema deve exibir no Dashboard apenas vendas do dia e alertas de estoque baixo, ocultando saldo em caixa, semáforo, ponto de equilíbrio e gráficos de faturamento. |
| RF68 | Orientado a estado | **ENQUANTO** o usuário for Dono ou Gerente, o sistema deve exibir a projeção de caixa dos próximos 6 meses: saldo atual + contas a receber abertas − contas a pagar abertas por mês, usando as despesas fixas ativas para meses sem contas geradas. |

---

## 8. Modelo Freemium

| ID | Padrão | Requisito EARS |
|---|---|---|
| RF45 | Ubíquo | O sistema deve diferenciar as funcionalidades disponíveis no plano gratuito das disponíveis exclusivamente no plano pago. |
| RF46 | Ubíquo | O sistema deve permitir uso ilimitado de produtos, vendas e lançamentos financeiros para negócios no plano gratuito. |
| RF47 | Complexo (Opcional + Indesejado) | **ONDE** o negócio estiver no plano pago, o sistema deve disponibilizar relatórios avançados e gestão de múltiplos colaboradores (o inventário do estoque, RF88, vale nos dois planos e em qualquer data, e a exportação do Catálogo, RF92, nos dois planos); **SE** um negócio do plano gratuito tentar convidar um segundo colaborador (contando membros e convites pendentes), **ENTÃO** o sistema deve exigir o upgrade para o plano pago. |
| RF73 | Orientado a evento | **QUANDO** o Dono trocar o plano do negócio, o sistema deve aplicar o novo plano imediatamente, registrar quem trocou e quando e, na volta ao gratuito, manter todos os dados e suspender o acesso dos colaboradores além do limite. |
| RF86 | Complexo (Evento + Indesejado) | **QUANDO** outra conta de Administrador aprovar, em até 12 h, um pedido de troca de plano pela plataforma, o sistema deve aplicar o plano com as regras do RF73, registrá-lo como "pela plataforma" com o motivo e avisar o Dono; **SE** quem pediu tentar aprovar o próprio pedido, **ENTÃO** o sistema deve recusar. |
| RN18 | Comportamento indesejado | **SE** um negócio do plano gratuito atingir qualquer volume de produtos, vendas ou lançamentos, **ENTÃO** o sistema não deve bloquear novos registros por esse motivo, restringindo apenas funcionalidades exclusivas do plano pago. |
| RF70 | Feature opcional | **ONDE** o negócio estiver no plano pago, o sistema deve exibir o relatório de rentabilidade por item com faturamento, custo e margem real no período. |
| RF71 | Feature opcional | **ONDE** o negócio estiver no plano pago, o sistema deve permitir exportar relatórios de vendas, fluxo de caixa, contas e compras por período em CSV e PDF, com o fornecedor ou cliente, o nº do documento e os pagamentos (data, forma, valor, desconto e acréscimo, com o motivo) no relatório de contas, e uma linha por compra, com os produtos, os valores e o pago e o a pagar das contas, no relatório de compras (as canceladas com o motivo, fora dos totais). |

---

## 9. Requisitos Não Funcionais

| ID | Padrão | Requisito EARS |
|---|---|---|
| RNF01 | Ubíquo | O sistema deve ser uma aplicação web acessível via navegador, com layout responsivo para desktop e mobile. |
| RNF02 | Ubíquo | O sistema deve isolar logicamente os dados de cada negócio, impedindo acesso cruzado entre contas (arquitetura multi-tenant), inclusive por acesso direto à API pública do provedor do banco, exceto o acesso de suporte liberado pelo Dono (RN30, RN31) e o acesso de emergência (RN38). |
| RNF03 | Ubíquo | O sistema deve armazenar as senhas dos usuários utilizando hash seguro. |
| RNF04 | Orientado a evento | **QUANDO** o titular solicitar a exportação dos seus dados, o sistema deve gerar um arquivo .zip com os dados em JSON (completo) e CSV (por tabela); o sistema deve ainda manter política de privacidade e consentimento explícito. |
| RN27 | Orientado a evento | **QUANDO** o usuário solicitar a exclusão da conta, o sistema deve bloquear o acesso, anonimizar seus dados pessoais e todos os dados pessoais dos clientes e dos fornecedores dos negócios em que for o único Dono, e manter por 5 anos os registros fiscais e financeiros sem identificação pessoal; **QUANDO** um cliente for excluído sozinho, o sistema deve apagá-lo se não tiver vendas, ou anonimizá-lo mantendo as vendas (o fornecedor segue a RN42). |
| RN29 | Ubíquo | O sistema deve armazenar datas em UTC e calcular dia, mês e competência no fuso America/Sao_Paulo. |
| RNF05 | Orientado a evento | **QUANDO** houver alteração em estoque, em preço ou no custo de um item, inclusive por uma compra de fornecedor, o sistema deve registrar um log auditável e imutável contendo data, usuário responsável, valor anterior e novo e motivo (quando aplicável). |
| RNF06 | Ubíquo | O sistema deve responder ao cálculo de precificação e do RBT12 em tempo adequado, mesmo com histórico extenso de vendas. |
| RNF07 | Orientado a evento | **QUANDO** o usuário alternar entre negócios vinculados à sua conta, o sistema deve manter a sessão ativa. |
| RNF08 | Ubíquo | O sistema deve manter as faixas e percentuais de alíquota de MEI e Simples Nacional como configuração parametrizável. |
| RNF09 | Ubíquo | O sistema deve manter backup diário do banco: dump automatizado e privado enquanto estiver no plano gratuito do Supabase; backup nativo do plano pago em produção, mantendo o dump como cópia externa. |
| RNF10 | Ubíquo | O sistema deve manter uma arquitetura extensível nos módulos e no dashboard, suportando novos indicadores e integrações (Nota Fiscal, PIX, gateway de pagamento) sem reestruturação do core. |
| RNF11 | Ubíquo | O sistema deve manter ambientes separados de desenvolvimento, homologação e produção, com banco e credenciais próprios em cada um. |
| RNF12 | Comportamento indesejado | **SE** a sessão de uma conta de Administrador tiver mais de 8 h desde a entrada com senha, ou não tiver o 2º fator verificado, **ENTÃO** o sistema deve recusá-la e exigir novo login ou o código. |
