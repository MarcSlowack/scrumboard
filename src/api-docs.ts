import 'swagger-ui-dist/swagger-ui.css'
import SwaggerUI from 'swagger-ui-dist/swagger-ui-es-bundle.js'

// De pagina /api/docs. De beschrijving zelf staat in src/lib/openapi.ts.
SwaggerUI({
  url: '/api/openapi.json',
  dom_id: '#api-docs',
  // Geen controle van de beschrijving door een website van Swagger.
  validatorUrl: null,
})
