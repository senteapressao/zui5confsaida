# Technology Stack

## Framework & Libraries
- **UI5 Framework**: SAP UI5 version 1.108.44
- **Theme**: sap_horizon
- **Core Libraries**: sap.m, sap.ui.core
- **Routing**: sap.m.routing.Router with XML views
- **Data Binding**: OData v2.0 service integration

## Build System & Tooling
- **Build Tool**: UI5 CLI (@ui5/cli ^3.0.0)
- **Development Tools**: SAP Fiori tools suite
- **Middleware**: 
  - fiori-tools-proxy (backend connectivity)
  - fiori-tools-appreload (live reload)
  - fiori-tools-preview (preview functionality)

## Development Environment
- **Package Manager**: npm
- **Node.js**: LTS version required
- **Backend**: SAP ABAP On-Premise system
- **Mock Server**: @sap-ux/ui5-middleware-fe-mockserver

## Common Commands

### Development
```bash
npm start                    # Start with FLP sandbox
npm run start-local         # Start with local config
npm run start-noflp         # Start without FLP
npm run start-mock          # Start with mock data
```

### Testing
```bash
npm run unit-test           # Run unit tests
npm run int-test           # Run integration tests
```

### Build & Deploy
```bash
npm run build              # Build for production
npm run deploy             # Verify deployment
npm run deploy-config      # Add deployment configuration
```

### Variants Management
```bash
npm run start-variants-management  # Start with RTA mode
```