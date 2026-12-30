import assert from 'node:assert/strict';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { loadPackageDefinition, Server, ServerCredentials } from '@grpc/grpc-js';
import type {
  sendUnaryData,
  ServerUnaryCall,
  ServerWritableStream,
  ServiceClientConstructor,
  ServiceDefinition,
  UntypedServiceImplementation,
} from '@grpc/grpc-js';
import { loadSync } from '@grpc/proto-loader';
import type { Options as ProtoLoaderOptions, PackageDefinition } from '@grpc/proto-loader';
import CommandDispatcher from '../../../Application/Deck/CommandDispatcher/CommandDispatcher.js';
import ActionEndpoint from '../../../Application/Deck/Controller/ActionEndpoint.js';
import DeckRequestRouter from '../../../Application/Deck/Controller/DeckRequestRouter.js';
import CommandCatalog from '../../../Core/Actions/CommandCatalog.js';
import DECK_COMMANDS from '../../../Core/Actions/DeckCommands.js';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';
import { offlineGameState, onlineGameState } from '../../../Core/Deck/GameState.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import type StateSocketListener from '../../../Core/Web/StateSocketListener.js';
import type WebAssets from '../../../Core/Web/WebAssets.js';
import GrpcTelemetryClient from '../../Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.js';
import NodeWebServer from './NodeWebServer.js';

const TEST_HOST = '127.0.0.1';
const TEST_TIMEOUT = { timeout: 10_000 };
const PROTO_DIRECTORY = path.resolve(import.meta.dirname, '..', '..', '..', '..', 'proto');
const PROTO_API_PATH = path.join('sc', 'game', 'telemetry', 'v1', 'api.proto');
const PROTO_LOADER_OPTIONS: ProtoLoaderOptions = {
  keepCase: true,
  enums: String,
  longs: Number,
  defaults: false,
  oneofs: false,
  includeDirs: [PROTO_DIRECTORY],
};
const SERVICE_NAME = 'GameTelemetryService';
const PASSPHRASE = 'integration-test-passphrase';
const ACCEPTED_STATUS = 'TRIGGER_GAME_ACTION_STATUS_OK';
const RATE_LIMITED_STATUS = 'TRIGGER_GAME_ACTION_STATUS_RATE_LIMITED';
const SLOT_COUNT = DeckLayout.slotCount;
const NO_ACTION_WAIT_MS = 50;

const MISSING_ASSETS: WebAssets = {
  readAsset: async () => undefined,
};

const UNUSED_LAYOUT_ENDPOINT: HttpRequestHandler = {
  handle: async () => ({ status: 405, headers: { Allow: 'PUT' }, body: 'Method not allowed' }),
};

const NO_SOCKETS: StateSocketListener = {
  opened: () => undefined,
  closed: () => undefined,
};

interface TriggerActionCall {
  readonly action_name: unknown;
  readonly hold_ms: unknown;
  readonly authorization: unknown;
}

interface FakeGameServer {
  readonly port: number;
  readonly calls: TriggerActionCall[];
  readonly reply: { status: string };
  stop(): void;
}

interface ActionServer {
  readonly store: DeckStateStore;
  readonly baseUrl: string;
  readonly gameServer: FakeGameServer;
}

interface ActionReply {
  readonly status: number;
  readonly contentType: string | null;
  readonly body: string;
}

function readServiceDefinition(): ServiceDefinition {
  const packageDefinition: PackageDefinition = loadSync(
    path.join(PROTO_DIRECTORY, PROTO_API_PATH),
    PROTO_LOADER_OPTIONS,
  );
  const grpcObject = loadPackageDefinition(packageDefinition);
  return readTelemetryService(grpcObject).service;
}

function readTelemetryService(grpcObject: unknown): ServiceClientConstructor {
  const telemetryPackage = readTelemetryPackage(grpcObject);
  const service = telemetryPackage === undefined ? undefined : telemetryPackage[SERVICE_NAME];
  if (!isServiceConstructor(service)) {
    throw new Error(`Proto package has no ${SERVICE_NAME} service`);
  }
  return service;
}

function readTelemetryPackage(grpcObject: unknown): Record<string, unknown> | undefined {
  let current: unknown = grpcObject;
  for (const segment of ['sc', 'game', 'telemetry', 'v1']) {
    if (!isRecord(current)) {
      return undefined;
    }
    current = current[segment];
  }
  return isRecord(current) ? current : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isServiceConstructor(value: unknown): value is ServiceClientConstructor {
  return typeof value === 'function' && 'service' in value && isRecord(value.service);
}

function bindPort(server: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    server.bindAsync('127.0.0.1:0', ServerCredentials.createInsecure(), (error, port) => {
      if (error) {
        reject(error);
      } else {
        resolve(port);
      }
    });
  });
}

async function startFakeGameServer(): Promise<FakeGameServer> {
  const calls: TriggerActionCall[] = [];
  const reply = { status: ACCEPTED_STATUS };
  const server = new Server();
  const implementation: UntypedServiceImplementation = {
    telemetryStream: (call: ServerWritableStream<Record<string, never>, Record<string, never>>) => {
      call.end();
    },
    triggerGameAction: (
      call: ServerUnaryCall<Record<string, unknown>, unknown>,
      callback: sendUnaryData<Record<string, unknown>>,
    ) => {
      calls.push({
        action_name: call.request.action_name,
        hold_ms: call.request.hold_ms,
        authorization: call.metadata.get('authorization'),
      });
      callback(null, { status: reply.status });
    },
  };
  server.addService(readServiceDefinition(), implementation);
  const port = await bindPort(server);
  return {
    port,
    calls,
    reply,
    stop: () => server.forceShutdown(),
  };
}

