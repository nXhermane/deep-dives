import { toJsonSchema } from '@valibot/to-json-schema';
import { ErrorResponseSchema } from './lib/errors.ts';
import {
  CreateRoomResponseSchema,
  CreateRoomSchema,
  CreateWorkspaceRoomParamsSchema,
  GetRoomParamsSchema,
  RoomListQueryParametersSchema,
  RoomListResponseSchema,
  RoomResponseSchema,
  RoomSchema,
} from './modules/rooms/rooms.types.ts';
import {
  CreateWorkspaceResponseSchema,
  CreateWorkspaceSchema,
  GetWorkspaceParamsSchema,
  UpdateWorkspaceParamsSchema,
  UpdateWorkspaceSchema,
  WorkspaceListQueryParametersSchema,
  WorkspaceListResponseSchema,
  WorkspaceRecordSchema,
  WorkspaceResponseSchema,
  WorkspaceSchema,
} from './modules/workspaces/workspaces.types.ts';

const toOpenApiSchema = (
  schema: Parameters<typeof toJsonSchema>[0],
  typeMode: 'input' | 'output',
) =>
  toJsonSchema(schema, {
    target: 'draft-2020-12',
    typeMode,
    ignoreActions: ['trim', 'check', 'transform', 'to_date'],
    overrideAction: ({ valibotAction, jsonSchema }) =>
      valibotAction.type === 'iso_date_time_second'
        ? { ...jsonSchema, format: 'date-time' }
        : undefined,
  });

const componentRef = (name: string) => ({ $ref: `#/components/schemas/${name}` });

const jsonResponse = (description: string, schemaName = 'ErrorResponse') => ({
  description,
  content: {
    'application/json': { schema: componentRef(schemaName) },
  },
});

const parametersFromSchema = (
  schema: Parameters<typeof toJsonSchema>[0],
  location: 'path' | 'query',
) => {
  const jsonSchema = toOpenApiSchema(schema, 'input');
  const requiredProperties = new Set(jsonSchema.required ?? []);

  return Object.entries(jsonSchema.properties ?? {}).map(([name, parameterSchema]) => ({
    name,
    in: location,
    required: location === 'path' || requiredProperties.has(name),
    ...(parameterSchema &&
      typeof parameterSchema === 'object' &&
      typeof parameterSchema.description === 'string' && {
        description: parameterSchema.description,
      }),
    schema: parameterSchema,
  }));
};

const componentSchemas = {
  CreateWorkspaceInput: toOpenApiSchema(CreateWorkspaceSchema, 'input'),
  UpdateWorkspaceInput: toOpenApiSchema(UpdateWorkspaceSchema, 'input'),
  WorkspaceRecord: toOpenApiSchema(WorkspaceRecordSchema, 'output'),
  Workspace: toOpenApiSchema(WorkspaceSchema, 'output'),
  WorkspaceResponse: toOpenApiSchema(WorkspaceResponseSchema, 'output'),
  CreateWorkspaceResponse: toOpenApiSchema(CreateWorkspaceResponseSchema, 'output'),
  WorkspaceListResponse: toOpenApiSchema(WorkspaceListResponseSchema, 'output'),
  CreateRoomInput: toOpenApiSchema(CreateRoomSchema, 'input'),
  Room: toOpenApiSchema(RoomSchema, 'output'),
  RoomResponse: toOpenApiSchema(RoomResponseSchema, 'output'),
  CreateRoomResponse: toOpenApiSchema(CreateRoomResponseSchema, 'output'),
  RoomListResponse: toOpenApiSchema(RoomListResponseSchema, 'output'),
  ErrorResponse: toOpenApiSchema(ErrorResponseSchema, 'output'),
};

export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'Workspace API',
    version: '1.0.0',
    description: 'API de gestion des espaces de travail et de leurs salles.',
  },
  servers: [{ url: '/api' }],
  paths: {
    '/workspaces': {
      get: {
        summary: 'Rechercher les espaces de travail',
        parameters: parametersFromSchema(WorkspaceListQueryParametersSchema, 'query'),
        responses: {
          '200': jsonResponse('Liste paginée des espaces', 'WorkspaceListResponse'),
          '422': jsonResponse('Paramètres invalides'),
        },
      },
      post: {
        summary: 'Créer un espace de travail',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: componentRef('CreateWorkspaceInput'),
            },
          },
        },
        responses: {
          '201': jsonResponse('Identifiant du nouvel espace', 'CreateWorkspaceResponse'),
          '409': jsonResponse('Un espace avec la même localisation existe déjà'),
          '422': jsonResponse('Corps de requête invalide'),
        },
      },
    },
    '/workspaces/{id}': {
      parameters: parametersFromSchema(GetWorkspaceParamsSchema, 'path'),
      get: {
        summary: 'Consulter un espace avec ses salles',
        responses: {
          '200': jsonResponse('Espace trouvé', 'WorkspaceResponse'),
          '404': jsonResponse('Espace introuvable'),
        },
      },
      patch: {
        summary: 'Modifier un espace de travail',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: componentRef('UpdateWorkspaceInput'),
            },
          },
        },
        responses: {
          '200': jsonResponse('Espace modifié', 'WorkspaceResponse'),
          '404': jsonResponse('Espace introuvable'),
          '409': jsonResponse('Un espace avec la même localisation existe déjà'),
          '422': jsonResponse('Corps de requête invalide'),
        },
      },
    },
    '/workspaces/{id}/toggle/status': {
      parameters: parametersFromSchema(UpdateWorkspaceParamsSchema, 'path'),
      patch: {
        summary: 'Basculer le statut de l’espace',
        responses: {
          '204': { description: 'Statut basculé sans contenu' },
          '404': jsonResponse('Espace introuvable'),
        },
      },
    },
    '/workspaces/{workspaceId}/rooms': {
      parameters: parametersFromSchema(CreateWorkspaceRoomParamsSchema, 'path'),
      post: {
        summary: 'Créer une salle dans un espace',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: componentRef('CreateRoomInput'),
            },
          },
        },
        responses: {
          '201': jsonResponse('Identifiant de la salle', 'CreateRoomResponse'),
          '404': jsonResponse('Espace introuvable'),
          '409': jsonResponse('Ajout impossible à un espace inactif ou nom déjà utilisé'),
          '422': jsonResponse('Corps de requête invalide'),
        },
      },
    },
    '/rooms': {
      get: {
        summary: 'Rechercher les salles',
        parameters: parametersFromSchema(RoomListQueryParametersSchema, 'query'),
        responses: {
          '200': jsonResponse('Liste paginée des salles', 'RoomListResponse'),
          '422': jsonResponse('Paramètres invalides'),
        },
      },
    },
    '/rooms/{id}': {
      parameters: parametersFromSchema(GetRoomParamsSchema, 'path'),
      get: {
        summary: 'Consulter une salle',
        responses: {
          '200': jsonResponse('Salle trouvée', 'RoomResponse'),
          '404': jsonResponse('Salle introuvable'),
        },
      },
    },
  },
  components: {
    schemas: componentSchemas,
  },
} as const;
