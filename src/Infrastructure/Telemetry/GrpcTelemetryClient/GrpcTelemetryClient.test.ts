import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { loadPackageDefinition, Server, ServerCredentials, status } from '@grpc/grpc-js';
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
import GrpcTelemetryClient from './GrpcTelemetryClient.js';
import type { GameActionOutcome } from '../../../Core/Actions/ActionOutcome.js';
import { onlineGameState } from '../../../Core/Deck/GameState.js';
import type { OnlineGameState } from '../../../Core/Deck/GameState.js';
import type {
  TelemetryCloseReason,
  TelemetryListener,
  TelemetrySession,
} from '../../../Core/Telemetry/TelemetryClient.js';

const PROTO_DIRECTORY = path.resolve(process.cwd(), 'proto');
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
const PASSPHRASE = 'correct-horse-battery-passphrase';
const TEST_TIMEOUT_MS = 15000;
const UNREACHABLE_BUDGET_MS = 1500;

interface FakeTelemetryFrame {
  readonly vehicle?: {
    readonly state?: {
      readonly flight?: {
        readonly state?: { readonly gear?: string };
        readonly settings?: {
          readonly ifcs_coupled?: { readonly enabled?: boolean; readonly active?: boolean };
        };
        readonly instruments?: { readonly hydrogen_fuel?: number; readonly quantum_fuel?: number };
      };
      readonly quantum_travel?: {
        readonly state?: string;
        readonly eta_seconds?: number;
        readonly remaining_distance_m?: number;
      };
    };
  };
  readonly actor?: {
    readonly state?: { readonly operator_mode?: string };
  };
}

type FakeStreamCall = ServerWritableStream<Record<string, never>, FakeTelemetryFrame>;
type FakeStreamHandler = (call: FakeStreamCall) => void | Promise<void>;

interface TriggerActionCall {
  readonly action_name: unknown;
  readonly hold_ms: unknown;
  readonly authorization: unknown;
}

type TriggerActionReply =
  | { readonly status?: string | number }
  | { readonly grpcErrorCode: status };

type FakeTriggerHandler = (call: TriggerActionCall) => TriggerActionReply;

const ACCEPTED_OUTCOME: GameActionOutcome = { status: 'accepted' };
const FAILED_OUTCOME: GameActionOutcome = { status: 'refused', reason: 'failed' };

const TRIGGER_STATUS_OUTCOMES: readonly (readonly [string, GameActionOutcome])[] = [
  ['TRIGGER_GAME_ACTION_STATUS_OK', ACCEPTED_OUTCOME],
  ['TRIGGER_GAME_ACTION_STATUS_UNKNOWN_ACTION', { status: 'refused', reason: 'unknown-action' }],
  ['TRIGGER_GAME_ACTION_STATUS_MAP_INACTIVE', { status: 'refused', reason: 'not-available' }],
  ['TRIGGER_GAME_ACTION_STATUS_RATE_LIMITED', { status: 'refused', reason: 'rate-limited' }],
  ['TRIGGER_GAME_ACTION_STATUS_FILTERED', { status: 'refused', reason: 'blocked' }],
  ['TRIGGER_GAME_ACTION_STATUS_FAILED', FAILED_OUTCOME],
  ['TRIGGER_GAME_ACTION_STATUS_HOLD_NOT_ALLOWED', FAILED_OUTCOME],
  ['TRIGGER_GAME_ACTION_STATUS_UNSPECIFIED', FAILED_OUTCOME],
];

interface FakeServer {
  readonly port: number;
  stop(): void;
}

