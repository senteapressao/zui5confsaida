sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/m/MessageBox"
], function (Controller, MessageToast, MessageBox) {
    "use strict";

    return Controller.extend("zui5confsaida.controller.ConferenciaHU", {

        onInit: function () {
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("conferenciaHU").attachPatternMatched(this._onRouteMatched, this);

            // Initialize local model for current HU input
            var oLocalModel = new sap.ui.model.json.JSONModel({
                currentHU: ""
            });
            this.getView().setModel(oLocalModel);

            // Ensure global models are available in the view
            var oComponent = this.getOwnerComponent();
            this.getView().setModel(oComponent.getModel("currentTransporte"), "currentTransporte");
            this.getView().setModel(oComponent.getModel("currentRemessa"), "currentRemessa");
            this.getView().setModel(oComponent.getModel("conferencia"), "conferencia");
        },

        _onRouteMatched: function (oEvent) {
            var oArguments = oEvent.getParameter("arguments");
            var sTransporte = decodeURIComponent(oArguments.transporte);
            var sPlaca = decodeURIComponent(oArguments.placa);
            var sRemessa = decodeURIComponent(oArguments.remessa);

            // Ensure transport and remessa data are available in global models
            this._ensureGlobalModelsData(sTransporte, sPlaca, sRemessa);

            // Load remessa data and expected volumes
            this._loadRemessaData(sRemessa);

            // Set focus on HU input after view is rendered
            setTimeout(function() {
                this.byId("huInput").focus();
            }.bind(this), 100);
        },

        /**
         * Ensure global models have the necessary data
         * @param {string} sTransporte - Transport number
         * @param {string} sPlaca - Vehicle plate
         * @param {string} sRemessa - Remessa number
         */
        _ensureGlobalModelsData: function (sTransporte, sPlaca, sRemessa) {
            var oComponent = this.getOwnerComponent();

            // Update currentTransporte model
            var oCurrentTransporteModel = oComponent.getModel("currentTransporte");
            var oTransporteData = oCurrentTransporteModel.getData();

            // Always update with route parameters to ensure data consistency
            oCurrentTransporteModel.setData({
                Tknum: sTransporte,
                Placa: sPlaca,
                Status: oTransporteData.Status || "SUCCESS",
                Mensagem: oTransporteData.Mensagem || "Transporte carregado"
            });

            // Update currentRemessa model
            var oCurrentRemessaModel = oComponent.getModel("currentRemessa");
            var oRemessaData = oCurrentRemessaModel.getData();

            // Always update with route parameters to ensure data consistency
            oCurrentRemessaModel.setData({
                Tknum: sTransporte,
                Vbeln: sRemessa,
                Status: oRemessaData.Status || "inProgress",
                QtdLida: oRemessaData.QtdLida || 0,
                QtdEsperada: oRemessaData.QtdEsperada || 0
            });

            // Global models updated
        },

        _loadRemessaData: function (sRemessa) {
            var oModel = this.getOwnerComponent().getModel();
            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();
            var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
            var sPath = "/RemessaSet(Tknum='" + oCurrentTransporte.Tknum + "',Vbeln='" + sRemessa + "')";

            // Check if conferencia model already has data from previous screen
            var oConferenciaData = oConferenciaModel.getData();
            var bHasExistingData = oConferenciaData && 
                                 (oConferenciaData.volumesEsperados > 0 || oConferenciaData.volumesCarregados > 0);

            if (bHasExistingData) {
                // Use existing data from previous screen, just ensure currentRemessa model is updated
                var oCurrentRemessaModel = this.getOwnerComponent().getModel("currentRemessa");
                oCurrentRemessaModel.setProperty("/QtdEsperada", oConferenciaData.volumesEsperados);
                oCurrentRemessaModel.setProperty("/QtdLida", oConferenciaData.volumesCarregados);
                // Using existing conferencia data
                return;
            }

            // Only load from OData if no existing data is available
            oModel.read(sPath, {
                success: function (oData) {
                    oConferenciaModel.setProperty("/volumesEsperados", oData.QtdEsperada || 0);
                    oConferenciaModel.setProperty("/volumesCarregados", oData.QtdLida || 0);
                    
                    // Update currentRemessa model with loaded data
                    var oCurrentRemessaModel = this.getOwnerComponent().getModel("currentRemessa");
                    oCurrentRemessaModel.setProperty("/QtdEsperada", oData.QtdEsperada || 0);
                    oCurrentRemessaModel.setProperty("/QtdLida", oData.QtdLida || 0);
                }.bind(this),
                error: function (oError) {
                    this._handleODataError(oError);
                }.bind(this)
            });
        },

        /**
         * Handle HU submission from input field or button press with validation feedback
         * Requirements: 6.5
         */
        onHUSubmit: function () {
            var sHU = this.getView().getModel().getProperty("/currentHU");
            var oHUInput = this.byId("huInput");

            if (!sHU || sHU.trim() === "") {
                var sMessage = this.getView().getModel("i18n").getResourceBundle().getText("huRequired");
                MessageToast.show(sMessage, {
                    duration: 3000,
                    width: "15em"
                });

                // Set error state on input field
                oHUInput.setValueState("Error");
                oHUInput.setValueStateText(sMessage);
                oHUInput.focus();
                return;
            }

            // Clear error state if HU is provided
            oHUInput.setValueState("None");
            oHUInput.setValueStateText("");

            // Decode HU value: extract the last value after the last semicolon if present
            var sDecodedHU = this._decodeHU(sHU.trim());

            // Update the input field with the decoded value
            this.getView().getModel().setProperty("/currentHU", sDecodedHU);

            // Validate HU against expected list
            this._validateHU(sDecodedHU);
        },

        /**
         * Decode HU value to extract the actual HU code
         * If the value contains semicolons, extract the last value
         * @param {string} sHU - The raw HU input value
         * @returns {string} The decoded HU code
         */
        _decodeHU: function (sHU) {
            if (!sHU) {
                return "";
            }

            // Check if the value contains semicolons
            if (sHU.indexOf(";") !== -1) {
                // Split by semicolon and get the last value
                var aParts = sHU.split(";");
                var sLastValue = aParts[aParts.length - 1].trim();
                
                // Return the last value if it's not empty
                if (sLastValue) {
                    return sLastValue;
                }
                
                // If the last value is empty, try to get the previous non-empty value
                for (var i = aParts.length - 1; i >= 0; i--) {
                    var sValue = aParts[i].trim();
                    if (sValue) {
                        return sValue;
                    }
                }
            }

            // If no semicolon or no valid value found, return the original value
            return sHU;
        },

        /**
         * Validate HU using function import ValidateHU
         * @param {string} sHU - The HU code to validate
         */
        _validateHU: function (sHU) {
            var oModel = this.getOwnerComponent().getModel();
            var oView = this.getView();
            var oCurrentRemessa = this.getOwnerComponent().getModel("currentRemessa").getData();

            // Prepare parameters for function import
            var oParameters = {
                HU: sHU,
                Vbeln: oCurrentRemessa.Vbeln
            };

            // Show loading indicator
            oView.setBusy(true);
            MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("validatingHU"), {
                duration: 1000
            });

            // Call ValidateHU function import
            oModel.callFunction("/ValidateHU", {
                urlParameters: oParameters,
                method: "POST",
                success: function (oData) {
                    oView.setBusy(false);
                    
                    // Check if HU field is returned (indicating valid HU)
                    if (oData.Huident) {
                        // HU is valid, proceed with registration
                        this._registerHU(sHU);
                    } else {
                        // HU is not valid
                        MessageBox.error(this.getView().getModel("i18n").getResourceBundle().getText("huNotExpected"));
                    }
                }.bind(this),
                error: function (oError) {
                    oView.setBusy(false);
                    this._handleODataError(oError);
                }.bind(this)
            });
        },

        /**
         * Register valid HU and update counters
         * @param {string} sHU - The validated HU code
         */
        _registerHU: function (sHU) {
            // Create OData POST call to ConferenciaHU entity
            this._createConferenciaHU(sHU);
        },

        /**
         * Create OData POST call to ConferenciaHU entity with loading indicators
         * Requirements: 4.5, 4.6
         * @param {string} sHU - The HU code to register
         */
        _createConferenciaHU: function (sHU) {
            var oModel = this.getOwnerComponent().getModel();
            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();
            var oCurrentRemessa = this.getOwnerComponent().getModel("currentRemessa").getData();
            var oView = this.getView();

            var oData = {
                Tknum: oCurrentTransporte.Tknum,
                Vbeln: oCurrentRemessa.Vbeln,
                Huident: sHU
            };

            // Show loading indicator
            oView.setBusy(true);
            MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("registeringHU"), {
                duration: 1000
            });

            oModel.create("/ConferenciaHUSet", oData, {
                success: function (oCreatedData) {
                    oView.setBusy(false);
                    
                    // Check if the response contains an error status
                    if (oCreatedData && (oCreatedData.Status === "E" || oCreatedData.Status === "ERROR")) {
                        // Backend returned an error in the data, handle as error
                        var sErrorMessage = oCreatedData.Mensagem || this.getView().getModel("i18n").getResourceBundle().getText("huNotExpected");
                        MessageBox.error(sErrorMessage, {
                            onClose: function () {
                                // Clear input field after error
                                this.getView().getModel().setProperty("/currentHU", "");
                                
                                // Focus back to input for next scan
                                setTimeout(function() {
                                    this.byId("huInput").focus();
                                }.bind(this), 50);
                            }.bind(this)
                        });
                        return;
                    }
                    
                    // Update local state after successful HU registration
                    this._updateLocalStateAfterHURegistration(sHU, oCreatedData);
                }.bind(this),
                error: function (oError) {
                    oView.setBusy(false);
                    // Handle specific error for "Volume não previsto para carregamento"
                    this._handleConferenciaHUError(oError);
                }.bind(this)
            });
        },

        /**
         * Update local state after successful HU registration
         * @param {string} sHU - The registered HU code
         * @param {object} oCreatedData - Data returned from successful POST
         */
        _updateLocalStateAfterHURegistration: function (sHU, oCreatedData) {
            var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
            var iCurrentVolumes = oConferenciaModel.getProperty("/volumesCarregados") || 0;

            // Increment volume counter
            var iNewVolumes = iCurrentVolumes + 1;
            oConferenciaModel.setProperty("/volumesCarregados", iNewVolumes);

            // Add HU to the list
            var aHUList = oConferenciaModel.getProperty("/huList") || [];
            aHUList.push({
                HU: sHU,
                Timestamp: oCreatedData.DataHora || new Date(),
                Status: oCreatedData.Status || "OK"
            });
            oConferenciaModel.setProperty("/huList", aHUList);

            // Clear input field
            this.getView().getModel().setProperty("/currentHU", "");

            // Focus back to input for next scan
            setTimeout(function() {
                this.byId("huInput").focus();
            }.bind(this), 50);

            // Show success message
            MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("huRegistered", [sHU]));

            // Update display
            this._updateVolumeDisplay();
        },

        /**
         * Handle ConferenciaHU specific errors
         * @param {object} oError - The error object from OData call
         */
        _handleConferenciaHUError: function (oError) {
            var sMessage = "Erro ao registrar volume";

            if (oError.responseText) {
                try {
                    var oErrorData = JSON.parse(oError.responseText);
                    if (oErrorData.error && oErrorData.error.message) {
                        var sErrorMessage = oErrorData.error.message.value;

                        // Check for specific error message
                        if (sErrorMessage.includes("não previsto para carregamento") ||
                            sErrorMessage.includes("not expected for loading")) {
                            sMessage = this.getView().getModel("i18n").getResourceBundle().getText("huNotExpected");
                        } else {
                            sMessage = sErrorMessage;
                        }
                    }
                } catch (e) {
                    // Use default message
                }
            }

            // Show error message
            MessageBox.error(sMessage, {
                onClose: function () {
                    // Clear input field after error
                    this.getView().getModel().setProperty("/currentHU", "");
                    
                    // Focus back to input for next scan
                    setTimeout(function() {
                        this.byId("huInput").focus();
                    }.bind(this), 50);
                }.bind(this)
            });
        },

        /**
         * Update volume display after HU registration
         */
        _updateVolumeDisplay: function () {
            var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
            var iCarregados = oConferenciaModel.getProperty("/volumesCarregados");
            var iEsperados = oConferenciaModel.getProperty("/volumesEsperados");

            // Update current remessa model with new count
            var oCurrentRemessaModel = this.getOwnerComponent().getModel("currentRemessa");
            oCurrentRemessaModel.setProperty("/QtdLida", iCarregados);

            // Visual feedback if all volumes are loaded
            if (iCarregados === iEsperados) {
                MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("allVolumesLoaded"));
                
                // Check if all remessas are completed and show popup if so
                this._checkAllRemessasCompletedAndShowPopup();
            }
        },

        /**
         * Navigate back to remessa list
         */
        onVoltarPress: function () {
            var oRouter = this.getOwnerComponent().getRouter();
            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();
            
            oRouter.navTo("remessaList", {
                transporte: encodeURIComponent(oCurrentTransporte.Tknum),
                placa: encodeURIComponent(oCurrentTransporte.Placa)
            });
        },

        /**
         * Navigate to start screen with confirmation
         * Requirements: 4.5, 4.6
         */
        onInicioPress: function () {
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();

            MessageBox.confirm(oResourceBundle.getText("confirmBackToStart"), {
                title: oResourceBundle.getText("confirmNavigation"),
                actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.CANCEL,
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.OK) {
                        var oRouter = this.getOwnerComponent().getRouter();
                        oRouter.navTo("transporteInput");
                    }
                }.bind(this)
            });
        },

        /**
         * Navigate to occurrence screen (placeholder)
         */
        onOcorrenciaPress: function () {
            MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("ocorrenciaNotImplemented"));
        },

        /**
         * Finalize loading process with volume validation
         * Requirements: 4.1, 4.2
         */
        onConcluirPress: function () {
            var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
            var iCarregados = oConferenciaModel.getProperty("/volumesCarregados") || 0;
            var iEsperados = oConferenciaModel.getProperty("/volumesEsperados") || 0;

            // Requirement 4.1: Compare loaded volumes with expected volumes
            if (iCarregados !== iEsperados) {
                // Requirement 4.2: Display "Divergência de volumes previstos encontrado" message and block completion
                MessageBox.error(this.getView().getModel("i18n").getResourceBundle().getText("volumeDivergence"));
                return;
            }

            // If no volume divergence, proceed with finalization
            this._finalizarCarregamento();
        },

        /**
         * Finalize loading process with confirmation dialog
         * Requirements: 4.3, 4.4, 4.5, 4.6
         */
        _finalizarCarregamento: function () {
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
            var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
            var iCarregados = oConferenciaModel.getProperty("/volumesCarregados") || 0;
            var iEsperados = oConferenciaModel.getProperty("/volumesEsperados") || 0;

            // Show detailed confirmation dialog before proceeding
            var sConfirmText = oResourceBundle.getText("confirmFinalizationDetailed", [iCarregados, iEsperados]);

            MessageBox.confirm(sConfirmText, {
                title: oResourceBundle.getText("confirmFinalizationTitle"),
                actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.OK,
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.OK) {
                        // Requirement 4.3: Call ConcluirCarregamento function import
                        this._callConcluirCarregamentoFunction();
                    }
                }.bind(this)
            });
        },

        /**
         * Call ConcluirCarregamento function import with enhanced loading indicators
         * Requirements: 4.3, 4.4, 4.5, 4.6
         */
        _callConcluirCarregamentoFunction: function () {
            var oModel = this.getOwnerComponent().getModel();
            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();
            var oCurrentRemessa = this.getOwnerComponent().getModel("currentRemessa").getData();
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();

            // Prepare parameters for function import
            var oParameters = {
                Tknum: oCurrentTransporte.Tknum,
                Vbeln: oCurrentRemessa.Vbeln,
                Placa: oCurrentTransporte.Placa
            };

            // Show loading indicator with custom message
            sap.ui.core.BusyIndicator.show(0);
            MessageToast.show(oResourceBundle.getText("finalizingCarregamento"), {
                duration: 2000
            });

            // Requirement 4.3: Call POST function to trigger shipment movements
            oModel.callFunction("/ConcluirCarregamento", {
                urlParameters: oParameters,
                method: "POST",
                success: function (oData) {
                    sap.ui.core.BusyIndicator.hide();
                    // Requirement 4.5, 4.6: Handle successful completion with feedback and navigation
                    this._handleFinalizationSuccess(oData);
                }.bind(this),
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                    // Requirement 4.4: Handle backend function failures
                    this._handleFinalizationError(oError);
                }.bind(this)
            });
        },

        /**
         * Handle successful finalization
         * Requirements: 4.5, 4.6
         * @param {object} oData - Response data from function import
         */
        _handleFinalizationSuccess: function (oData) {
            var sMessage = this.getView().getModel("i18n").getResourceBundle().getText("carregamentoConcluido");

            // Extract message from backend response if available
            if (oData && oData.ConcluirCarregamento && oData.ConcluirCarregamento.Mensagem) {
                sMessage = oData.ConcluirCarregamento.Mensagem;
            }

            // Update remessa status to completed
            var oCurrentRemessaModel = this.getOwnerComponent().getModel("currentRemessa");
            oCurrentRemessaModel.setProperty("/Status", "completed");

            // Requirement 4.5: Show success feedback
            MessageBox.success(sMessage, {
                onClose: function () {
                    // Check if all remessas are completed to determine navigation
                    this._checkAllRemessasCompletedAndNavigate();
                }.bind(this)
            });
        },

        /**
         * Handle finalization errors
         * Requirement: 4.4
         * @param {object} oError - Error object from function import
         */
        _handleFinalizationError: function (oError) {
            var sMessage = "Erro ao finalizar carregamento";

            // Extract detailed error message from backend response
            if (oError.responseText) {
                try {
                    var oErrorData = JSON.parse(oError.responseText);
                    if (oErrorData.error && oErrorData.error.message) {
                        sMessage = oErrorData.error.message.value;

                        // Check for specific backend function failure messages
                        if (oErrorData.error.innererror && oErrorData.error.innererror.errordetails) {
                            var aDetails = oErrorData.error.innererror.errordetails;
                            if (aDetails.length > 0 && aDetails[0].message) {
                                sMessage = aDetails[0].message;
                            }
                        }
                    }
                } catch (e) {
                    // Use default message if JSON parsing fails
                }
            }

            // Requirement 4.4: Display error message with details of the failure
            MessageBox.error(sMessage, {
                title: this.getView().getModel("i18n").getResourceBundle().getText("errorTitle"),
                details: oError.statusText || this.getView().getModel("i18n").getResourceBundle().getText("falhaExecucaoFuncao")
            });
        },

        /**
         * Handle OData errors with comprehensive error feedback
         * Requirements: 6.5
         * @param {object} oError - The error object
         * @private
         */
        _handleODataError: function (oError) {
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
            var sMessage = oResourceBundle.getText("errorCommunication");
            var sDetails = "";
            var sTitle = oResourceBundle.getText("errorTitle");

            // Handle server errors
            if (oError.status >= 500) {
                sMessage = oResourceBundle.getText("serverError");
                sDetails = oResourceBundle.getText("contactSupport");
            } else if (oError.status === 404) {
                sMessage = oResourceBundle.getText("serviceNotFound");
                sDetails = oResourceBundle.getText("checkConfiguration");
            } else if (oError.status === 400 && oError.responseText) {
                // Handle business logic errors (400 status)
                try {
                    var oErrorData = JSON.parse(oError.responseText);
                    if (oErrorData.error && oErrorData.error.message && oErrorData.error.message.value) {
                        sMessage = oErrorData.error.message.value;

                        // Check for specific business error messages
                        if (sMessage.indexOf("SM já realizada") !== -1) {
                            sMessage = oResourceBundle.getText("smJaRealizada");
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
         * Check if all remessas are completed and show popup for confirmation
         * If all remessas are completed, show popup to confirm finalization
         * Otherwise, navigate back to remessaList
         */
        _checkAllRemessasCompletedAndShowPopup: function () {
            var oModel = this.getOwnerComponent().getModel();
            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();
            var oRouter = this.getOwnerComponent().getRouter();

            if (!oCurrentTransporte || !oCurrentTransporte.Tknum) {
                // Fallback navigation if no transport data
                oRouter.navTo("remessaList");
                return;
            }

            // Show loading indicator while checking remessas status
            sap.ui.core.BusyIndicator.show(0);

            var sPath = "/TransporteSet('" + oCurrentTransporte.Tknum + "')/RemessaSet";

            oModel.read(sPath, {
                success: function (oData) {
                    sap.ui.core.BusyIndicator.hide();
                    
                    var aRemessas = oData.results || [];
                    var bAllCompleted = true;

                    // Check if all remessas are completed
                    aRemessas.forEach(function (oRemessa) {
                        var iQtdLida = parseInt(oRemessa.QtdLida) || 0;
                        var iQtdEsperada = parseInt(oRemessa.QtdEsperada) || 0;
                        
                        // A remessa is considered completed if QtdLida >= QtdEsperada and QtdEsperada > 0
                        if (iQtdEsperada > 0 && iQtdLida < iQtdEsperada) {
                            bAllCompleted = false;
                        }
                    });

                    // Show popup if all remessas are completed, otherwise navigate back to remessaList
                    if (bAllCompleted) {
                        this._showConcluirConferenciaPopup();
                    } else {
                        // Some remessas are not completed, navigate back to remessaList
                        oRouter.navTo("remessaList", {
                            transporte: encodeURIComponent(oCurrentTransporte.Tknum),
                            placa: encodeURIComponent(oCurrentTransporte.Placa)
                        });
                    }
                }.bind(this),
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                    console.error("Error checking remessas status:", oError);
                    // Fallback navigation on error
                    oRouter.navTo("remessaList", {
                        transporte: encodeURIComponent(oCurrentTransporte.Tknum),
                        placa: encodeURIComponent(oCurrentTransporte.Placa)
                    });
                }.bind(this)
            });
        },

        /**
         * Show popup to confirm conference completion
         */
        _showConcluirConferenciaPopup: function () {
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
            var oModel = this.getOwnerComponent().getModel();
            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();

            // Show loading indicator while calculating totals
            sap.ui.core.BusyIndicator.show(0);

            var sPath = "/TransporteSet('" + oCurrentTransporte.Tknum + "')/RemessaSet";

            oModel.read(sPath, {
                success: function (oData) {
                    sap.ui.core.BusyIndicator.hide();
                    
                    var aRemessas = oData.results || [];
                    var iTotalCarregados = 0;
                    var iTotalEsperados = 0;

                    // Calculate total volumes from all remessas
                    aRemessas.forEach(function (oRemessa) {
                        iTotalCarregados += parseInt(oRemessa.QtdLida) || 0;
                        iTotalEsperados += parseInt(oRemessa.QtdEsperada) || 0;
                    });

                    // Show confirmation dialog with total volumes
                    var sConfirmText = oResourceBundle.getText("confirmAllRemessasCompleted", [iTotalCarregados, iTotalEsperados]);

                    MessageBox.confirm(sConfirmText, {
                        title: oResourceBundle.getText("confirmFinalizationTitle"),
                        actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
                        emphasizedAction: MessageBox.Action.OK,
                        onClose: function (sAction) {
                            if (sAction === MessageBox.Action.OK) {
                                // Call ConcluirCarregamento function
                                this._callConcluirCarregamentoFunction();
                            } else {
                                // User cancelled, navigate back to remessaList
                                this.getOwnerComponent().getRouter().navTo("remessaList", {
                                    transporte: encodeURIComponent(oCurrentTransporte.Tknum),
                                    placa: encodeURIComponent(oCurrentTransporte.Placa)
                                });
                            }
                        }.bind(this)
                    });
                }.bind(this),
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                    console.error("Error loading remessas for popup:", oError);
                    
                    // Fallback: show popup with current remessa data only
                    var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
                    var iCarregados = oConferenciaModel.getProperty("/volumesCarregados") || 0;
                    var iEsperados = oConferenciaModel.getProperty("/volumesEsperados") || 0;

                    var sConfirmText = oResourceBundle.getText("confirmAllRemessasCompleted", [iCarregados, iEsperados]);

                    MessageBox.confirm(sConfirmText, {
                        title: oResourceBundle.getText("confirmFinalizationTitle"),
                        actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
                        emphasizedAction: MessageBox.Action.OK,
                        onClose: function (sAction) {
                            if (sAction === MessageBox.Action.OK) {
                                this._callConcluirCarregamentoFunction();
                            } else {
                                this.getOwnerComponent().getRouter().navTo("remessaList", {
                                    transporte: encodeURIComponent(oCurrentTransporte.Tknum),
                                    placa: encodeURIComponent(oCurrentTransporte.Placa)
                                });
                            }
                        }.bind(this)
                    });
                }.bind(this)
            });
        },

        /**
         * Check if all remessas are completed and navigate accordingly
         * If all remessas are completed, navigate to inicio (transporteInput)
         * Otherwise, navigate back to remessaList
         */
        _checkAllRemessasCompletedAndNavigate: function () {
            var oModel = this.getOwnerComponent().getModel();
            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();
            var oRouter = this.getOwnerComponent().getRouter();

            if (!oCurrentTransporte || !oCurrentTransporte.Tknum) {
                // Fallback navigation if no transport data
                oRouter.navTo("transporteInput");
                return;
            }

            // Show loading indicator while checking remessas status
            sap.ui.core.BusyIndicator.show(0);

            var sPath = "/TransporteSet('" + oCurrentTransporte.Tknum + "')/RemessaSet";

            oModel.read(sPath, {
                success: function (oData) {
                    sap.ui.core.BusyIndicator.hide();
                    
                    var aRemessas = oData.results || [];
                    var bAllCompleted = true;

                    // Check if all remessas are completed
                    aRemessas.forEach(function (oRemessa) {
                        var iQtdLida = parseInt(oRemessa.QtdLida) || 0;
                        var iQtdEsperada = parseInt(oRemessa.QtdEsperada) || 0;
                        
                        // A remessa is considered completed if QtdLida >= QtdEsperada and QtdEsperada > 0
                        if (iQtdEsperada > 0 && iQtdLida < iQtdEsperada) {
                            bAllCompleted = false;
                        }
                    });

                    // Navigate based on completion status
                    if (bAllCompleted) {
                        // All remessas are completed, clear all data and navigate to inicio
                        this._clearAllData();
                        oRouter.navTo("transporteInput");
                    } else {
                        // Some remessas are not completed, navigate back to transporteInput
                        oRouter.navTo("transporteInput");
                    }
                }.bind(this),
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                    console.error("Error checking remessas status:", oError);
                    // Fallback navigation on error
                    oRouter.navTo("remessaList", {
                        transporte: encodeURIComponent(oCurrentTransporte.Tknum),
                        placa: encodeURIComponent(oCurrentTransporte.Placa)
                    });
                }.bind(this)
            });
        },

        _clearAllData: function () {
            // Clear currentTransporte model
            var oCurrentTransporteModel = this.getOwnerComponent().getModel("currentTransporte");
            if (oCurrentTransporteModel) {
                oCurrentTransporteModel.setData({});
            }

            // Clear any other global models that might contain transport data
            var oGlobalModel = this.getOwnerComponent().getModel();
            if (oGlobalModel) {
                // Clear any cached transport data
                oGlobalModel.setProperty("/currentTransporte", null);
                oGlobalModel.setProperty("/selectedTransporte", null);
                oGlobalModel.setProperty("/currentRemessa", null);
                oGlobalModel.setProperty("/selectedRemessa", null);
            }

            // Clear local models if they exist
            var aLocalModels = ["remessaModel", "transporteModel", "conferenciaModel"];
            aLocalModels.forEach(function (sModelName) {
                var oLocalModel = this.getOwnerComponent().getModel(sModelName);
                if (oLocalModel) {
                    oLocalModel.setData({});
                }
            }.bind(this));

            // All data cleared - process completed
        }
    });
});