/** Alleen de opties die src/api-docs.ts gebruikt. Het pakket heeft zelf geen types. */
declare module 'swagger-ui-dist/swagger-ui-es-bundle.js' {
  export default function SwaggerUI(opties: {
    url: string
    dom_id: string
    validatorUrl: string | null
  }): unknown
}