interface ListenerRecorder {
  readonly listener: TelemetryListener;
  readonly states: OnlineGameState[];
  readonly closedReasons: TelemetryCloseReason[];
  readonly callbackArguments: unknown[];
  readonly nextState: Promise<OnlineGameState>;
  readonly nextClosed: Promise<TelemetryCloseReason>;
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

async function startFakeServer(
  handleStream: FakeStreamHandler,
  handleTrigger: FakeTriggerHandler = () => ({ status: 'TRIGGER_GAME_ACTION_STATUS_OK' }),
): Promise<FakeServer> {
  const server = new Server();
  const implementation: UntypedServiceImplementation = {
    telemetryStream: handleStream,
    triggerGameAction: (
      call: ServerUnaryCall<Record<string, unknown>, unknown>,
      callback: sendUnaryData<Record<string, unknown>>,
    ) => {
      const reply = handleTrigger(recordTriggerAction(call));
      if ('grpcErrorCode' in reply) {
        callback({ code: reply.grpcErrorCode });
        return;
      }
      callback(null, reply.status === undefined ? {} : { status: reply.status });
    },
  };
  server.addService(readServiceDefinition(), implementation);
  const port = await bindPort(server);
  return {
    port,
    stop: () => server.forceShutdown(),
  };
}

function recordTriggerAction(call: ServerUnaryCall<Record<string, unknown>, unknown>): TriggerActionCall {
  return {
    action_name: call.request.action_name,
    hold_ms: call.request.hold_ms,
    authorization: call.metadata.get('authorization'),
  };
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

function createClient(port: number, passphrase: string = PASSPHRASE): GrpcTelemetryClient {
  return new GrpcTelemetryClient({
    host: '127.0.0.1',
    port,
    passphrase,
    protoDirectory: PROTO_DIRECTORY,
  });
}

function createListenerRecorder(): ListenerRecorder {
  const states: OnlineGameState[] = [];
  const closedReasons: TelemetryCloseReason[] = [];
  const callbackArguments: unknown[] = [];
  let resolveState: (state: OnlineGameState) => void = () => {};
  let resolveClosed: (reason: TelemetryCloseReason) => void = () => {};
  const nextState = new Promise<OnlineGameState>((resolve) => {
    resolveState = resolve;
  });
  const nextClosed = new Promise<TelemetryCloseReason>((resolve) => {
    resolveClosed = resolve;
  });
  const listener: TelemetryListener = {
    onGameState(state) {
      states.push(state);
      callbackArguments.push(state);
      resolveState(state);
    },
    onClosed(reason) {
      closedReasons.push(reason);
      callbackArguments.push(reason);
      resolveClosed(reason);
    },
  };
  return { listener, states, closedReasons, callbackArguments, nextState, nextClosed };
}

function connectRecorded(t: TestContext, port: number, passphrase?: string): {
  readonly recorder: ListenerRecorder;
  readonly session: TelemetrySession;
} {
  const recorder = createListenerRecorder();
  const session = createClient(port, passphrase).connect(recorder.listener);
  t.after(() => session.close());
  return { recorder, session };
}

function operatorModeFrame(operatorMode: string): FakeTelemetryFrame {
  return { actor: { state: { operator_mode: operatorMode } } };
}

test('maps a frame and delivers it to the listener', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const authorizations: unknown[] = [];
  const frame: FakeTelemetryFrame = {
    vehicle: {
      state: {
        flight: {
          state: { gear: 'VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED' },
          settings: { ifcs_coupled: { enabled: true, active: true } },
          instruments: { hydrogen_fuel: 0.5 },
        },
        quantum_travel: {
          state: 'QUANTUM_TRAVEL_STATE_TRAVELING',
          eta_seconds: 30,
          remaining_distance_m: 1000,
        },
      },
    },
    actor: { state: { operator_mode: 'ACTOR_OPERATOR_MODE_FLIGHT' } },
  };
  const server = await startFakeServer((call) => {
    authorizations.push(call.metadata.get('authorization'));
    call.write(frame);
    call.end();
  });
  const { recorder } = connectRecorded(t, server.port);
  t.after(() => server.stop());

  const state = await recorder.nextState;
  await recorder.nextClosed;
  await delay(50);

  assert.deepEqual(authorizations, [[`Bearer ${PASSPHRASE}`]]);
  assert.deepEqual(
    state,
    onlineGameState(
      { operatorMode: 'flight' },
      {
        gear: 'deployed',
        ifcsCoupled: true,
        hydrogenFuel: 0.5,
        quantumFuel: null,
        quantumTravel: { phase: 'traveling', etaSeconds: 30, remainingDistanceM: 1000 },
        doorsLocked: null,
      },
    ),
  );
  assert.equal(recorder.states.length, 1);
  assert.deepEqual(recorder.closedReasons, ['ended']);
});

test('reports a wrong passphrase as unauthorized', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const server = await startFakeServer((call) => {
    call.emit('error', { code: status.UNAUTHENTICATED });
  });
  const { recorder } = connectRecorded(t, server.port, 'wrong-passphrase');
  t.after(() => server.stop());

  const reason = await recorder.nextClosed;
  await delay(50);

  assert.equal(reason, 'unauthorized');
  assert.deepEqual(recorder.closedReasons, ['unauthorized']);
  assert.deepEqual(recorder.states, []);
});

