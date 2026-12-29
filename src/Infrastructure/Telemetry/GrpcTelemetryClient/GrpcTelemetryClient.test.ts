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
  ServerWritableStream,
  ServiceClientConstructor,
  ServiceDefinition,
  UntypedServiceImplementation,
} from '@grpc/grpc-js';
import { loadSync } from '@grpc/proto-loader';
import type { Options as ProtoLoaderOptions, PackageDefinition } from '@grpc/proto-loader';
import GrpcTelemetryClient from './GrpcTelemetryClient.js';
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

async function startFakeServer(handleStream: FakeStreamHandler): Promise<FakeServer> {
  const server = new Server();
  const implementation: UntypedServiceImplementation = { telemetryStream: handleStream };
  server.addService(readServiceDefinition(), implementation);
  const port = await bindPort(server);
  return {
    port,
    stop: () => server.forceShutdown(),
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
