# Design Document

## Overview

Esta aplicação SAP Fiori freestyle implementará um sistema de conferência de saída EWM utilizando o padrão MVC do UI5. A aplicação será otimizada para dispositivos móveis (coletores) e seguirá as diretrizes de UX da SAP Fiori, proporcionando uma experiência intuitiva para operadores de armazém.

## Architecture

### Application Structure
```
webapp/
├── controller/
│   ├── App.controller.js           # Controller principal da aplicação
│   ├── TransporteInput.controller.js   # Tela 1 - Input de transporte/placa
│   ├── RemessaList.controller.js       # Tela 2 - Lista de remessas
│   └── ConferenciaHU.controller.js     # Tela 3 - Conferência de volumes
├── view/
│   ├── App.view.xml                # View principal com navegação
│   ├── TransporteInput.view.xml    # Tela de input inicial
│   ├── RemessaList.view.xml        # Lista de remessas
│   └── ConferenciaHU.view.xml      # Tela de conferência
├── model/
│   └── models.js                   # Configuração de modelos OData
├── css/
│   └── style.css                   # Estilos customizados para mobile
└── i18n/
    └── i18n.properties            # Textos da aplicação
```

### Navigation Flow
```mermaid
graph TD
    A[TransporteInput] --> B[RemessaList]
    B --> C[ConferenciaHU]
    C --> B
    B --> A
    C --> A
    C --> D[Ocorrencia]
```

## Components and Interfaces

### 1. TransporteInput View/Controller
**Responsabilidade**: Captura e validação inicial de transporte e placa

**Componentes UI5**:
- `sap.m.Input` para campos de transporte e placa
- `sap.m.Button` para ações "Início" e "Carregar"
- `sap.m.MessageToast` para feedback de validação

**Métodos principais**:
- `onCarregarPress()`: Valida campos e chama serviço de transporte
- `_validateInputs()`: Validação local dos campos obrigatórios
- `_loadTransporte()`: Integração com OData para buscar transporte

### 2. RemessaList View/Controller
**Responsabilidade**: Exibição de remessas com status visual

**Componentes UI5**:
- `sap.m.List` com `sap.m.StandardListItem` para listagem
- `sap.ui.core.Icon` para indicadores de status (verde/vermelho)
- `sap.m.Button` para navegação

**Métodos principais**:
- `onRemessaPress()`: Navegação para tela de conferência
- `_updateRemessaStatus()`: Cálculo de status baseado em volumes conferidos
- `_loadRemessas()`: Carregamento de remessas via OData

### 3. ConferenciaHU View/Controller
**Responsabilidade**: Conferência de volumes com validação em tempo real

**Componentes UI5**:
- `sap.m.Input` para leitura de HU com scanner integration
- `sap.m.Text` para exibição de contadores
- `sap.m.Button` para ações principais
- `sap.m.MessageBox` para confirmações

**Métodos principais**:
- `onHUSubmit()`: Validação e registro de HU
- `onConcluirPress()`: Finalização com validações
- `_validateHU()`: Validação de HU contra lista esperada
- `_finalizarCarregamento()`: Chamada do FunctionImport

## Data Models

### OData Model Configuration
```javascript
// models.js
sap.ui.define([
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/odata/v2/ODataModel"
], function (JSONModel, ODataModel) {
    "use strict";
    
    return {
        createDeviceModel: function () {
            // Device model para responsividade
        },
        
        createODataModel: function () {
            return new ODataModel("/sap/opu/odata/sap/ZGWEWM_CONF_SAIDA_SRV/", {
                defaultBindingMode: "TwoWay",
                defaultCountMode: "Inline"
            });
        }
    };
});
```

### Local State Management
**Modelo JSON para estado da aplicação**:
```javascript
{
    currentTransporte: {
        Tknum: "",
        Placa: "",
        Status: "",
        Mensagem: ""
    },
    currentRemessa: {
        Tknum: "",
        Vbeln: "",
        Status: "",
        QtdLida: 0,
        QtdEsperada: 0
    },
    conferencia: {
        volumesCarregados: 0,
        volumesEsperados: 0,
        huList: []
    }
}
```

## Error Handling

### Validation Strategy
1. **Client-side validation**: Campos obrigatórios e formato
2. **Server-side validation**: Validação de negócio via OData
3. **Network error handling**: Tratamento de falhas de conectividade

### Error Display Patterns
- `sap.m.MessageToast`: Feedback rápido para validações simples
- `sap.m.MessageBox`: Confirmações e erros críticos
- `sap.m.MessageStrip`: Mensagens persistentes na tela

### Error Recovery
```javascript
// Exemplo de tratamento de erro
_handleODataError: function(oError) {
    var sMessage = "Erro de comunicação com o servidor";
    if (oError.responseText) {
        try {
            var oErrorData = JSON.parse(oError.responseText);
            sMessage = oErrorData.error.message.value;
        } catch (e) {
            // Usar mensagem padrão
        }
    }
    MessageBox.error(sMessage);
}
```

## Testing Strategy

### Unit Testing
- **QUnit tests** para lógica de validação
- **Sinon.js** para mock de serviços OData
- **Coverage** mínima de 80% para controllers

### Integration Testing
- **OPA5 tests** para fluxos completos de usuário
- **Mock server** para simulação de cenários de backend
- **Device testing** em diferentes resoluções mobile

### Test Scenarios
1. **Happy path**: Fluxo completo sem erros
2. **Validation errors**: Campos obrigatórios e formatos
3. **Backend errors**: Falhas de comunicação e validação
4. **Edge cases**: Transportes sem remessas, HUs duplicados

## Mobile Optimization

### Responsive Design
- **Breakpoints**: Otimização para telas 320px-768px
- **Touch targets**: Botões com mínimo 44px de altura
- **Typography**: Tamanhos de fonte adequados para leitura mobile

### Performance Considerations
- **Lazy loading**: Carregamento sob demanda de dados
- **Local caching**: Cache de dados frequentemente acessados
- **Batch requests**: Agrupamento de chamadas OData


## Deployment Architecture

### Development Environment
- **UI5 CLI**: Ferramenta de build e desenvolvimento
- **Mock server**: Simulação de backend para desenvolvimento
- **Live reload**: Atualização automática durante desenvolvimento

### Production Deployment
- **SAP Launchpad**: Integração com Fiori Launchpad
- **CDN optimization**: Otimização de recursos estáticos
- **Monitoring**: Logs de erro e performance

### Configuration Management
```javascript
// manifest.json - configuração de produção
{
    "sap.app/dataSources/mainService": {
        "uri": "/sap/opu/odata/sap/ZGWEWM_CONF_SAIDA_SRV/",
        "type": "OData",
        "settings": {
            "odataVersion": "2.0"
        }
    }
}
```