test('reports an unreachable game as unavailable', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const server = await startFakeServer(() => {});
  const port = server.port;
  server.stop();
  const { recorder } = connectRecorded(t, port);

  const reason = await recorder.nextClosed;
  await delay(50);

  assert.equal(reason, 'unavailable');
  assert.deepEqual(recorder.closedReasons, ['unavailable']);
  assert.deepEqual(recorder.states, []);
});

test('reports a normal stream end as ended', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const server = await startFakeServer((call) => {
    call.end();
  });
  const { recorder } = connectRecorded(t, server.port);
  t.after(() => server.stop());

  const reason = await recorder.nextClosed;
  await delay(50);

  assert.equal(reason, 'ended');
  assert.deepEqual(recorder.closedReasons, ['ended']);
  assert.deepEqual(recorder.states, []);
});

test('reports any other status as error', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const server = await startFakeServer((call) => {
    call.emit('error', { code: status.INTERNAL });
  });
  const { recorder } = connectRecorded(t, server.port);
  t.after(() => server.stop());

  const reason = await recorder.nextClosed;
  await delay(50);

  assert.equal(reason, 'error');
  assert.deepEqual(recorder.closedReasons, ['error']);
  assert.deepEqual(recorder.states, []);
});

test('silences the listener after the session is closed', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  let releaseStream: () => void = () => {};
  const streamGate = new Promise<void>((resolve) => {
    releaseStream = resolve;
  });
  let markHandlerDone: () => void = () => {};
  const handlerDone = new Promise<void>((resolve) => {
    markHandlerDone = resolve;
  });
  const server = await startFakeServer(async (call) => {
    call.write(operatorModeFrame('ACTOR_OPERATOR_MODE_FLIGHT'));
    await streamGate;
    call.write(operatorModeFrame('ACTOR_OPERATOR_MODE_TURRET'));
    call.end();
    markHandlerDone();
  });
  const { recorder, session } = connectRecorded(t, server.port);
  t.after(() => server.stop());

  await recorder.nextState;
  session.close();
  releaseStream();
  await handlerDone;
  await delay(100);

  assert.equal(recorder.states.length, 1);
  assert.deepEqual(recorder.states[0], onlineGameState({ operatorMode: 'flight' }, null));
  assert.deepEqual(recorder.closedReasons, []);
});

test('never hands the passphrase to the listener', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const secretPassphrase = 'secret-passphrase-7f3a91';
  const server = await startFakeServer((call) => {
    call.write({ vehicle: { state: { flight: { instruments: { hydrogen_fuel: 0.5 } } } } });
    call.end();
  });
  const { recorder } = connectRecorded(t, server.port, secretPassphrase);
  t.after(() => server.stop());

  await recorder.nextState;
  await recorder.nextClosed;
  await delay(50);

  assert.equal(recorder.callbackArguments.length, 2);
  assert.equal(JSON.stringify(recorder.callbackArguments).includes(secretPassphrase), false);
});

