sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/json/JSONModel"
], function (Controller, MessageToast, MessageBox, JSONModel) {
    "use strict";

    return Controller.extend("zui5confsaida.controller.MaterialLastro", {

        onInit: function () {
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("materialLastro").attachPatternMatched(this._onRouteMatched, this);
            
            // Initialize materialLastro model
            var oMaterialLastroModel = new JSONModel({
                Material: "",
                MaterialDescription: "",
                Lastro: "",
                Camadas: "",
                HU: "",
                Vbeln: ""
            });
            this.getView().setModel(oMaterialLastroModel, "materialLastro");
        },

        _onRouteMatched: function (oEvent) {
            var oArguments = oEvent.getParameter("arguments");
            var oModel = this.getView().getModel("materialLastro");
            
            // Store route parameters
            if (oArguments.hu) {
                oModel.setProperty("/HU", decodeURIComponent(oArguments.hu));
            }
            if (oArguments.transporte) {
                oModel.setProperty("/Transporte", decodeURIComponent(oArguments.transporte));
            }
            if (oArguments.placa) {
                oModel.setProperty("/Placa", decodeURIComponent(oArguments.placa));
            }
            if (oArguments.vbeln) {
                oModel.setProperty("/Vbeln", decodeURIComponent(oArguments.vbeln));
            }
            
            // Clear form data
            oModel.setProperty("/Material", "");
            oModel.setProperty("/MaterialDescription", "");
            oModel.setProperty("/Lastro", "");
            oModel.setProperty("/Camadas", "");
            
            // Clear input value states
            this._clearInputErrors();
            
            // Focus on Material input
            setTimeout(function() {
                var oMaterialInput = this.byId("materialInput");
                if (oMaterialInput) {
                    oMaterialInput.focus();
                }
            }.bind(this), 100);
        },

        /**
         * Clear all input error states
         */
        _clearInputErrors: function () {
            var aInputIds = ["materialInput", "lastroInput", "camadasInput"];
            aInputIds.forEach(function (sId) {
                var oInput = this.byId(sId);
                if (oInput) {
                    oInput.setValueState("None");
                    oInput.setValueStateText("");
                }
            }.bind(this));
        },

        /**
         * Handle Material field change - validate when user leaves the field
         */
        onMaterialChange: function (oEvent) {
            var oInput = oEvent.getSource();
            var sMaterial = oInput.getValue();
            
            if (!sMaterial || sMaterial.trim() === "") {
                oInput.setValueState("None");
                oInput.setValueStateText("");
                // Clear material description
                this.getView().getModel("materialLastro").setProperty("/MaterialDescription", "");
                return;
            }
            
            // Validate material
            this._validateMaterial(sMaterial.trim());
        },

        /**
         * Validate Material using ValidarMatnr function import
         * @param {string} sMaterial - Material code to validate
         */
        _validateMaterial: function (sMaterial) {
            var oModel = this.getOwnerComponent().getModel();
            var oMaterialLastroModel = this.getView().getModel("materialLastro");
            var sHU = oMaterialLastroModel.getProperty("/HU");
            var oView = this.getView();
            var oMaterialInput = this.byId("materialInput");

            // Prepare parameters for function import
            var oParameters = {
                Hu: sHU,
                Matnr: sMaterial
            };

            // Show loading indicator
            oView.setBusy(true);
            MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("validatingMaterial"), {
                duration: 1000
            });

            // Call ValidarMatnr function import
            oModel.callFunction("/ValidarMatnr", {
                urlParameters: oParameters,
                method: "POST",
                success: function (oData) {
                    oView.setBusy(false);
                    
                    // ValidarMatnr response received
                    
                    // Check if MaterialDescription is returned
                    if (oData.MaterialDescription && oData.MaterialDescription.trim() !== "") {
                        // Material is valid
                        oMaterialLastroModel.setProperty("/MaterialDescription", oData.MaterialDescription);
                        oMaterialInput.setValueState("Success");
                        oMaterialInput.setValueStateText(this.getView().getModel("i18n").getResourceBundle().getText("materialValid"));
                        
                        MessageToast.show(this.getView().getModel("i18n").getResourceBundle().getText("materialValidated"));
                    } else {
                        // Material is not valid - show error but allow retry
                        oMaterialLastroModel.setProperty("/MaterialDescription", "");
                        oMaterialInput.setValueState("Error");
                        oMaterialInput.setValueStateText(this.getView().getModel("i18n").getResourceBundle().getText("materialDivergente"));
                        
                        MessageBox.error(this.getView().getModel("i18n").getResourceBundle().getText("materialDivergente"), {
                            onClose: function () {
                                // Allow user to try again
                                oMaterialInput.focus();
                            }
                        });
                    }
                }.bind(this),
                error: function (oError) {
                    oView.setBusy(false);
                    console.error("ValidarMatnr error:", oError);
                    
                    // Clear material description on error
                    oMaterialLastroModel.setProperty("/MaterialDescription", "");
                    oMaterialInput.setValueState("Error");
                    
                    this._handleODataError(oError);
                }.bind(this)
            });
        },

        /**
         * Navigate back to RemessaList
         */
        onVoltarPress: function () {
            var oMaterialLastroModel = this.getView().getModel("materialLastro");
            var sTransporte = oMaterialLastroModel.getProperty("/Transporte");
            var sPlaca = oMaterialLastroModel.getProperty("/Placa");
            
            // Navigate back to remessaList
            this.getOwnerComponent().getRouter().navTo("remessaList", {
                transporte: encodeURIComponent(sTransporte),
                placa: encodeURIComponent(sPlaca)
            });
        },

        /**
         * Validate form and continue with HU registration
         */
        onConcluirPress: function () {
            var oMaterialLastroModel = this.getView().getModel("materialLastro");
            var sMaterial = oMaterialLastroModel.getProperty("/Material");
            var sMaterialDescription = oMaterialLastroModel.getProperty("/MaterialDescription");
            var sLastro = oMaterialLastroModel.getProperty("/Lastro");
            var sCamadas = oMaterialLastroModel.getProperty("/Camadas");
            
            // Validate all required fields
            var bValid = true;
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
            
            // Validate Material
            var oMaterialInput = this.byId("materialInput");
            if (!sMaterial || sMaterial.trim() === "") {
                oMaterialInput.setValueState("Error");
                oMaterialInput.setValueStateText(oResourceBundle.getText("materialRequired"));
                bValid = false;
            } else if (!sMaterialDescription || sMaterialDescription.trim() === "") {
                oMaterialInput.setValueState("Error");
                oMaterialInput.setValueStateText(oResourceBundle.getText("materialNotValidated"));
                bValid = false;
            }
            
            // Validate Lastro
            var oLastroInput = this.byId("lastroInput");
            if (!sLastro || sLastro.trim() === "" || parseInt(sLastro) <= 0) {
                oLastroInput.setValueState("Error");
                oLastroInput.setValueStateText(oResourceBundle.getText("lastroRequired"));
                bValid = false;
            } else {
                oLastroInput.setValueState("None");
            }
            
            // Validate Camadas
            var oCamadasInput = this.byId("camadasInput");
            if (!sCamadas || sCamadas.trim() === "" || parseInt(sCamadas) <= 0) {
                oCamadasInput.setValueState("Error");
                oCamadasInput.setValueStateText(oResourceBundle.getText("camadasRequired"));
                bValid = false;
            } else {
                oCamadasInput.setValueState("None");
            }
            
            if (!bValid) {
                MessageBox.error(oResourceBundle.getText("requiredFieldsError"));
                return;
            }
            
            // Calculate Volume (Lastro * Camadas) for confirmation popup
            var iLastro = parseInt(sLastro);
            var iCamadas = parseInt(sCamadas);
            var iVolume = iLastro * iCamadas;
            
            // Show confirmation popup
            var sMessage = "Lastro " + sLastro + " X Camada " + sCamadas + " = " + iVolume + ". Deseja continuar?";
            
            MessageBox.confirm(sMessage, {
                title: "Confirmação",
                onClose: function (oAction) {
                    if (oAction === MessageBox.Action.OK) {
                        // User clicked "Yes" - proceed with normal flow
                        this._proceedWithConcluir(iVolume);
                    }
                    // If user clicked "No" or "Cancel", do nothing (stay on current screen)
                }.bind(this)
            });
        },

        /**
         * Proceed with the concluir process after user confirmation
         * @param {number} iVolume - Calculated volume (Lastro * Camadas)
         */
        _proceedWithConcluir: function (iVolume) {
            var oMaterialLastroModel = this.getView().getModel("materialLastro");
            var sMaterial = oMaterialLastroModel.getProperty("/Material");
            var sMaterialDescription = oMaterialLastroModel.getProperty("/MaterialDescription");
            var sLastro = oMaterialLastroModel.getProperty("/Lastro");
            var sCamadas = oMaterialLastroModel.getProperty("/Camadas");
            var sVolume = String(iVolume);
            
            // Store volume in model for RemessaList to retrieve
            var oComponent = this.getOwnerComponent();
            var oConferenciaModel = oComponent.getModel("conferencia");
            if (!oConferenciaModel) {
                oConferenciaModel = new JSONModel({});
                oComponent.setModel(oConferenciaModel, "conferencia");
            }
            
            // Store the data for RemessaList to use
            oConferenciaModel.setProperty("/pendingHU", {
                HU: oMaterialLastroModel.getProperty("/HU"),
                Vbeln: oMaterialLastroModel.getProperty("/Vbeln"),
                Volume: sVolume,
                Material: sMaterial,
                MaterialDescription: sMaterialDescription,
                Lastro: sLastro,
                Camadas: sCamadas
            });
            
            // Navigate back to RemessaList which will continue the registration
            var sTransporte = oMaterialLastroModel.getProperty("/Transporte");
            var sPlaca = oMaterialLastroModel.getProperty("/Placa");
            
            this.getOwnerComponent().getRouter().navTo("remessaList", {
                transporte: encodeURIComponent(sTransporte),
                placa: encodeURIComponent(sPlaca)
            });
        },

        /**
         * Handle OData errors
         * @param {object} oError - Error object
         */
        _handleODataError: function (oError) {
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
            var sMessage = oResourceBundle.getText("errorCommunication");
            var sDetails = "";
            
            if (oError.responseText) {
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
                    title: oResourceBundle.getText("errorTitle"),
                    details: sDetails
                });
            } else {
                MessageBox.error(sMessage, {
                    title: oResourceBundle.getText("errorTitle")
                });
            }
            
            console.error("OData Error:", oError);
        }
    });
});

