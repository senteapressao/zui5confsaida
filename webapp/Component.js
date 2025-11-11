/**
 * eslint-disable @sap/ui5-jsdocs/no-jsdoc
 */

sap.ui.define([
        "sap/ui/core/UIComponent",
        "sap/ui/Device",
        "sap/ui/model/json/JSONModel",
        "zui5confsaida/model/models"
    ],
    function (UIComponent, Device, JSONModel, models) {
        "use strict";

        return UIComponent.extend("zui5confsaida.Component", {
            metadata: {
                manifest: "json"
            },

            /**
             * The component is initialized by UI5 automatically during the startup of the app and calls the init method once.
             * @public
             * @override
             */
            init: function () {
                // call the base component's init function
                UIComponent.prototype.init.apply(this, arguments);

                // set the device model
                this.setModel(models.createDeviceModel(), "device");

                // set the application state model
                var oAppStateModel = models.createAppStateModel();
                this.setModel(oAppStateModel, "appState");

                // Create individual models for current transporte and remessa
                var oCurrentTransporteModel = new JSONModel({
                    Tknum: "",
                    Placa: "",
                    Status: "",
                    Mensagem: ""
                });
                this.setModel(oCurrentTransporteModel, "currentTransporte");

                var oCurrentRemessaModel = new JSONModel({
                    Tknum: "",
                    Vbeln: "",
                    Status: "",
                    QtdLida: 0,
                    QtdEsperada: 0
                });
                this.setModel(oCurrentRemessaModel, "currentRemessa");

                // Create conferencia model for HU management
                var oConferenciaModel = new JSONModel({
                    volumesCarregados: 0,
                    volumesEsperados: 0,
                    huList: []
                });
                this.setModel(oConferenciaModel, "conferencia");

                // set the OData model (will override the default model from manifest)
                this.setModel(models.createODataModel());

                // enable routing
                this.getRouter().initialize();
            }
        });
    }
);