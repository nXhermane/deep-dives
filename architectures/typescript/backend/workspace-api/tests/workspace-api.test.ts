import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import type { Pool, QueryConfig } from 'pg';
import { parse, safeParse } from 'valibot';
import { createApp } from '../src/app.ts';
import { JwtSecretSchema } from '../src/lib/env.ts';
import { validate } from '../src/middlewares/validate.ts';
import { roomQueries } from '../src/modules/rooms/rooms.queries.ts';
import { createRoom } from '../src/modules/rooms/rooms.service.ts';
import { CreateRoomSchema, RoomListQuerySchema } from '../src/modules/rooms/rooms.types.ts';
import { openApiDocument } from '../src/openapi.ts';
import { workspaceQueries } from '../src/modules/workspaces/workspaces.queries.ts';
import { getWorkspace } from '../src/modules/workspaces/workspaces.service.ts';
import {
  CreateWorkspaceSchema,
  WorkspaceListQuerySchema,
} from '../src/modules/workspaces/workspaces.types.ts';

const asPool = (mock: unknown) => mock as Pool;

const asSchemaObject = (value: unknown): Record<string, unknown> => {
  assert.ok(typeof value === 'object' && value !== null);
  return value as Record<string, unknown>;
};

test('workspace and room schemas validate documented inputs and query defaults', () => {
  assert.equal(
    safeParse(CreateWorkspaceSchema, {
      name: 'A',
      address: '12 rue A',
      city: 'Paris',
    }).success,
    false,
  );
  assert.equal(
    safeParse(CreateWorkspaceSchema, {
      name: 'A'.repeat(101),
      address: '12 rue A',
      city: 'Paris',
    }).success,
    false,
  );
  assert.equal(
    safeParse(CreateRoomSchema, {
      name: 'Salle A',
      capacity: 0,
      equipment: ['projector'],
      reservationPolicy: 'Réservation libre',
    }).success,
    false,
  );
  assert.equal(
    safeParse(CreateRoomSchema, {
      name: 'Salle A',
      capacity: 1,
      equipment: [],
      reservationPolicy: 'Libre',
    }).success,
    true,
  );

  const workspaceFilters = safeParse(WorkspaceListQuerySchema, {
    equipment: 'projector, whiteboard',
    page: '2',
    limit: '5',
  });
  assert.equal(workspaceFilters.success, true);
  if (workspaceFilters.success) {
    assert.deepEqual(workspaceFilters.output.equipment, ['projector', 'whiteboard']);
    assert.equal(workspaceFilters.output.page, 2);
    assert.equal(workspaceFilters.output.limit, 5);
  }

  const roomDefaults = safeParse(RoomListQuerySchema, {});
  assert.equal(roomDefaults.success, true);
  if (roomDefaults.success) {
    assert.equal(roomDefaults.output.page, 1);
    assert.equal(roomDefaults.output.limit, 20);
  }
  assert.equal(
    safeParse(RoomListQuerySchema, { minCapacity: '8', maxCapacity: '3' }).success,
    false,
  );
});

test('query validation persists transformed Express query parameters', () => {
  const handler = validate({ query: WorkspaceListQuerySchema });
  const req = {} as Parameters<typeof handler>[0];
  Object.defineProperty(req, 'query', {
    configurable: true,
    get: () => ({ page: '3', limit: '9' }),
  });
  let continued = false;

  handler(req, {} as Parameters<typeof handler>[1], () => {
    continued = true;
  });

  assert.equal(continued, true);
  assert.equal(req.query.page, 3);
  assert.equal(req.query.limit, 9);
});

