import { MAX_OMSCHRIJVING, MAX_TITEL, STANDAARD_STATUS, STATUSSEN } from './taken.ts'

// OpenAPI-beschrijving van de API, te zien op /api/docs. Statussen en limieten komen uit taken.ts.
// worker/openapi.test.ts controleert dat deze routes ook echt bestaan.

const verwijs = (naam: string) => ({ $ref: `#/components/schemas/${naam}` })
const json = (schema: object) => ({ 'application/json': { schema } })
const invoer = (naam: string) => ({ required: true, content: json(verwijs(naam)) })
const antwoord = (description: string, schema: object) => ({ description, content: json(schema) })
const fout = (description: string) => antwoord(description, verwijs('Fout'))

const loginFout = { 401: fout('Not signed in.') }
const databaseFout = { 503: fout('The login check or the database is not available.') }
const invoerFout = { 400: fout('Invalid JSON, an invalid value or nothing to change.') }
const nietGevonden = { 404: fout('Task not found.') }

const taak = verwijs('Taak')
const titel = { type: 'string', minLength: 1, maxLength: MAX_TITEL, example: 'Buy bread' }
const omschrijving = { type: 'string', maxLength: MAX_OMSCHRIJVING, example: 'Whole grain' }
const positie = {
  type: 'integer',
  minimum: 0,
  description: 'Order within a status, lowest first.',
  example: 0,
}
const tijd = { type: 'string', format: 'date-time' }

export const openapi = {
  openapi: '3.1.0',
  info: {
    title: 'Scrumboard API',
    version: '1.0.0',
    description:
      '**Try it out** sends real requests to this environment. On the live app it changes your real ' +
      'tasks, and deleting is permanent.\n\nYour login is used automatically. Errors look like ' +
      '`{ "fout": "..." }`.',
  },
  servers: [{ url: '/' }],
  tags: [{ name: 'Tasks' }, { name: 'Health' }],
  paths: {
    '/api/taken': {
      get: {
        tags: ['Tasks'],
        summary: 'List tasks',
        operationId: 'listTasks',
        parameters: [
          {
            name: 'status',
            in: 'query',
            description: 'Only tasks with this status. Leave it out for all tasks.',
            schema: verwijs('Status'),
          },
        ],
        responses: {
          200: antwoord('The tasks.', { type: 'array', items: taak }),
          400: fout('Invalid status.'),
          ...loginFout,
          ...databaseFout,
        },
      },
      post: {
        tags: ['Tasks'],
        summary: 'Add a task',
        description: 'The task goes to the bottom of its status.',
        operationId: 'addTask',
        requestBody: invoer('NieuweTaak'),
        responses: {
          201: antwoord('The new task.', taak),
          ...invoerFout,
          ...loginFout,
          ...databaseFout,
        },
      },
    },
    '/api/taken/{id}': {
      parameters: [{ $ref: '#/components/parameters/id' }],
      patch: {
        tags: ['Tasks'],
        summary: 'Change a task',
        description:
          'Send at least one field. A `status` field is rejected: status has its own route. Changing ' +
          '`positie` does not shift other tasks.',
        operationId: 'updateTask',
        requestBody: invoer('TaakWijziging'),
        responses: {
          200: antwoord('The changed task.', taak),
          ...invoerFout,
          ...loginFout,
          ...nietGevonden,
          ...databaseFout,
        },
      },
      delete: {
        tags: ['Tasks'],
        summary: 'Delete a task permanently',
        operationId: 'deleteTask',
        responses: {
          204: { description: 'The task is deleted.' },
          ...loginFout,
          ...nietGevonden,
          ...databaseFout,
        },
      },
    },
    '/api/taken/{id}/status': {
      parameters: [{ $ref: '#/components/parameters/id' }],
      patch: {
        tags: ['Tasks'],
        summary: 'Move a task to another status',
        description: 'Without `positie` the task goes to the bottom of the new status.',
        operationId: 'updateTaskStatus',
        requestBody: invoer('StatusWijziging'),
        responses: {
          200: antwoord('The changed task.', taak),
          ...invoerFout,
          ...loginFout,
          ...nietGevonden,
          ...databaseFout,
        },
      },
    },
    '/api/gezondheid': {
      get: {
        tags: ['Health'],
        summary: 'Check the database connection',
        operationId: 'getHealth',
        responses: {
          200: antwoord('The database is reachable.', {
            type: 'object',
            required: ['ok', 'database'],
            properties: { ok: { const: true }, database: { const: 'verbonden' } },
          }),
          ...loginFout,
          ...databaseFout,
        },
      },
    },
  },
  components: {
    parameters: {
      id: {
        name: 'id',
        in: 'path',
        required: true,
        description: 'The number of the task.',
        schema: { type: 'integer', minimum: 1 },
      },
    },
    schemas: {
      Status: { type: 'string', enum: STATUSSEN },
      Taak: {
        type: 'object',
        required: ['id', 'titel', 'omschrijving', 'status', 'positie', 'aangemaakt', 'bijgewerkt'],
        properties: {
          id: { type: 'integer', example: 1 },
          titel,
          omschrijving,
          status: verwijs('Status'),
          positie,
          aangemaakt: { ...tijd, description: 'Creation time, UTC.' },
          bijgewerkt: { ...tijd, description: 'Time of the last change, UTC.' },
        },
      },
      NieuweTaak: {
        type: 'object',
        required: ['titel'],
        properties: {
          titel,
          omschrijving: { ...omschrijving, default: '' },
          status: { type: 'string', enum: STATUSSEN, default: STANDAARD_STATUS },
        },
      },
      TaakWijziging: {
        type: 'object',
        minProperties: 1,
        properties: { titel, omschrijving, positie },
      },
      StatusWijziging: {
        type: 'object',
        required: ['status'],
        properties: { status: { type: 'string', enum: STATUSSEN, example: 'toDo' }, positie },
      },
      Fout: {
        type: 'object',
        required: ['fout'],
        properties: { fout: { type: 'string', description: 'What went wrong, in English.' } },
      },
    },
  },
}