async function startActionServer(t: TestContext): Promise<ActionServer> {
  const gameServer = await startFakeGameServer();
  const store = new DeckStateStore();
  store.changeGame(onlineGameState(null, null));
  const telemetryClient = new GrpcTelemetryClient({
    host: TEST_HOST,
    port: gameServer.port,
    passphrase: PASSPHRASE,
    protoDirectory: PROTO_DIRECTORY,
  });
  const commandDispatcher = new CommandDispatcher(new CommandCatalog(DECK_COMMANDS), store, telemetryClient);
  const requestHandler = new DeckRequestRouter(
    MISSING_ASSETS,
    new ActionEndpoint(commandDispatcher),
    UNUSED_LAYOUT_ENDPOINT,
  );
  const server = new NodeWebServer({
    host: TEST_HOST,
    port: 0,
    requestHandler,
    socketListener: NO_SOCKETS,
  });
  try {
    await server.start();
  } catch (error) {
    gameServer.stop();
    throw error;
  }
  t.after(async () => {
    await server.stop();
    gameServer.stop();
  });
  return { store, baseUrl: `http://${TEST_HOST}:${server.readPort()}`, gameServer };
}

async function postAction(baseUrl: string, command: string): Promise<ActionReply> {
  const response = await fetch(`${baseUrl}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ command }),
  });
  return {
    status: response.status,
    contentType: response.headers.get('content-type'),
    body: await response.text(),
  };
}

test('POST /action gear-toggle triggers the landing gear action once with bearer metadata and no hold_ms', TEST_TIMEOUT, async (t) => {
  const { baseUrl, gameServer } = await startActionServer(t);

  const reply = await postAction(baseUrl, 'gear-toggle');

  assert.equal(reply.status, 200);
  assert.equal(reply.contentType, 'application/json; charset=utf-8');
  assert.equal(reply.body, '{"status":"accepted"}');
  assert.deepEqual(gameServer.calls, [
    {
      action_name: 'v_toggle_landing_system',
      hold_ms: undefined,
      authorization: [`Bearer ${PASSPHRASE}`],
    },
  ]);
});

test('POST /action decouple-toggle triggers the decouple action as the second call', TEST_TIMEOUT, async (t) => {
  const { baseUrl, gameServer } = await startActionServer(t);

  assert.equal((await postAction(baseUrl, 'gear-toggle')).status, 200);
  const reply = await postAction(baseUrl, 'decouple-toggle');

  assert.equal(reply.status, 200);
  assert.equal(reply.body, '{"status":"accepted"}');
  assert.deepEqual(
    gameServer.calls.map((call) => call.action_name),
    ['v_toggle_landing_system', 'v_ifcs_vector_decoupling_toggle'],
  );
});

test('an unknown command is refused as unknown-command without calling the game', TEST_TIMEOUT, async (t) => {
  const { baseUrl, gameServer } = await startActionServer(t);

  const reply = await postAction(baseUrl, 'no-such-command');

  assert.equal(reply.status, 200);
  assert.equal(reply.body, '{"status":"refused","reason":"unknown-command"}');
  assert.deepEqual(gameServer.calls, []);
});

test('a mapped command is refused as offline while the store is offline', TEST_TIMEOUT, async (t) => {
  const { baseUrl, store, gameServer } = await startActionServer(t);
  store.changeGame(offlineGameState());

  const reply = await postAction(baseUrl, 'gear-toggle');

  assert.equal(reply.status, 200);
  assert.equal(reply.body, '{"status":"refused","reason":"offline"}');
  assert.deepEqual(gameServer.calls, []);
});

test('store and telemetry changes never trigger a game action', TEST_TIMEOUT, async (t) => {
  const { store, gameServer } = await startActionServer(t);

  store.changeGame(offlineGameState());
  store.changeGame(onlineGameState(null, null));
  store.changeGame(onlineGameState({ operatorMode: 'flight' }, null));
  store.changeGame(
    onlineGameState(
      { operatorMode: 'turret' },
      { gear: 'deployed', ifcsCoupled: true, hydrogenFuel: 0.5, quantumFuel: null, quantumTravel: null, doorsLocked: null },
    ),
  );
  store.changeGame(offlineGameState());
  store.changeGame(onlineGameState(null, null));
  const slots: SlotAssignment[] = new Array<SlotAssignment>(SLOT_COUNT).fill(null);
  slots[0] = 'gear';
  store.changeSlots(slots);
  await delay(NO_ACTION_WAIT_MS);

  assert.deepEqual(gameServer.calls, []);
});

test('two parallel gear-toggle taps trigger the action twice', TEST_TIMEOUT, async (t) => {
  const { baseUrl, gameServer } = await startActionServer(t);

  const replies = await Promise.all([postAction(baseUrl, 'gear-toggle'), postAction(baseUrl, 'gear-toggle')]);

  assert.deepEqual(
    replies.map((reply) => reply.status),
    [200, 200],
  );
  assert.deepEqual(
    replies.map((reply) => reply.body),
    ['{"status":"accepted"}', '{"status":"accepted"}'],
  );
  assert.deepEqual(
    gameServer.calls.map((call) => call.action_name),
    ['v_toggle_landing_system', 'v_toggle_landing_system'],
  );
});

test('a rate-limited game answer is refused as rate-limited', TEST_TIMEOUT, async (t) => {
  const { baseUrl, gameServer } = await startActionServer(t);
  gameServer.reply.status = RATE_LIMITED_STATUS;

  const reply = await postAction(baseUrl, 'gear-toggle');

  assert.equal(reply.status, 200);
  assert.equal(reply.body, '{"status":"refused","reason":"rate-limited"}');
  assert.equal(gameServer.calls.length, 1);
});