test('fails at construction naming the proto directory', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const missingDirectory = path.join(os.tmpdir(), `starcontrol-missing-proto-${randomUUID()}`);
  assert.throws(
    () =>
      new GrpcTelemetryClient({
        host: '127.0.0.1',
        port: 1,
        passphrase: PASSPHRASE,
        protoDirectory: missingDirectory,
      }),
    (error: unknown) => error instanceof Error && error.message.includes(missingDirectory),
  );

  const base = await mkdtemp(path.join(os.tmpdir(), 'starcontrol-proto-'));
  t.after(() => rm(base, { recursive: true, force: true }));
  const protoDirectory = path.join(base, 'proto');
  const apiDirectory = path.join(protoDirectory, 'sc', 'game', 'telemetry', 'v1');
  await mkdir(apiDirectory, { recursive: true });
  await writeFile(
    path.join(apiDirectory, 'api.proto'),
    'syntax = "proto3";\npackage sc.game.telemetry.v1;\nmessage Empty {}\n',
  );
  assert.throws(
    () =>
      new GrpcTelemetryClient({
        host: '127.0.0.1',
        port: 1,
        passphrase: PASSPHRASE,
        protoDirectory,
      }),
    (error: unknown) => error instanceof Error && error.message.includes(protoDirectory),
  );
});

test('triggerAction sends one TriggerGameAction with the action name, bearer metadata and no hold_ms', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const calls: TriggerActionCall[] = [];
  const server = await startFakeServer(
    () => {},
    (call) => {
      calls.push(call);
      return { status: 'TRIGGER_GAME_ACTION_STATUS_OK' };
    },
  );
  t.after(() => server.stop());

  const outcome = await createClient(server.port).triggerAction('v_toggle_landing_system');

  assert.deepEqual(outcome, ACCEPTED_OUTCOME);
  assert.deepEqual(calls, [
    {
      action_name: 'v_toggle_landing_system',
      hold_ms: undefined,
      authorization: [`Bearer ${PASSPHRASE}`],
    },
  ]);
});

test('maps every TriggerGameActionStatus name and refuses an absent, empty or unknown status', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  let reply: TriggerActionReply = {};
  const server = await startFakeServer(
    () => {},
    () => reply,
  );
  t.after(() => server.stop());
  const client = createClient(server.port);

  for (const [statusName, expected] of TRIGGER_STATUS_OUTCOMES) {
    reply = { status: statusName };
    assert.deepEqual(await client.triggerAction('v_toggle_landing_system'), expected, statusName);
  }

  const refusedReplies: readonly TriggerActionReply[] = [
    {},
    { status: '' },
    { status: 'TRIGGER_GAME_ACTION_STATUS_FROM_THE_FUTURE' },
    { status: 42 },
  ];
  for (const refusedReply of refusedReplies) {
    reply = refusedReply;
    assert.deepEqual(
      await client.triggerAction('v_toggle_landing_system'),
      FAILED_OUTCOME,
      JSON.stringify(refusedReply),
    );
  }
});

test('maps RESOURCE_EXHAUSTED to rate-limited and other gRPC errors or an unreachable port to failed', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  let reply: TriggerActionReply = { grpcErrorCode: status.RESOURCE_EXHAUSTED };
  const server = await startFakeServer(
    () => {},
    () => reply,
  );
  t.after(() => server.stop());
  const client = createClient(server.port);

  assert.deepEqual(await client.triggerAction('v_toggle_landing_system'), {
    status: 'refused',
    reason: 'rate-limited',
  });

  reply = { grpcErrorCode: status.UNAUTHENTICATED };
  assert.deepEqual(await client.triggerAction('v_toggle_landing_system'), FAILED_OUTCOME);

  const closedServer = await startFakeServer(() => {});
  const unreachablePort = closedServer.port;
  closedServer.stop();
  const startedAt = Date.now();
  const outcome = await createClient(unreachablePort).triggerAction('v_toggle_landing_system');
  const elapsedMs = Date.now() - startedAt;

  assert.deepEqual(outcome, FAILED_OUTCOME);
  assert.ok(elapsedMs < UNREACHABLE_BUDGET_MS, `expected an immediate failure, waited ${elapsedMs} ms`);
});