test('workspace lookup includes its rooms and reports missing workspaces', async () => {
  const queries: QueryConfig[] = [];
  const workspace = {
    id: '7',
    name: 'Espace',
    address: '12 rue A',
    city: 'Paris',
    status: 'active',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const room = {
    id: '9',
    workspaceId: '7',
    name: 'Salle A',
    capacity: 4,
    equipment: [],
    reservationPolicy: 'Libre',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const pool = {
    query: async (query: QueryConfig) => {
      queries.push(query);
      return { rows: query.text.includes('app.workspaces') ? [workspace] : [room] };
    },
  };

  const result = await getWorkspace(asPool(pool), '7');
  assert.deepEqual(result.rooms, [room]);
  assert.equal(queries.length, 2);

  await assert.rejects(
    getWorkspace(asPool({ query: async (_query: QueryConfig) => ({ rows: [] }) }), '404'),
    (error) => error instanceof Error && 'statusCode' in error && error.statusCode === 404,
  );
});

test('workspace and room search SQL binds filters and uses whitelisted ordering', async () => {
  const workspaceCalls: QueryConfig[] = [];
  const workspacePool = asPool({
    query: async (query: QueryConfig) => {
      workspaceCalls.push(query);
      return { rows: workspaceCalls.length === 1 ? [] : [{ total: 0 }] };
    },
  });
  const workspaceFilters = safeParse(WorkspaceListQuerySchema, {
    city: "Paris' OR TRUE --",
    equipment: 'projector,whiteboard',
    sortBy: 'city',
    sortOrder: 'desc',
    page: '2',
    limit: '10',
  });
  assert.equal(workspaceFilters.success, true);
  if (!workspaceFilters.success) return;

  await workspaceQueries.list(workspacePool, workspaceFilters.output);
  const [workspaceDataQuery, workspaceCountQuery] = workspaceCalls;
  assert.match(workspaceDataQuery.text, /EXISTS/);
  assert.match(workspaceDataQuery.text, /ORDER BY w\.city DESC/);
  assert.equal(workspaceDataQuery.text.includes("Paris' OR TRUE"), false);
  assert.ok((workspaceDataQuery.values ?? []).includes("Paris' OR TRUE --"));
  assert.ok(
    (workspaceDataQuery.values ?? []).some(
      (value: unknown) => Array.isArray(value) && value.join(',') === 'projector,whiteboard',
    ),
  );
  assert.equal(workspaceCountQuery.text.includes('EXISTS'), true);

  const roomCalls: QueryConfig[] = [];
  const roomPool = asPool({
    query: async (query: QueryConfig) => {
      roomCalls.push(query);
      return { rows: roomCalls.length === 1 ? [] : [{ total: 0 }] };
    },
  });
  const roomFilters = safeParse(RoomListQuerySchema, {
    minCapacity: '4',
    maxCapacity: '12',
    equipment: 'projector',
    sortBy: 'capacity',
  });
  assert.equal(roomFilters.success, true);
  if (!roomFilters.success) return;

  await roomQueries.list(roomPool, roomFilters.output);
  assert.match(roomCalls[0].text, /r\.capacity >=/);
  assert.match(roomCalls[0].text, /r\.equipment @>/);
  assert.match(roomCalls[0].text, /ORDER BY r\.capacity ASC/);
  assert.deepEqual(
    (roomCalls[0].values ?? []).filter((value: unknown) => typeof value === 'number'),
    [4, 4, 12, 12, 20, 0],
  );
});

test('room creation locks its parent and rejects inactive workspaces', async () => {
  const queries: QueryConfig[] = [];
  let released = false;
  const client = {
    query: async (query: QueryConfig) => {
      queries.push(query);
      if (query.text.includes('SELECT status')) {
        return { rows: [{ status: 'inactive' }] };
      }
      return { rows: [], rowCount: 0 };
    },
    release: () => {
      released = true;
    },
  };
  const pool = asPool({ connect: async () => client });

  await assert.rejects(
    createRoom(pool, '12', {
      name: 'Salle A',
      capacity: 4,
      equipment: [],
      reservationPolicy: 'Libre',
    }),
    (error) => error instanceof Error && 'statusCode' in error && error.statusCode === 409,
  );

  assert.match(queries[1].text, /FOR UPDATE/);
  assert.equal(
    queries.some((query) => query.text.includes('INSERT INTO app.rooms')),
    false,
  );
  assert.equal(queries.at(-1)?.text, 'ROLLBACK');
  assert.equal(released, true);
});

test('OpenAPI and Swagger UI are served by the application', async (t) => {
  const app = createApp(asPool({}), {
    jwtSecret: parse(JwtSecretSchema, 'test-secret-with-at-least-thirty-two-bytes'),
  });
  const server = app.listen(0);
  await once(server, 'listening');
  t.after(
    () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  );

  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const specification = await fetch(`${baseUrl}/openapi.json`);
  assert.equal(specification.status, 200);
  const document = await specification.json();
  assert.equal(document.openapi, '3.1.0');
  assert.ok(document.paths['/workspaces/{id}']);
  assert.ok(document.paths['/rooms']);

  const swagger = await fetch(`${baseUrl}/api-docs/`);
  assert.equal(swagger.status, 200);
  assert.match(await swagger.text(), /swagger-ui/);
});

test('OpenAPI response and parameter schemas are generated from Valibot schemas', () => {
  const { schemas } = openApiDocument.components;
  const workspaceListResponse =
    openApiDocument.paths['/workspaces'].get.responses['200'].content['application/json'].schema;
  const roomResponse =
    openApiDocument.paths['/rooms/{id}'].get.responses['200'].content['application/json'].schema;
  const validationError =
    openApiDocument.paths['/workspaces'].get.responses['422'].content['application/json'].schema;
  const workspaceQueryParameters = openApiDocument.paths['/workspaces'].get.parameters;
  const workspacePageParameter = workspaceQueryParameters.find(({ name }) => name === 'page');
  assert.ok(workspacePageParameter);

  assert.equal(workspaceListResponse.$ref, '#/components/schemas/WorkspaceListResponse');
  assert.equal(roomResponse.$ref, '#/components/schemas/RoomResponse');
  assert.equal(validationError.$ref, '#/components/schemas/ErrorResponse');
  assert.deepEqual(asSchemaObject(schemas.WorkspaceListResponse).required, [
    'workspaces',
    'page',
    'limit',
    'total',
  ]);
  assert.deepEqual(asSchemaObject(asSchemaObject(schemas.WorkspaceListResponse).properties).page, {
    type: 'integer',
    minimum: 1,
  });
  assert.deepEqual(asSchemaObject(schemas.RoomResponse).required, ['room']);
  assert.deepEqual(asSchemaObject(schemas.ErrorResponse).required, ['code', 'message']);
  assert.deepEqual(asSchemaObject(asSchemaObject(schemas.CreateWorkspaceInput).properties).name, {
    type: 'string',
    minLength: 2,
    maxLength: 100,
  });
  const workspaceResponseProperties = asSchemaObject(
    asSchemaObject(asSchemaObject(schemas.WorkspaceResponse).properties).workspace,
  ).properties;
  const createdAtSchema = asSchemaObject(asSchemaObject(workspaceResponseProperties).createdAt);
  assert.equal(createdAtSchema.format, 'date-time');
  const workspacePageSchema = asSchemaObject(workspacePageParameter.schema);
  assert.equal(workspacePageSchema.type, 'string');
  assert.equal(workspacePageSchema.pattern, '^[1-9]\\d*$');
  assert.ok(workspaceQueryParameters.some(({ name }) => name === 'city'));
  assert.ok(workspaceQueryParameters.some(({ name }) => name === 'limit'));
});
