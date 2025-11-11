# Requirements Document

## Introduction

Esta especificação define os requisitos para uma aplicação SAP Fiori freestyle de conferência de saída EWM (Extended Warehouse Management). A aplicação permitirá aos operadores de armazém confirmar e validar o carregamento de volumes durante o processo de saída de mercadorias, garantindo que todos os volumes previstos sejam carregados corretamente nos transportes correspondentes.

## Requirements

### Requirement 1 - Identificação de Transporte e Placa

**User Story:** Como operador de armazém, eu quero informar o número do transporte e placa do veículo, para que o sistema possa validar e carregar as informações necessárias para o processo de conferência.

#### Acceptance Criteria

1. WHEN o operador acessa a aplicação THEN o sistema SHALL exibir uma tela inicial com campos para "Identificador" (transporte) e "Placa"
2. WHEN o operador clica em "Carregar" THEN o sistema SHALL validar se ambos os campos estão preenchidos
3. IF os campos não estiverem preenchidos THEN o sistema SHALL exibir mensagem de validação
4. WHEN os campos estão preenchidos THEN o sistema SHALL buscar o transporte na tabela VTTK onde TKNUM = transporte informado e EXTI1 = placa informada
5. IF o transporte não for encontrado THEN o sistema SHALL exibir mensagem "Transporte/placa não encontrados"
6. IF o transporte for encontrado THEN o sistema SHALL verificar se já existem registros na tabela ZTBEWM_CONF_SAID para dar continuidade ao processo
7. WHEN o transporte é validado THEN o sistema SHALL navegar para a tela de listagem de remessas

### Requirement 2 - Listagem de Remessas do Transporte

**User Story:** Como operador de armazém, eu quero visualizar todas as remessas vinculadas ao transporte selecionado, para que eu possa escolher qual remessa conferir primeiro.

#### Acceptance Criteria

1. WHEN o sistema carrega a tela de remessas THEN o sistema SHALL buscar todas as remessas vinculadas ao transporte na tabela VTTP
2. WHEN as remessas são carregadas THEN o sistema SHALL exibir uma lista com todas as remessas encontradas
3. WHEN o sistema exibe as remessas THEN o sistema SHALL mostrar indicadores visuais (verde/vermelho) do status de carregamento de cada remessa
4. WHEN o operador clica em uma remessa THEN o sistema SHALL navegar para a tela de conferência de volumes
5. WHEN o sistema calcula o status das remessas THEN o sistema SHALL comparar volumes esperados com volumes já conferidos na tabela de controle

### Requirement 3 - Conferência de Volumes (HUs)

**User Story:** Como operador de armazém, eu quero ler os códigos dos volumes (HUs) durante o carregamento, para que o sistema possa validar se cada volume pertence ao transporte e remessa corretos.

#### Acceptance Criteria

1. WHEN o operador acessa a tela de conferência THEN o sistema SHALL exibir informações do transporte, remessa selecionada e quantidade total de volumes esperados
2. WHEN a tela é carregada THEN o sistema SHALL mostrar um campo para leitura de HU e contador de volumes carregados
3. WHEN o operador lê um código HU THEN o sistema SHALL validar se o HU está previsto para aquele transporte e remessa
4. IF o HU não estiver previsto THEN o sistema SHALL exibir mensagem "Volume não previsto para carregamento"
5. IF o HU estiver previsto THEN o sistema SHALL incrementar o contador de volumes carregados em +1
6. WHEN um HU válido é lido THEN o sistema SHALL salvar a informação na tabela ZTBEWM_CONF_SAID
7. WHEN o sistema salva o HU THEN o sistema SHALL atualizar o campo "Volumes carregados" na tela

### Requirement 4 - Finalização do Carregamento

**User Story:** Como operador de armazém, eu quero finalizar o processo de carregamento de uma remessa, para que o sistema possa validar se todos os volumes foram carregados e disparar as movimentações necessárias.

#### Acceptance Criteria

1. WHEN o operador clica em "Concluir" THEN o sistema SHALL comparar a quantidade de volumes carregados com a quantidade esperada
2. IF houver divergência entre as quantidades THEN o sistema SHALL exibir mensagem "Divergência de volumes previstos encontrado" e bloquear a finalização
3. IF não houver divergência THEN o sistema SHALL disparar as movimentações das remessas não valoradas
4. WHEN o sistema dispara as movimentações THEN o sistema SHALL chamar a função /SCWM/PPF_POST_GM para cada documento encontrado
5. IF ocorrer falha na execução da função THEN o sistema SHALL exibir mensagem com detalhes da falha
6. WHEN a finalização é bem-sucedida THEN o sistema SHALL atualizar o status da remessa como concluída

### Requirement 5 - Navegação e Controles da Interface

**User Story:** Como operador de armazém, eu quero navegar facilmente entre as telas da aplicação, para que eu possa gerenciar o processo de conferência de forma eficiente.

#### Acceptance Criteria

1. WHEN o operador está em qualquer tela THEN o sistema SHALL fornecer opção "Voltar" para retornar à tela anterior
2. WHEN o operador está na tela de conferência THEN o sistema SHALL fornecer botão "Início" para voltar à tela inicial
3. WHEN o operador está na tela de conferência THEN o sistema SHALL fornecer botão "Ocorrência" para registrar problemas
4. WHEN o operador clica em "Ocorrência" THEN o sistema SHALL navegar para tela específica de registro de ocorrências
5. WHEN o operador usa a aplicação em dispositivos móveis THEN o sistema SHALL manter responsividade e usabilidade adequadas

### Requirement 6 - Integração com Backend SAP

**User Story:** Como sistema, eu preciso integrar com os serviços OData do backend SAP, para que todas as operações de validação e movimentação sejam executadas corretamente.

#### Acceptance Criteria

1. WHEN o sistema busca dados de transporte THEN o sistema SHALL utilizar o método GET da entidade Transporte do serviço ZGWEWM_CONF_SAIDA_SRV
2. WHEN o sistema busca remessas THEN o sistema SHALL utilizar o método GET da entidade Remessa com navegação a partir do transporte
3. WHEN o sistema registra conferência de HU THEN o sistema SHALL utilizar o método POST da entidade ConferenciaHU
4. WHEN o sistema finaliza carregamento THEN o sistema SHALL utilizar o FunctionImport ConcluirCarregamento
5. WHEN ocorrem erros de comunicação THEN o sistema SHALL exibir mensagens de erro apropriadas ao usuário
6. WHEN o sistema processa respostas do backend THEN o sistema SHALL tratar adequadamente mensagens de sucesso e erro retornadas