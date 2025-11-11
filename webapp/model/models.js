sap.ui.define([
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/odata/v2/ODataModel",
    "sap/ui/Device",
    "sap/m/MessageBox"
], 
function (JSONModel, ODataModel, Device, MessageBox) {
    "use strict";

    return {
        /**
         * Provides runtime information for the device the UI5 app is running on as a JSONModel.
         * @returns {sap.ui.model.json.JSONModel} The device model.
         */
        createDeviceModel: function () {
            var oModel = new JSONModel(Device);
            oModel.setDefaultBindingMode("OneWay");
            return oModel;
        },

        /**
         * Creates and configures the OData v2 model for ZGWEWM_CONF_SAIDA_SRV service.
         * @returns {sap.ui.model.odata.v2.ODataModel} The configured OData model.
         */
        createODataModel: function () {
            try {
                var oModel = new ODataModel("/sap/opu/odata/sap/ZGWEWM_CONF_SAIDA_SRV/", {
                    defaultBindingMode: "TwoWay",
                    defaultCountMode: "Inline",
                    useBatch: false, // Disable batch for easier debugging
                    refreshAfterChange: false
                });

                // Attach error handler for global OData error handling
                oModel.attachRequestFailed(this._handleODataError);
                oModel.attachMetadataFailed(this._handleMetadataError);

                console.log("OData model created successfully");
                return oModel;
            } catch (e) {
                console.error("Error creating OData model:", e);
                // Return a mock model or null
                return null;
            }
        },

        /**
         * Creates the application state model for managing local data.
         * @returns {sap.ui.model.json.JSONModel} The application state model.
         */
        createAppStateModel: function () {
            var oData = {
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
            };
            var oModel = new JSONModel(oData);
            oModel.setDefaultBindingMode("TwoWay");
            return oModel;
        },

        /**
         * Global error handler for OData request failures.
         * @param {object} oEvent - The error event object
         * @private
         */
        _handleODataError: function (oEvent) {
            var oParameters = oEvent.getParameters();
            var oResponse = oParameters.response;
            
            // Skip handling for business logic errors (400 status) - let controllers handle them
            if (oResponse && oResponse.status === 400) {
                console.log("Business logic error (400) - letting controller handle it");
                return;
            }
            
            // Skip handling for all errors - let controllers handle them
            console.log("OData error - letting controller handle it");
            return;
        },

        /**
         * Error handler for metadata loading failures.
         * @param {object} oEvent - The error event object
         * @private
         */
        _handleMetadataError: function (oEvent) {
            var sMessage = "Falha ao carregar metadados do serviço. Verifique a conectividade com o servidor.";
            
            MessageBox.error(sMessage, {
                title: "Erro de Conectividade",
                details: "Não foi possível estabelecer conexão com o serviço OData"
            });
        }
    };

});