test('two sequential triggerAction calls both settle and reach the game twice', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const calls: TriggerActionCall[] = [];
  const server = await startFakeServer(
    () => {},
    (call) => {
      calls.push(call);
      return { status: 'TRIGGER_GAME_ACTION_STATUS_OK' };
    },
  );
  t.after(() => server.stop());
  const client = createClient(server.port);

  assert.deepEqual(await client.triggerAction('v_toggle_landing_system'), ACCEPTED_OUTCOME);
  assert.deepEqual(await client.triggerAction('v_ifcs_vector_decoupling_toggle'), ACCEPTED_OUTCOME);

  assert.deepEqual(
    calls.map((call) => call.action_name),
    ['v_toggle_landing_system', 'v_ifcs_vector_decoupling_toggle'],
  );
});

test('resolves refusals for gRPC errors and keeps the passphrase out of every outcome', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const secretPassphrase = 'secret-passphrase-4c9a2e';
  let reply: TriggerActionReply = { grpcErrorCode: status.UNAUTHENTICATED };
  const server = await startFakeServer(
    () => {},
    () => reply,
  );
  t.after(() => server.stop());
  const client = createClient(server.port, secretPassphrase);

  const outcomes: GameActionOutcome[] = [];
  for (const errorCode of [status.UNAUTHENTICATED, status.RESOURCE_EXHAUSTED, status.UNAVAILABLE]) {
    reply = { grpcErrorCode: errorCode };
    outcomes.push(await client.triggerAction('v_toggle_landing_system'));
  }

  assert.deepEqual(outcomes, [
    FAILED_OUTCOME,
    { status: 'refused', reason: 'rate-limited' },
    FAILED_OUTCOME,
  ]);
  assert.equal(JSON.stringify(outcomes).includes(secretPassphrase), false);
});

test('fails fast naming the missing telemetry service method', { timeout: TEST_TIMEOUT_MS }, async (t) => {
  const base = await mkdtemp(path.join(os.tmpdir(), 'starcontrol-method-guard-'));
  t.after(() => rm(base, { recursive: true, force: true }));
  const streamOnlyProto = await writeApiProto(
    base,
    'stream-only',
    [
      'syntax = "proto3";',
      'package sc.game.telemetry.v1;',
      'message TelemetryStreamRequest {}',
      'message TelemetryStreamResponse {}',
      'service GameTelemetryService {',
      '  rpc TelemetryStream(TelemetryStreamRequest) returns (stream TelemetryStreamResponse) {}',
      '}',
    ].join('\n'),
  );
  const triggerOnlyProto = await writeApiProto(
    base,
    'trigger-only',
    [
      'syntax = "proto3";',
      'package sc.game.telemetry.v1;',
      'message TriggerGameActionRequest {}',
      'message TriggerGameActionResponse {}',
      'service GameTelemetryService {',
      '  rpc TriggerGameAction(TriggerGameActionRequest) returns (TriggerGameActionResponse) {}',
      '}',
    ].join('\n'),
  );

  const streamOnly = createClientWithProto(streamOnlyProto);
  assert.throws(() => streamOnly.connect(createListenerRecorder().listener), /has no triggerGameAction method/);
  assert.throws(() => streamOnly.triggerAction('v_toggle_landing_system'), /has no triggerGameAction method/);

  const triggerOnly = createClientWithProto(triggerOnlyProto);
  assert.throws(() => triggerOnly.connect(createListenerRecorder().listener), /has no telemetryStream method/);
  assert.throws(() => triggerOnly.triggerAction('v_toggle_landing_system'), /has no telemetryStream method/);
});

async function writeApiProto(base: string, name: string, source: string): Promise<string> {
  const protoDirectory = path.join(base, name);
  const apiDirectory = path.join(protoDirectory, 'sc', 'game', 'telemetry', 'v1');
  await mkdir(apiDirectory, { recursive: true });
  await writeFile(path.join(apiDirectory, 'api.proto'), source);
  return protoDirectory;
}

function createClientWithProto(protoDirectory: string): GrpcTelemetryClient {
  return new GrpcTelemetryClient({
    host: '127.0.0.1',
    port: 1,
    passphrase: PASSPHRASE,
    protoDirectory,
  });
}
