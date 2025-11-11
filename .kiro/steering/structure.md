# Project Structure

## Root Level
- **package.json**: Dependencies and npm scripts
- **ui5.yaml**: Main UI5 tooling configuration
- **ui5-local.yaml**: Local development configuration
- **ui5-mock.yaml**: Mock server configuration
- **README.md**: Project documentation

## Webapp Directory (`webapp/`)
Main application source code following SAP UI5 MVC pattern:

### Core Files
- **Component.js**: Main application component
- **manifest.json**: Application descriptor (App Manifest)
- **index.html**: Application entry point

### MVC Structure
- **controller/**: Controller files (.controller.js)
  - `App.controller.js`: Main app controller
  - `View1.controller.js`: View-specific controllers
- **view/**: XML view files (.view.xml)
  - `App.view.xml`: Root application view
  - `View1.view.xml`: Feature-specific views
- **model/**: Data models and utilities
  - `models.js`: Model creation and configuration

### Resources
- **css/**: Custom stylesheets
  - `style.css`: Application-specific styles
- **i18n/**: Internationalization files
  - `i18n.properties`: Default language texts

### Services & Testing
- **localService/**: Mock service definitions and metadata
- **test/**: Unit and integration tests
  - `unit/`: QUnit unit tests
  - `integration/`: OPA5 integration tests
  - `flpSandbox.html`: Fiori Launchpad sandbox

## Naming Conventions
- **Namespace**: `zui5confsaida`
- **Controllers**: `[ViewName].controller.js`
- **Views**: `[ViewName].view.xml`
- **Models**: Descriptive names in `models.js`
- **i18n Keys**: Camel case with descriptive prefixes

## Configuration Files
- **manifest.json**: Central app configuration
- **ui5.yaml**: Build and development server setup
- **Component.js**: Application initialization and routing