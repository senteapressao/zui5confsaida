sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, MessageToast, MessageBox, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("zui5confsaida.controller.TransporteInput", {

        onInit: function () {
            // Initialize local model for current transport data
            var oModel = new sap.ui.model.json.JSONModel({
                currentTransporte: {
                    Tknum: "",
                    Placa: "",
                    Status: "",
                    Mensagem: ""
                }
            });
            this.getView().setModel(oModel);

            // Initialize global models if they don't exist
            this._initializeGlobalModels();
        },

        /**
         * Initialize global models for sharing data between views
         * @private
         */
        _initializeGlobalModels: function () {
            var oComponent = this.getOwnerComponent();

            // Initialize currentTransporte model if it doesn't exist
            if (!oComponent.getModel("currentTransporte")) {
                var oCurrentTransporteModel = new sap.ui.model.json.JSONModel({
                    Tknum: "",
                    Placa: "",
                    Status: "",
                    Mensagem: ""
                });
                oComponent.setModel(oCurrentTransporteModel, "currentTransporte");
            }

            // Initialize currentRemessa model if it doesn't exist
            if (!oComponent.getModel("currentRemessa")) {
                var oCurrentRemessaModel = new sap.ui.model.json.JSONModel({
                    Tknum: "",
                    Vbeln: "",
                    Status: "",
                    QtdLida: 0,
                    QtdEsperada: 0
                });
                oComponent.setModel(oCurrentRemessaModel, "currentRemessa");
            }

            // Initialize conferencia model if it doesn't exist
            if (!oComponent.getModel("conferencia")) {
                var oConferenciaModel = new sap.ui.model.json.JSONModel({
                    volumesCarregados: 0,
                    volumesEsperados: 0,
                    huList: []
                });
                oComponent.setModel(oConferenciaModel, "conferencia");
            }
        },

        /**
         * Event handler for "Carregar" button press
         * Validates input fields and loads transport data
         */
        onCarregarPress: function () {
            if (this._validateInputs()) {
                this._loadTransporte();
            }
        },

        /**
         * Event handler for "Início" button press
         * Clears form and resets to initial state
         */
        onInicioPress: function () {
            this._clearForm();
        },

        /**
         * Validates required input fields with comprehensive feedback
         * Requirements: 6.5
         * @returns {boolean} true if all required fields are filled
         * @private
         */
        _validateInputs: function () {
            var oView = this.getView();
            var sTransporte = oView.byId("transporteInput").getValue().trim();
            var sPlaca = oView.byId("placaInput").getValue().trim();
            var bValid = true;
            var aErrors = [];

            // Check if Transporte field is empty
            if (!sTransporte) {
                aErrors.push(this._getText("transporteRequired"));
                oView.byId("transporteInput").setValueState("Error");
                oView.byId("transporteInput").setValueStateText(this._getText("transporteRequired"));
                bValid = false;
            } else {
                oView.byId("transporteInput").setValueState("None");
                oView.byId("transporteInput").setValueStateText("");
            }

            // Check if Placa field is empty
            if (!sPlaca) {
                aErrors.push(this._getText("placaRequired"));
                oView.byId("placaInput").setValueState("Error");
                oView.byId("placaInput").setValueStateText(this._getText("placaRequired"));
                bValid = false;
            } else {
                oView.byId("placaInput").setValueState("None");
                oView.byId("placaInput").setValueStateText("");
            }

            // Show validation errors
            if (!bValid) {
                var sErrorMessage = aErrors.join(". ");
                MessageToast.show(sErrorMessage, {
                    duration: 4000,
                    width: "20em"
                });

                // Focus on first invalid field
                if (!sTransporte) {
                    oView.byId("transporteInput").focus();
                } else if (!sPlaca) {
                    oView.byId("placaInput").focus();
                }
            }

            return bValid;
        },

        /**
         * Clears the form inputs and resets model
         * @private
         */
        _clearForm: function () {
            var oModel = this.getView().getModel();
            oModel.setData({
                currentTransporte: {
                    Tknum: "",
                    Placa: "",
                    Status: "",
                    Mensagem: ""
                }
            });
        },

        /**
         * Gets text from i18n model
         * @param {string} sKey - i18n key
         * @returns {string} translated text
         * @private
         */
        _getText: function (sKey) {
            return this.getView().getModel("i18n").getResourceBundle().getText(sKey);
        },

        /**
         * Loads transport data from OData service with loading indicators
         * Requirements: 4.5, 4.6
         * @private
         */
        _loadTransporte: function () {
            var oView = this.getView();
            var oModel = this.getOwnerComponent().getModel();
            var oLocalModel = oView.getModel();

            var sTransporte = oView.byId("transporteInput").getValue().trim();
            var sPlaca = oView.byId("placaInput").getValue().trim();

            // Update local model with current values
            oLocalModel.setProperty("/currentTransporte/Tknum", sTransporte);
            oLocalModel.setProperty("/currentTransporte/Placa", sPlaca);

            // Show loading indicator with message
            oView.setBusy(true);
            MessageToast.show(this._getText("loadingTransporte"), {
                duration: 1000
            });

            // Build filter for OData call
            var aFilters = [
                new Filter("Tknum", FilterOperator.EQ, sTransporte),
                new Filter("Placa", FilterOperator.EQ, sPlaca)
            ];

            // Call OData service to validate transport
            oModel.read("/TransporteSet", {
                filters: aFilters,
                success: this._onTransporteLoadSuccess.bind(this),
                error: this._onTransporteLoadError.bind(this)
            });
        },

        /**
         * Success handler for transport loading with user feedback
         * Requirements: 4.5, 4.6
         * @param {object} oData - OData response
         * @private
         */
        _onTransporteLoadSuccess: function (oData) {
            var oView = this.getView();
            var oLocalModel = oView.getModel();
            var oComponent = this.getOwnerComponent();

            oView.setBusy(false);

            if (oData.results && oData.results.length > 0) {
                // Transport found - update local model
                var oTransporte = oData.results[0];
                oLocalModel.setProperty("/currentTransporte/Status", this._getText("statusSuccess"));
                oLocalModel.setProperty("/currentTransporte/Mensagem", this._getText("mensagemTransporteEncontrado"));

                // Update global model with transport data
                var oGlobalTransporteModel = oComponent.getModel("currentTransporte");
                oGlobalTransporteModel.setData({
                    Tknum: oTransporte.Tknum,
                    Placa: oTransporte.Placa || oView.byId("placaInput").getValue().trim(),
                    Status: this._getText("statusSuccess"),
                    Mensagem: this._getText("mensagemTransporteEncontrado")
                });

                // Show success message
                MessageToast.show(this._getText("transporteLoaded"), {
                    duration: 2000
                });

                // Navigate to RemessaList view
                this._navigateToRemessaList();
            } else {
                // Transport not found
                oLocalModel.setProperty("/currentTransporte/Status", this._getText("statusError"));
                oLocalModel.setProperty("/currentTransporte/Mensagem", this._getText("mensagemTransporteNaoEncontrado"));
                MessageBox.error(this._getText("transporteNotFound"));
            }
        },

        /**
         * Error handler for transport loading
         * @param {object} oError - Error object
         * @private
         */
        _onTransporteLoadError: function (oError) {
            var oView = this.getView();
            var oLocalModel = oView.getModel();

            oView.setBusy(false);

            oLocalModel.setProperty("/currentTransporte/Status", "ERROR");
            oLocalModel.setProperty("/currentTransporte/Mensagem", "Erro na comunicação");

            this._handleODataError(oError);
        },

        /**
         * Handles OData errors with comprehensive error feedback
         * Requirements: 6.5
         * @param {object} oError - Error object
         * @private
         */
        _handleODataError: function (oError) {
            var sMessage = this._getText("communicationError");
            var sDetails = "";
            var sTitle = this._getText("errorTitle");

            // Handle server errors
            if (oError.status >= 500) {
                sMessage = this._getText("serverError");
                sDetails = this._getText("contactSupport");
            } else if (oError.status === 404) {
                sMessage = this._getText("serviceNotFound");
                sDetails = this._getText("checkConfiguration");
            } else if (oError.status === 400 && oError.responseText) {
                // Handle business logic errors (400 status)
                try {
                    var oErrorData = JSON.parse(oError.responseText);
                    if (oErrorData.error && oErrorData.error.message && oErrorData.error.message.value) {
                        sMessage = oErrorData.error.message.value;

                        // Check for specific business error messages
                        if (sMessage.indexOf("SM já realizada") !== -1) {
                            sMessage = this._getText("smJaRealizada");
                        }

                        // Extract additional error details if available
                        if (oErrorData.error.innererror && oErrorData.error.innererror.errordetails) {
                            var aDetails = oErrorData.error.innererror.errordetails;
                            if (aDetails.length > 0 && aDetails[0].message) {
                                sDetails = aDetails[0].message;
                            }
                        }
                    }
                } catch (e) {
                    // Use default message if parsing fails
                    sDetails = "Status: " + oError.status + " - " + (oError.statusText || "Unknown error");
                }
            } else if (oError.responseText) {
                try {
                    var oErrorData = JSON.parse(oError.responseText);
                    if (oErrorData.error && oErrorData.error.message && oErrorData.error.message.value) {
                        sMessage = oErrorData.error.message.value;

                        // Extract additional error details if available
                        if (oErrorData.error.innererror && oErrorData.error.innererror.errordetails) {
                            var aDetails = oErrorData.error.innererror.errordetails;
                            if (aDetails.length > 0 && aDetails[0].message) {
                                sDetails = aDetails[0].message;
                            }
                        }
                    }
                } catch (e) {
                    // Use default message if parsing fails
                    sDetails = "Status: " + oError.status + " - " + (oError.statusText || "Unknown error");
                }
            }

            // Show error with details if available
            if (sDetails) {
                MessageBox.error(sMessage, {
                    title: sTitle,
                    details: sDetails
                });
            } else {
                MessageBox.error(sMessage, {
                    title: sTitle
                });
            }

            // Log error for debugging
            console.error("OData Error:", oError);
        },

        /**
         * Navigate back to previous screen (not applicable for start screen)
         * Requirements: 5.1
         */
        onVoltarPress: function () {
            // TransporteInput is the start screen, so "Voltar" should clear the form
            this._clearForm();
            MessageToast.show(this._getText("formCleared"));
        },

        /**
         * Handle Ocorrencia button press (placeholder for future implementation)
         * Requirements: 5.3, 5.4
         */
        onOcorrenciaPress: function () {
            MessageToast.show(this._getText("ocorrenciaNotImplemented"));
            // Future implementation: Navigate to ocorrencia screen
            // this.getOwnerComponent().getRouter().navTo("ocorrencia");
        },

        /**
         * Navigates to RemessaList view
         * @private
         */
        _navigateToRemessaList: function () {
            var oRouter = this.getOwnerComponent().getRouter();
            var oView = this.getView();
            var sTransporte = oView.byId("transporteInput").getValue().trim();
            var sPlaca = oView.byId("placaInput").getValue().trim();

            oRouter.navTo("remessaList", {
                transporte: encodeURIComponent(sTransporte),
                placa: encodeURIComponent(sPlaca)
            });
        }
    });
});