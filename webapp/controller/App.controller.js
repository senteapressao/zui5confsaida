sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/routing/History",
    "sap/m/MessageBox",
    "sap/ui/model/json/JSONModel"
], function (BaseController, History, MessageBox, JSONModel) {
    "use strict";

    return BaseController.extend("zui5confsaida.controller.App", {

        onInit: function () {
            // Initialize router
            this.oRouter = this.getOwnerComponent().getRouter();
            
            // Initialize application state models
            this._initializeModels();
            
            // Setup router error handling
            this._setupRouterErrorHandling();
        },

        /**
         * Initialize local JSON models for application state
         * @private
         */
        _initializeModels: function () {
            // Current transport model
            var oCurrentTransporteModel = new JSONModel({
                Tknum: "",
                Placa: "",
                Status: "",
                Mensagem: ""
            });
            this.getView().setModel(oCurrentTransporteModel, "currentTransporte");

            // Current remessa model
            var oCurrentRemessaModel = new JSONModel({
                Tknum: "",
                Vbeln: "",
                Status: "",
                QtdLida: 0,
                QtdEsperada: 0
            });
            this.getView().setModel(oCurrentRemessaModel, "currentRemessa");

            // Conferencia model for volume tracking
            var oConferenciaModel = new JSONModel({
                volumesCarregados: 0,
                volumesEsperados: 0,
                huList: []
            });
            this.getView().setModel(oConferenciaModel, "conferencia");
        },

        /**
         * Setup error handling for router navigation failures
         * @private
         */
        _setupRouterErrorHandling: function () {
            this.oRouter.attachRouteMatched(this._onRouteMatched, this);
            this.oRouter.attachBypassed(this._onBypassed, this);
        },

        /**
         * Handle successful route matching
         * @param {sap.ui.base.Event} oEvent - Route matched event
         * @private
         */
        _onRouteMatched: function (oEvent) {
            var sRouteName = oEvent.getParameter("name");
            // Navigation successful
        },

        /**
         * Handle navigation failures (bypassed routes)
         * @param {sap.ui.base.Event} oEvent - Bypassed event
         * @private
         */
        _onBypassed: function (oEvent) {
            var sHash = oEvent.getParameter("hash");
            var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
            MessageBox.error(
                oResourceBundle.getText("navigationError", [sHash]),
                {
                    title: "Erro de Navegação",
                    onClose: function () {
                        // Navigate back to start screen on navigation error
                        this.navTo("transporteInput");
                    }.bind(this)
                }
            );
        },

        /**
         * Navigate to a specific route
         * @param {string} sRouteName - Name of the route to navigate to
         * @param {object} mParameters - Route parameters
         * @public
         */
        navTo: function (sRouteName, mParameters) {
            try {
                this.oRouter.navTo(sRouteName, mParameters);
            } catch (oError) {
                var oResourceBundle = this.getView().getModel("i18n").getResourceBundle();
                MessageBox.error(
                    oResourceBundle.getText("navigationErrorGeneral"),
                    {
                        title: "Erro de Navegação",
                        details: oError.message
                    }
                );
            }
        },

        /**
         * Navigate back to previous page
         * @public
         */
        navBack: function () {
            var oHistory = History.getInstance();
            var sPreviousHash = oHistory.getPreviousHash();

            if (sPreviousHash !== undefined) {
                window.history.go(-1);
            } else {
                // No history available, navigate to start screen
                this.navTo("transporteInput");
            }
        },

        /**
         * Navigate to start screen (TransporteInput)
         * @public
         */
        navToStart: function () {
            // Clear application state when returning to start
            this._clearApplicationState();
            this.navTo("transporteInput");
        },

        /**
         * Clear all application state models
         * @private
         */
        _clearApplicationState: function () {
            // Reset current transport
            this.getView().getModel("currentTransporte").setData({
                Tknum: "",
                Placa: "",
                Status: "",
                Mensagem: ""
            });

            // Reset current remessa
            this.getView().getModel("currentRemessa").setData({
                Tknum: "",
                Vbeln: "",
                Status: "",
                QtdLida: 0,
                QtdEsperada: 0
            });

            // Reset conferencia
            this.getView().getModel("conferencia").setData({
                volumesCarregados: 0,
                volumesEsperados: 0,
                huList: []
            });
        },

        /**
         * Get the router instance
         * @returns {sap.ui.core.routing.Router} Router instance
         * @public
         */
        getRouter: function () {
            return this.oRouter;
        }
    });
});
  