sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, MessageToast, MessageBox, JSONModel, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("zui5confsaida.controller.RemessaList", {

        onInit: function () {
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("remessaList").attachPatternMatched(this._onRouteMatched, this);
            
            // Initialize remessas model
            var oRemessasModel = new JSONModel([]);
            this.getView().setModel(oRemessasModel, "remessas");
            
            // Initialize conferencia model for HU input and total volumes
            var oComponent = this.getOwnerComponent();
            var oConferenciaModel = oComponent.getModel("conferencia");
            if (!oConferenciaModel) {
                oConferenciaModel = new JSONModel({
                    currentHU: "",
                    totalVolumesCarregados: 0,
                    totalVolumesEsperados: 0,
                    huList: []
                });
                oComponent.setModel(oConferenciaModel, "conferencia");
            }
            this.getView().setModel(oConferenciaModel, "conferencia");
            
            // Ensure currentTransporte model is available in the view
            var oCurrentTransporteModel = oComponent.getModel("currentTransporte");
            if (oCurrentTransporteModel) {
                this.getView().setModel(oCurrentTransporteModel, "currentTransporte");
            }
        },

        _onRouteMatched: function (oEvent) {
            var oArguments = oEvent.getParameter("arguments");
            
            // Update global transport model with route parameters
            var oComponent = this.getOwnerComponent();
            var oCurrentTransporteModel = oComponent.getModel("currentTransporte");
            
            if (oArguments.transporte && oArguments.placa) {
                oCurrentTransporteModel.setData({
                    Tknum: decodeURIComponent(oArguments.transporte),
                    Placa: decodeURIComponent(oArguments.placa),
                    Status: "SUCCESS",
                    Mensagem: "Transporte carregado"
                });
            }
            
            // Ensure the view has access to the currentTransporte model
            this.getView().setModel(oCurrentTransporteModel, "currentTransporte");
            
            // Check if there's a pending HU registration from MaterialLastro screen
            // This must be done BEFORE loading remessas to ensure HU is registered first
            var bHasPendingHU = this._checkAndProcessPendingHU();
            
            // Load remessas when route is matched
            // If we processed a pending HU, the remessas will be loaded after HU registration completes
            if (!bHasPendingHU) {
                this._loadRemessas();
            }
        },

        /**
         * Called when returning from ConferenciaHU to refresh status
         */
        onAfterRendering: function () {
            // Check if we're returning from conferencia and need to refresh
            var oRouter = this.getOwnerComponent().getRouter();
            var oCurrentRoute = oRouter.getHashChanger().getHash();
            
            if (oCurrentRoute && oCurrentRoute.indexOf("remessaList") !== -1) {
                // Small delay to ensure view is fully rendered
                setTimeout(function () {
                    this._loadRemessasStatus();
                }.bind(this), 100);
            }
        },

        /**
         * Check if there's a pending HU registration from MaterialLastro screen
         * @returns {boolean} true if there's a pending HU to process, false otherwise
         */
        _checkAndProcessPendingHU: function () {
            var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
            if (!oConferenciaModel) {
                return false;
            }
            
            var oPendingHU = oConferenciaModel.getProperty("/pendingHU");
            if (oPendingHU && oPendingHU.HU && oPendingHU.Vbeln && oPendingHU.Volume) {
                // Processing pending HU from MaterialLastro
                
                // Clear the pending data to avoid re-processing
                oConferenciaModel.setProperty("/pendingHU", null);
                
                // Continue with HU registration including the volume
                this._createConferenciaHU(oPendingHU.HU, oPendingHU.Vbeln, oPendingHU.Volume);
                
                return true;
            }
            
            return false;
        },

        /**
         * Load remessas for the current transport using OData navigation with loading indicators
         * Requirements: 4.5, 4.6
         */
        _loadRemessas: function () {
            var oView = this.getView();
            var oModel = this.getOwnerComponent().getModel(); // Get model from component
            var oComponent = this.getOwnerComponent();
            var oCurrentTransporte = oComponent.getModel("currentTransporte").getData();
            
            if (!oCurrentTransporte || !oCurrentTransporte.Tknum) {
                MessageToast.show("Nenhum transporte selecionado");
                this._navigateToTransporteInput();
                return;
            }

            // Check if model exists and has read method
            if (!oModel || typeof oModel.read !== "function") {
                console.error("OData model not available or not properly configured");
                MessageToast.show("Serviço OData não disponível. Verifique a configuração.");
                return;
            }

            // Show loading indicator
            oView.setBusy(true);
            MessageToast.show("Carregando remessas...", {
                duration: 1000
            });

            var sPath = "/TransporteSet('" + oCurrentTransporte.Tknum + "')/RemessaSet";
            
            oModel.read(sPath, {
                success: function (oData) {
                    oView.setBusy(false);
                    
                    // Update the remessas model with data
                    var oRemessasModel = this.getView().getModel("remessas");
                    oRemessasModel.setData(oData.results);
                    
                    // Update status for each remessa
                    this._updateRemessaStatus();
                    
                    // Calculate and update total volumes
                    this._updateTotalVolumes();
                    
                    // Show success message
                    var iCount = oData.results ? oData.results.length : 0;
                    MessageToast.show("Remessas carregadas: " + iCount, {
                        duration: 2000
                    });
                    
                    // Set focus on HU input after loading
                    setTimeout(function() {
                        var oHUInput = this.byId("huInput");
                        if (oHUInput) {
                            oHUInput.focus();
                        }
                    }.bind(this), 100);
                }.bind(this),
                error: function (oError) {
                    oView.setBusy(false);
                    console.error("Error loading remessas:", oError);
                    this._handleODataError(oError);
                }.bind(this)
            });
        },


        /**
         * Update visual status indicators for each remessa
         */
        _updateRemessaStatus: function () {
            var oModel = this.getView().getModel("remessas");
            var aRemessas = oModel.getData();
            
            if (!aRemessas || !Array.isArray(aRemessas)) {
                return;
            }

            // Update status for each remessa based on volume comparison
            aRemessas.forEach(function (oRemessa) {
                this._calculateRemessaStatus(oRemessa);
            }.bind(this));

            oModel.refresh();
        },
        
        /**
         * Calculate and update total volumes from all remessas
         */
        _updateTotalVolumes: function () {
            var oRemessasModel = this.getView().getModel("remessas");
            var aRemessas = oRemessasModel.getData();
            var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
            
            if (!aRemessas || !Array.isArray(aRemessas)) {
                return;
            }
            
            var iTotalCarregados = 0;
            var iTotalEsperados = 0;
            
            aRemessas.forEach(function (oRemessa) {
                iTotalCarregados += parseInt(oRemessa.QtdLida) || 0;
                iTotalEsperados += parseInt(oRemessa.QtdEsperada) || 0;
            });
            
            oConferenciaModel.setProperty("/totalVolumesCarregados", iTotalCarregados);
            oConferenciaModel.setProperty("/totalVolumesEsperados", iTotalEsperados);
        },

        /**
         * Calculate status for a single remessa based on volume comparison
         * @param {Object} oRemessa - Remessa object to calculate status for
         */
        _calculateRemessaStatus: function (oRemessa) {
            var iQtdLida = parseInt(oRemessa.QtdLida) || 0;
            var iQtdEsperada = parseInt(oRemessa.QtdEsperada) || 0;
            
            if (iQtdEsperada === 0) {
                oRemessa.Status = "empty";
                oRemessa.StatusText = this.getView().getModel("i18n").getResourceBundle().getText("statusEmpty");
            } else if (iQtdLida === 0) {
                oRemessa.Status = "notStarted";
                oRemessa.StatusText = this.getView().getModel("i18n").getResourceBundle().getText("statusNotStarted");
            } else if (iQtdLida >= iQtdEsperada) {
                oRemessa.Status = "complete";
                oRemessa.StatusText = this.getView().getModel("i18n").getResourceBundle().getText("statusComplete");
            } else {
                oRemessa.Status = "inProgress";
                oRemessa.StatusText = this.getView().getModel("i18n").getResourceBundle().getText("statusInProgress");
            }
            
            // Calculate completion percentage
            oRemessa.CompletionPercentage = iQtdEsperada > 0 ? Math.round((iQtdLida / iQtdEsperada) * 100) : 0;
        },

        /**
         * Refresh remessa status when returning from conferencia
         * This method should be called when navigating back from ConferenciaHU
         */
        refreshRemessaStatus: function () {
            this._loadRemessasStatus();
        },

        /**
         * Load current status of remessas from backend
         */
        _loadRemessasStatus: function () {
            var oModel = this.getOwnerComponent().getModel(); // Get model from component
            var oComponent = this.getOwnerComponent();
            var oCurrentTransporte = oComponent.getModel("currentTransporte").getData();
            
            if (!oCurrentTransporte || !oCurrentTransporte.Tknum) {
                return;
            }

            // Check if model exists and has read method
            if (!oModel || typeof oModel.read !== "function") {
                // OData model not available
                return;
            }

            // Read current conferencia status from backend
            var sPath = "/ConferenciaHUSet";
            var aFilters = [
                new Filter("Tknum", FilterOperator.EQ, oCurrentTransporte.Tknum)
            ];

            oModel.read(sPath, {
                filters: aFilters,
                success: function (oData) {
                    this._updateRemessasWithConferenciaData(oData.results);
                }.bind(this),
                error: function (oError) {
                    // If conferencia data is not available, log error
                    // Conferencia data not available
                    this._handleODataError(oError);
                }.bind(this)
            });
        },

        /**
         * Update remessas with conferencia data from backend
         * @param {Array} aConferenciaData - Array of conferencia records
         */
        _updateRemessasWithConferenciaData: function (aConferenciaData) {
            var oModel = this.getView().getModel();
            var aRemessas = oModel.getData();
            
            if (!aRemessas || !Array.isArray(aRemessas)) {
                return;
            }

            // Create a map of conferencia data by remessa
            var mConferenciaByRemessa = {};
            aConferenciaData.forEach(function (oConferencia) {
                if (!mConferenciaByRemessa[oConferencia.Vbeln]) {
                    mConferenciaByRemessa[oConferencia.Vbeln] = 0;
                }
                mConferenciaByRemessa[oConferencia.Vbeln]++;
            });

            // Update remessas with actual conferencia counts
            aRemessas.forEach(function (oRemessa) {
                oRemessa.QtdLida = mConferenciaByRemessa[oRemessa.Vbeln] || 0;
                this._calculateRemessaStatus(oRemessa);
            }.bind(this));

            oModel.refresh();
        },

        /**
         * Handle HU submission from input field or button press with validation feedback
         */
        onHUSubmit: function () {
            var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
            var sHU = oConferenciaModel.getProperty("/currentHU");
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
            oConferenciaModel.setProperty("/currentHU", sDecodedHU);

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

            // Prepare parameters for function import - Vbeln will be determined by backend
            var oParameters = {
                HU: sHU,
                Vbeln: "" // Empty Vbeln means backend will determine which remessa this HU belongs to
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
                    
                    // ValidateHU response received
                    
                    // Check if HU field is returned (indicating valid HU)
                    if (oData.Huident) {
                        // Check if Lastro field is 'X' - requires MaterialLastro screen
                        if (oData.Lastro === 'X') {
                            // Navigate to MaterialLastro screen
                            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();
                            this.getOwnerComponent().getRouter().navTo("materialLastro", {
                                transporte: encodeURIComponent(oCurrentTransporte.Tknum),
                                placa: encodeURIComponent(oCurrentTransporte.Placa),
                                hu: encodeURIComponent(sHU),
                                vbeln: encodeURIComponent(oData.Vbeln)
                            });
                        } else {
                            // HU is valid, proceed with normal registration (Volume = 1)
                            this._registerHU(sHU, oData.Vbeln);
                        }
                    } else {
                        // HU is not valid
                        MessageBox.error(this.getView().getModel("i18n").getResourceBundle().getText("huNotExpected"), {
                            onClose: function () {
                                // Clear input field after error
                                var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
                                oConferenciaModel.setProperty("/currentHU", "");
                                
                                // Focus back to input for next scan
                                setTimeout(function() {
                                    var oHUInput = this.byId("huInput");
                                    if (oHUInput) {
                                        oHUInput.focus();
                                    }
                                }.bind(this), 50);
                            }.bind(this)
                        });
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
         * @param {string} sVbeln - The remessa number this HU belongs to
         * @param {string} sVolume - Optional volume (defaults to '1' if not provided)
         */
        _registerHU: function (sHU, sVbeln, sVolume) {
            // Create OData POST call to ConferenciaHU entity with volume
            this._createConferenciaHU(sHU, sVbeln, sVolume || "1");
        },

        /**
         * Create OData POST call to ConferenciaHU entity with loading indicators
         * @param {string} sHU - The HU code to register
         * @param {string} sVbeln - The remessa number this HU belongs to
         * @param {string} sVolume - Volume value (string, defaults to '1')
         */
        _createConferenciaHU: function (sHU, sVbeln, sVolume) {
            var oModel = this.getOwnerComponent().getModel();
            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();
            var oView = this.getView();

            var oData = {
                Tknum: oCurrentTransporte.Tknum,
                Vbeln: sVbeln,
                Huident: sHU,
                Volume: sVolume || "1"
            };

            // Show loading indicator
            oView.setBusy(true);
            MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("registeringHU"), {
                duration: 1000
            });

            oModel.create("/ConferenciaHUSet", oData, {
                success: function (oCreatedData) {
                    oView.setBusy(false);
                    
                    // ConferenciaHU created successfully
                    
                    // Check if the response contains an error status
                    if (oCreatedData && (oCreatedData.Status === "E" || oCreatedData.Status === "ERROR")) {
                        // Backend returned an error in the data, handle as error
                        var sErrorMessage = oCreatedData.Mensagem || this.getView().getModel("i18n").getResourceBundle().getText("huNotExpected");
                        MessageBox.error(sErrorMessage, {
                            onClose: function () {
                                // Clear input field after error
                                var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
                                oConferenciaModel.setProperty("/currentHU", "");
                                
                                // Focus back to input for next scan
                                setTimeout(function() {
                                    var oHUInput = this.byId("huInput");
                                    if (oHUInput) {
                                        oHUInput.focus();
                                    }
                                }.bind(this), 50);
                            }.bind(this)
                        });
                        return;
                    }
                    
                    // Instead of updating local state, reload remessas from backend
                    // This ensures we always have the latest data
                    this._reloadRemessasAfterHURegistration(sHU, oCreatedData);
                }.bind(this),
                error: function (oError) {
                    oView.setBusy(false);
                    // Handle specific error for "Volume não previsto para carregamento"
                    this._handleConferenciaHUError(oError);
                }.bind(this)
            });
        },

        /**
         * Reload remessas from backend after successful HU registration
         * This ensures data is always in sync with the backend
         * @param {string} sHU - The registered HU code
         * @param {object} oCreatedData - Data returned from successful POST
         */
        _reloadRemessasAfterHURegistration: function (sHU, oCreatedData) {
            var oModel = this.getOwnerComponent().getModel();
            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();
            var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
            
            // Reloading remessas after HU registration
            
            // Add HU to the list
            var aHUList = oConferenciaModel.getProperty("/huList") || [];
            aHUList.push({
                HU: sHU,
                Vbeln: oCreatedData.Vbeln,
                Timestamp: oCreatedData.DataHora || new Date(),
                Status: oCreatedData.Status || "OK"
            });
            oConferenciaModel.setProperty("/huList", aHUList);

            // Clear input field - ensure it's cleared even if returning from MaterialLastro
            oConferenciaModel.setProperty("/currentHU", "");

            // Show success message
            MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("huRegistered", [sHU]));

            // Reload remessas from backend to get updated volumes
            var sPath = "/TransporteSet('" + oCurrentTransporte.Tknum + "')/RemessaSet";
            
            oModel.read(sPath, {
                success: function (oData) {
                    // Update the remessas model with fresh data
                    var oRemessasModel = this.getView().getModel("remessas");
                    oRemessasModel.setData(oData.results);
                    
                    // Update status for each remessa
                    this._updateRemessaStatus();
                    
                    // Calculate and update total volumes
                    this._updateTotalVolumes();
                    
                    // Check if all volumes are loaded
                    this._checkIfAllVolumesLoaded();
                    
                    // Focus back to input for next scan
                    setTimeout(function() {
                        var oHUInput = this.byId("huInput");
                        if (oHUInput) {
                            oHUInput.focus();
                        }
                    }.bind(this), 100);
                }.bind(this),
                error: function (oError) {
                    console.error("Error reloading remessas:", oError);
                    
                    // Even if reload fails, try to update totals locally
                    this._updateTotalVolumes();
                    
                    // Focus back to input for next scan
                    setTimeout(function() {
                        var oHUInput = this.byId("huInput");
                        if (oHUInput) {
                            oHUInput.focus();
                        }
                    }.bind(this), 100);
                }.bind(this)
            });
        },
        
        /**
         * Update local state after successful HU registration (DEPRECATED - use _reloadRemessasAfterHURegistration)
         * @param {string} sHU - The registered HU code
         * @param {string} sVbeln - The remessa number this HU belongs to
         * @param {object} oCreatedData - Data returned from successful POST
         */
        _updateLocalStateAfterHURegistration: function (sHU, sVbeln, oCreatedData) {
            var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
            var oRemessasModel = this.getView().getModel("remessas");
            var aRemessas = oRemessasModel.getData();

            // Find and update the specific remessa
            var bRemessaFound = false;
            aRemessas.forEach(function (oRemessa) {
                if (oRemessa.Vbeln === sVbeln) {
                    oRemessa.QtdLida = (parseInt(oRemessa.QtdLida) || 0) + 1;
                    this._calculateRemessaStatus(oRemessa);
                    bRemessaFound = true;
                }
            }.bind(this));

            if (!bRemessaFound) {
                console.warn("Remessa not found in local list:", sVbeln);
            }

            // Refresh remessas model
            oRemessasModel.refresh();

            // Update total volumes
            this._updateTotalVolumes();

            // Add HU to the list
            var aHUList = oConferenciaModel.getProperty("/huList") || [];
            aHUList.push({
                HU: sHU,
                Vbeln: sVbeln,
                Timestamp: oCreatedData.DataHora || new Date(),
                Status: oCreatedData.Status || "OK"
            });
            oConferenciaModel.setProperty("/huList", aHUList);

            // Clear input field
            oConferenciaModel.setProperty("/currentHU", "");

            // Focus back to input for next scan
            setTimeout(function() {
                this.byId("huInput").focus();
            }.bind(this), 50);

            // Show success message
            MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("huRegistered", [sHU]));

            // Check if all volumes are loaded
            this._checkIfAllVolumesLoaded();
        },

        /**
         * Check if all volumes are loaded
         */
        _checkIfAllVolumesLoaded: function () {
            var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
            var iTotalCarregados = oConferenciaModel.getProperty("/totalVolumesCarregados");
            var iTotalEsperados = oConferenciaModel.getProperty("/totalVolumesEsperados");

            if (iTotalCarregados === iTotalEsperados && iTotalEsperados > 0) {
                MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("allVolumesLoaded"));
            }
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
                    var oConferenciaModel = this.getOwnerComponent().getModel("conferencia");
                    oConferenciaModel.setProperty("/currentHU", "");
                    
                    // Focus back to input for next scan
                    setTimeout(function() {
                        var oHUInput = this.byId("huInput");
                        if (oHUInput) {
                            oHUInput.focus();
                        }
                    }.bind(this), 50);
                }.bind(this)
            });
        },

        /**
         * Navigate back to TransporteInput with confirmation
         * Requirements: 4.5, 4.6
         */
        onVoltarPress: function () {
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
            
            MessageBox.confirm(oResourceBundle.getText("confirmBackToTransporte"), {
                title: oResourceBundle.getText("confirmNavigation"),
                actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.CANCEL,
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.OK) {
                        this._navigateToTransporteInput();
                    }
                }.bind(this)
            });
        },

        /**
         * Navigate to Inicio (TransporteInput)
         */
        onInicioPress: function () {
            this._navigateToTransporteInput();
        },

        /**
         * Handle Ocorrencia button press (placeholder for future implementation)
         */
        onOcorrenciaPress: function () {
            MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("ocorrenciaNotImplemented"));
        },

        /**
         * Handle Concluir button press with validation that all remessas are completed
         * Requirements: Only allow completion if all remessas have QtdLida = QtdEsperada
         */
        onConcluirPress: function () {
            // Check if all remessas are completed before allowing finalization
            this._checkAllRemessasCompletedAndFinalize();
        },

        /**
         * Check if all remessas are completed and proceed with finalization
         * Only allow finalization if all remessas have QtdLida = QtdEsperada
         */
        _checkAllRemessasCompletedAndFinalize: function () {
            var oModel = this.getView().getModel("remessas");
            var aRemessas = oModel.getData();
            
            if (!aRemessas || !Array.isArray(aRemessas) || aRemessas.length === 0) {
                MessageBox.error(this.getView().getModel("i18n").getResourceBundle().getText("noRemessasFound"));
                return;
            }

            var bAllCompleted = true;
            var aIncompleteRemessas = [];

            // Check if all remessas are completed
            aRemessas.forEach(function (oRemessa) {
                var iQtdLida = parseInt(oRemessa.QtdLida) || 0;
                var iQtdEsperada = parseInt(oRemessa.QtdEsperada) || 0;
                
                // A remessa is considered completed if QtdLida >= QtdEsperada and QtdEsperada > 0
                if (iQtdEsperada > 0 && iQtdLida < iQtdEsperada) {
                    bAllCompleted = false;
                    aIncompleteRemessas.push(oRemessa.Vbeln);
                }
            });

            if (!bAllCompleted) {
                // Show error message with incomplete remessas
                var sMessage = this.getView().getModel("i18n").getResourceBundle().getText("notAllRemessasCompleted");
                var sDetails = this.getView().getModel("i18n").getResourceBundle().getText("incompleteRemessas", [aIncompleteRemessas.join(", ")]);
                
                MessageBox.error(sMessage, {
                    title: this.getView().getModel("i18n").getResourceBundle().getText("errorTitle"),
                    details: sDetails
                });
                return;
            }

            // All remessas are completed, proceed with finalization
            this._finalizarCarregamentoCompleto();
        },

        /**
         * Finalize complete loading process for all remessas
         */
        _finalizarCarregamentoCompleto: function () {
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
            var oModel = this.getView().getModel("remessas");
            var aRemessas = oModel.getData();
            
            // Calculate total volumes
            var iTotalCarregados = 0;
            var iTotalEsperados = 0;
            
            aRemessas.forEach(function (oRemessa) {
                iTotalCarregados += parseInt(oRemessa.QtdLida) || 0;
                iTotalEsperados += parseInt(oRemessa.QtdEsperada) || 0;
            });

            // Show detailed confirmation dialog before proceeding
            var sConfirmText = oResourceBundle.getText("confirmCompleteFinalization", [iTotalCarregados, iTotalEsperados]);

            MessageBox.confirm(sConfirmText, {
                title: oResourceBundle.getText("confirmFinalizationTitle"),
                actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.OK,
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.OK) {
                        // Call ConcluirCarregamento function for all remessas
                        this._callConcluirCarregamentoCompleto();
                    }
                }.bind(this)
            });
        },

        /**
         * Call ConcluirCarregamento function for all remessas
         */
        _callConcluirCarregamentoCompleto: function () {
            var oModel = this.getOwnerComponent().getModel();
            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();

            // Prepare parameters for function import
            var oParameters = {
                Tknum: oCurrentTransporte.Tknum,
                Vbeln: "", // Empty Vbeln means all remessas for this transport
                Placa: oCurrentTransporte.Placa
            };

            // Show loading indicator with custom message
            sap.ui.core.BusyIndicator.show(0);
            MessageToast.show(oResourceBundle.getText("finalizingCompleteCarregamento"), {
                duration: 2000
            });

            // Call POST function to trigger shipment movements for all remessas
            oModel.callFunction("/ConcluirCarregamento", {
                urlParameters: oParameters,
                method: "POST",
                success: function (oData) {
                    sap.ui.core.BusyIndicator.hide();
                    this._handleCompleteFinalizationSuccess(oData);
                }.bind(this),
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                    this._handleFinalizationError(oError);
                }.bind(this)
            });
        },

        /**
         * Handle successful complete finalization
         * @param {object} oData - Response data from function import
         */
        _handleCompleteFinalizationSuccess: function (oData) {
            var sMessage = this.getView().getModel("i18n").getResourceBundle().getText("completeCarregamentoConcluido");

            // Extract message from backend response if available
            if (oData && oData.ConcluirCarregamento && oData.ConcluirCarregamento.Mensagem) {
                sMessage = oData.ConcluirCarregamento.Mensagem;
            }

            // Show success feedback and navigate to inicio
            MessageBox.success(sMessage, {
                onClose: function () {
                    // Clear all data before navigating to transporteInput
                    this._clearAllData();
                    this._navigateToTransporteInput();
                }.bind(this)
            });
        },

        /**
         * Finalize loading process for selected remessa with confirmation dialog
         * Requirements: Same as ConferenciaHU _finalizarCarregamento
         * @param {Object} oRemessaData - The selected remessa data
         */
        _finalizarCarregamentoRemessa: function (oRemessaData) {
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
            var iCarregados = parseInt(oRemessaData.QtdLida) || 0;
            var iEsperados = parseInt(oRemessaData.QtdEsperada) || 0;

            // Show detailed confirmation dialog before proceeding
            var sConfirmText = oResourceBundle.getText("confirmFinalizationDetailed", [iCarregados, iEsperados]);

            MessageBox.confirm(sConfirmText, {
                title: oResourceBundle.getText("confirmFinalizationTitle"),
                actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.OK,
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.OK) {
                        // Requirement: Call ConcluirCarregamento function import
                        this._callConcluirCarregamentoFunction(oRemessaData);
                    }
                }.bind(this)
            });
        },

        /**
         * Call ConcluirCarregamento function import with enhanced loading indicators
         * Requirements: Same as ConferenciaHU _callConcluirCarregamentoFunction
         * @param {Object} oRemessaData - The selected remessa data
         */
        _callConcluirCarregamentoFunction: function (oRemessaData) {
            var oModel = this.getOwnerComponent().getModel();
            var oCurrentTransporte = this.getOwnerComponent().getModel("currentTransporte").getData();
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();

            // Prepare parameters for function import
            var oParameters = {
                Tknum: oCurrentTransporte.Tknum,
                Vbeln: oRemessaData.Vbeln,
                Placa: oCurrentTransporte.Placa
            };

            // Show loading indicator with custom message
            sap.ui.core.BusyIndicator.show(0);
            MessageToast.show(oResourceBundle.getText("finalizingCarregamento"), {
                duration: 2000
            });

            // Requirement: Call POST function to trigger shipment movements
            oModel.callFunction("/ConcluirCarregamento", {
                urlParameters: oParameters,
                method: "POST",
                success: function (oData) {
                    sap.ui.core.BusyIndicator.hide();
                    // Requirement: Handle successful completion with feedback and navigation
                    this._handleFinalizationSuccess(oData, oRemessaData);
                }.bind(this),
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                    // Requirement: Handle backend function failures
                    this._handleFinalizationError(oError);
                }.bind(this)
            });
        },

        /**
         * Handle successful finalization
         * Requirements: Same as ConferenciaHU _handleFinalizationSuccess
         * @param {object} oData - Response data from function import
         * @param {Object} oRemessaData - The selected remessa data
         */
        _handleFinalizationSuccess: function (oData, oRemessaData) {
            var sMessage = this.getView().getModel("i18n").getResourceBundle().getText("carregamentoConcluido");

            // Extract message from backend response if available
            if (oData && oData.ConcluirCarregamento && oData.ConcluirCarregamento.Mensagem) {
                sMessage = oData.ConcluirCarregamento.Mensagem;
            }

            // Update remessa status to completed in the list
            this._updateRemessaStatusAfterCompletion(oRemessaData);

            // Requirement: Show success feedback
            MessageBox.success(sMessage, {
                onClose: function () {
                    // Refresh the remessa list to show updated status
                    this._loadRemessas();
                    
                    // Check if all remessas are completed and navigate accordingly
                    setTimeout(function() {
                        this._navigateBasedOnCompletionStatus();
                    }.bind(this), 500); // Small delay to ensure list is refreshed
                }.bind(this)
            });
        },

        /**
         * Handle finalization errors
         * Requirement: Same as ConferenciaHU _handleFinalizationError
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

            // Requirement: Display error message with details of the failure
            MessageBox.error(sMessage, {
                title: this.getView().getModel("i18n").getResourceBundle().getText("errorTitle"),
                details: oError.statusText || this.getView().getModel("i18n").getResourceBundle().getText("falhaExecucaoFuncao")
            });
        },

        /**
         * Update remessa status after successful completion
         * @param {Object} oRemessaData - The completed remessa data
         */
        _updateRemessaStatusAfterCompletion: function (oRemessaData) {
            var oModel = this.getView().getModel("remessas");
            var aRemessas = oModel.getData();
            
            if (!aRemessas || !Array.isArray(aRemessas)) {
                return;
            }

            // Find and update the completed remessa
            aRemessas.forEach(function (oRemessa) {
                if (oRemessa.Vbeln === oRemessaData.Vbeln) {
                    oRemessa.Status = "completed";
                    oRemessa.StatusText = this.getView().getModel("i18n").getResourceBundle().getText("statusComplete");
                }
            }.bind(this));

            oModel.refresh();
        },

        /**
         * Navigate to TransporteInput view
         */
        _navigateToTransporteInput: function () {
            this.getOwnerComponent().getRouter().navTo("transporteInput");
        },

        /**
         * Handle OData errors with comprehensive error feedback
         * Requirements: 6.5
         * @param {object} oError - Error object
         * @private
         */
        _handleODataError: function (oError) {
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
            var sMessage = oResourceBundle.getText("errorCommunication");
            var sDetails = "";
            var sTitle = oResourceBundle.getText("errorTitle");
            var bIsBusinessError = false;
            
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
                        bIsBusinessError = true;
                        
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
                    details: sDetails,
                    onClose: function() {
                        // Navigate back to TransporteInput on error
                        this._navigateToTransporteInput();
                    }.bind(this)
                });
            } else {
                MessageBox.error(sMessage, {
                    title: sTitle,
                    onClose: function() {
                        // Navigate back to TransporteInput on error
                        this._navigateToTransporteInput();
                    }.bind(this)
                });
            }
            
            // Log error for debugging
            console.error("OData Error:", oError);
        },

        /**
         * Formatter for status icons
         */
        formatStatusIcon: function (sStatus) {
            switch (sStatus) {
                case "complete":
                    return "sap-icon://accept";
                case "inProgress":
                    return "sap-icon://in-progress";
                case "notStarted":
                    return "sap-icon://pending";
                case "empty":
                    return "sap-icon://warning";
                default:
                    return "sap-icon://pending";
            }
        },

        /**
         * Formatter for status color
         * Red: Not started (QtdLida = 0)
         * Yellow: In progress (0 < QtdLida < QtdEsperada)
         * Green: Complete (QtdLida >= QtdEsperada)
         */
        formatStatusColor: function (sStatus) {
            switch (sStatus) {
                case "complete":
                    return "#2D7D2D"; // Green
                case "inProgress":
                    return "#E9730C"; // Yellow/Orange
                case "notStarted":
                    return "#CC1919"; // Red
                case "empty":
                    return "#CC1919"; // Red
                default:
                    return "#5E696E"; // Gray
            }
        },

        /**
         * Formatter for status icon color (semantic colors for sap.m.ObjectStatus)
         */
        formatStatusIconColor: function (sStatus) {
            switch (sStatus) {
                case "complete":
                    return "Positive";
                case "inProgress":
                    return "Critical";
                case "notStarted":
                    return "Neutral";
                case "empty":
                    return "Negative";
                default:
                    return "Neutral";
            }
        },

        /**
         * Check if all remessas are completed
         * @returns {boolean} true if all remessas are completed, false otherwise
         */
        _areAllRemessasCompleted: function () {
            var oModel = this.getView().getModel("remessas");
            var aRemessas = oModel.getData();
            
            if (!aRemessas || !Array.isArray(aRemessas) || aRemessas.length === 0) {
                return false;
            }

            // Check if all remessas are completed
            for (var i = 0; i < aRemessas.length; i++) {
                var oRemessa = aRemessas[i];
                var iQtdLida = parseInt(oRemessa.QtdLida) || 0;
                var iQtdEsperada = parseInt(oRemessa.QtdEsperada) || 0;
                
                // A remessa is considered completed if QtdLida >= QtdEsperada and QtdEsperada > 0
                if (iQtdEsperada > 0 && iQtdLida < iQtdEsperada) {
                    return false;
                }
            }

            return true;
        },

        /**
         * Navigate based on remessas completion status
         * If all remessas are completed, navigate to inicio (transporteInput)
         * Otherwise, stay on remessaList
         */
        _navigateBasedOnCompletionStatus: function () {
            if (this._areAllRemessasCompleted()) {
                // All remessas are completed, navigate to inicio
                this._navigateToTransporteInput();
            }
            // If not all completed, stay on remessaList (no navigation needed)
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