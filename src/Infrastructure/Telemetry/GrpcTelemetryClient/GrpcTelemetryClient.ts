import path from 'node:path';
import { credentials, loadPackageDefinition, Metadata, status } from '@grpc/grpc-js';
import type {
  CallOptions,
  Client,
  ClientReadableStream,
  ClientUnaryCall,
  GrpcObject,
  ServiceClientConstructor,
  ServiceError,
} from '@grpc/grpc-js';
import { loadSync } from '@grpc/proto-loader';
import type { Options as ProtoLoaderOptions, PackageDefinition } from '@grpc/proto-loader';
import type { GameActionOutcome } from '../../../Core/Actions/ActionOutcome.js';
import type GameActionName from '../../../Core/Actions/GameActionName.js';
import type TelemetryClient from '../../../Core/Telemetry/TelemetryClient.js';
import type {
  TelemetryCloseReason,
  TelemetryListener,
  TelemetrySession,
} from '../../../Core/Telemetry/TelemetryClient.js';
import mapTelemetryFrame from '../TelemetryFrameMapper/TelemetryFrameMapper.js';
import type { RawTelemetryFrame } from '../TelemetryFrameMapper/TelemetryFrameMapper.js';

export interface GrpcTelemetryClientOptions {
  readonly host: string;
  readonly port: number;
  readonly passphrase: string;
  readonly protoDirectory: string;
}

type TelemetryStreamRequest = Record<string, never>;
type TelemetryStreamCall = ClientReadableStream<RawTelemetryFrame>;

interface TriggerGameActionRequest {
  readonly action_name: GameActionName;
}

interface TriggerGameActionResponse {
  readonly status?: unknown;
}

type TriggerGameActionCallback = (error: ServiceError | null, response?: TriggerGameActionResponse) => void;

interface TelemetryServiceClient extends Client {
  telemetryStream(request: TelemetryStreamRequest, metadata: Metadata): TelemetryStreamCall;
  triggerGameAction(
    request: TriggerGameActionRequest,
    metadata: Metadata,
    options: CallOptions,
    callback: TriggerGameActionCallback,
  ): ClientUnaryCall;
}

const PROTO_API_PATH = path.join('sc', 'game', 'telemetry', 'v1', 'api.proto');
const PROTO_PACKAGE_SEGMENTS: readonly string[] = ['sc', 'game', 'telemetry', 'v1'];
const TELEMETRY_SERVICE_NAME = 'GameTelemetryService';
const TELEMETRY_STREAM_METHOD = 'telemetryStream';
const TRIGGER_GAME_ACTION_METHOD = 'triggerGameAction';
const AUTHORIZATION_METADATA_KEY = 'authorization';
const BEARER_PREFIX = 'Bearer ';
const TRIGGER_ACTION_DEADLINE_MS = 2000;

const CLOSE_REASONS_BY_STATUS_CODE: ReadonlyMap<number, TelemetryCloseReason> = new Map<
  number,
  TelemetryCloseReason
>([
  [status.UNAUTHENTICATED, 'unauthorized'],
  [status.UNAVAILABLE, 'unavailable'],
  [status.RESOURCE_EXHAUSTED, 'rate-limited'],
]);

const ACTION_OUTCOMES_BY_TRIGGER_STATUS: ReadonlyMap<string, GameActionOutcome> = new Map<
  string,
  GameActionOutcome
>([
  ['TRIGGER_GAME_ACTION_STATUS_OK', { status: 'accepted' }],
  ['TRIGGER_GAME_ACTION_STATUS_UNKNOWN_ACTION', { status: 'refused', reason: 'unknown-action' }],
  ['TRIGGER_GAME_ACTION_STATUS_MAP_INACTIVE', { status: 'refused', reason: 'not-available' }],
  ['TRIGGER_GAME_ACTION_STATUS_RATE_LIMITED', { status: 'refused', reason: 'rate-limited' }],
  ['TRIGGER_GAME_ACTION_STATUS_FILTERED', { status: 'refused', reason: 'blocked' }],
]);

const FAILED_ACTION_OUTCOME: GameActionOutcome = { status: 'refused', reason: 'failed' };

export default class GrpcTelemetryClient implements TelemetryClient {
  private readonly target: string;
  private readonly passphrase: string;
  private readonly telemetryService: ServiceClientConstructor;

  constructor(options: GrpcTelemetryClientOptions) {
    this.target = `${options.host}:${options.port}`;
    this.passphrase = options.passphrase;
    this.telemetryService = loadTelemetryService(options.protoDirectory);
  }

  connect(listener: TelemetryListener): TelemetrySession {
    const client = this.openServiceClient();
    const call = client.telemetryStream({}, authorizationMetadata(this.passphrase));
    return new GrpcTelemetrySession(client, call, listener);
  }

  triggerAction(actionName: GameActionName): Promise<GameActionOutcome> {
    return requestGameAction(this.openServiceClient(), actionName, this.passphrase);
  }

  private openServiceClient(): TelemetryServiceClient {
    const client = new this.telemetryService(this.target, credentials.createInsecure());
    if (isTelemetryServiceClient(client)) {
      return client;
    }
    client.close();
    throw new Error(
      `Telemetry service ${TELEMETRY_SERVICE_NAME} has no ${missingTelemetryMethod(client)} method.`,
    );
  }
}

class GrpcTelemetrySession implements TelemetrySession {
  private readonly client: TelemetryServiceClient;
  private readonly call: TelemetryStreamCall;
  private readonly listener: TelemetryListener;
  private closed = false;
  private closedReported = false;

  constructor(client: TelemetryServiceClient, call: TelemetryStreamCall, listener: TelemetryListener) {
    this.client = client;
    this.call = call;
    this.listener = listener;
    call.on('data', (frame) => this.deliver(frame));
    call.on('error', (error) => this.reportClosed(closeReasonForError(error)));
    call.on('end', () => this.reportClosed('ended'));
  }

  close(): void {
    if (this.closed) {
      return;
    }
    this.closed = true;
    this.call.cancel();
    this.client.close();
  }

  private deliver(frame: RawTelemetryFrame): void {
    if (this.closed || this.closedReported) {
      return;
    }
    this.listener.onGameState(mapTelemetryFrame(frame));
  }

  private reportClosed(reason: TelemetryCloseReason): void {
    if (this.closed || this.closedReported) {
      return;
    }
    this.closedReported = true;
    this.listener.onClosed(reason);
  }
}

function loadTelemetryService(protoDirectory: string): ServiceClientConstructor {
  const packageDefinition = loadProtoPackageDefinition(protoDirectory);
  const telemetryService = findTelemetryService(loadPackageDefinition(packageDefinition));
  if (telemetryService === undefined) {
    throw new Error(
      `Telemetry service ${TELEMETRY_SERVICE_NAME} is missing in the proto files from "${protoDirectory}".`,
    );
  }
  return telemetryService;
}

function loadProtoPackageDefinition(protoDirectory: string): PackageDefinition {
  const protoRoot = path.resolve(protoDirectory);
  const options: ProtoLoaderOptions = {
    keepCase: true,
    enums: String,
    longs: Number,
    defaults: false,
    oneofs: false,
    includeDirs: [protoRoot],
  };
  try {
    return loadSync(path.join(protoRoot, PROTO_API_PATH), options);
  } catch (error) {
    throw new Error(`Cannot load the telemetry proto files from "${protoDirectory}".`, { cause: error });
  }
}

function findTelemetryService(grpcObject: GrpcObject): ServiceClientConstructor | undefined {
  let current: unknown = grpcObject;
  for (const segment of PROTO_PACKAGE_SEGMENTS) {
    if (!isGrpcObject(current)) {
      return undefined;
    }
    current = current[segment];
  }
  if (!isGrpcObject(current)) {
    return undefined;
  }
  const service = current[TELEMETRY_SERVICE_NAME];
  return isTelemetryServiceConstructor(service) ? service : undefined;
}

function isGrpcObject(value: unknown): value is GrpcObject {
  return typeof value === 'object' && value !== null;
}

function isTelemetryServiceConstructor(value: unknown): value is ServiceClientConstructor {
  return (
    typeof value === 'function' &&
    'service' in value &&
    typeof value.service === 'object' &&
    value.service !== null
  );
}

function isTelemetryServiceClient(client: Client): client is TelemetryServiceClient {
  return (
    TELEMETRY_STREAM_METHOD in client &&
    typeof client.telemetryStream === 'function' &&
    TRIGGER_GAME_ACTION_METHOD in client &&
    typeof client.triggerGameAction === 'function'
  );
}

function missingTelemetryMethod(client: Client): string {
  if (TELEMETRY_STREAM_METHOD in client && typeof client.telemetryStream === 'function') {
    return TRIGGER_GAME_ACTION_METHOD;
  }
  return TELEMETRY_STREAM_METHOD;
}

function requestGameAction(
  client: TelemetryServiceClient,
  actionName: GameActionName,
  passphrase: string,
): Promise<GameActionOutcome> {
  return new Promise<GameActionOutcome>((resolve) => {
    let settled = false;
    const finish = (outcome: GameActionOutcome): void => {
      if (settled) {
        return;
      }
      settled = true;
      client.close();
      resolve(outcome);
    };
    try {
      client.triggerGameAction(
        { action_name: actionName },
        authorizationMetadata(passphrase),
        { deadline: Date.now() + TRIGGER_ACTION_DEADLINE_MS },
        (error, response) => {
          finish(error === null ? outcomeForTriggerStatus(response?.status) : outcomeForActionError(error));
        },
      );
    } catch (error) {
      finish(outcomeForActionError(error));
    }
  });
}

function outcomeForTriggerStatus(triggerStatus: unknown): GameActionOutcome {
  if (typeof triggerStatus !== 'string') {
    return FAILED_ACTION_OUTCOME;
  }
  return ACTION_OUTCOMES_BY_TRIGGER_STATUS.get(triggerStatus) ?? FAILED_ACTION_OUTCOME;
}

function outcomeForActionError(error: unknown): GameActionOutcome {
  return readStatusCode(error) === status.RESOURCE_EXHAUSTED
    ? { status: 'refused', reason: 'rate-limited' }
    : FAILED_ACTION_OUTCOME;
}

function authorizationMetadata(passphrase: string): Metadata {
  const metadata = new Metadata();
  metadata.set(AUTHORIZATION_METADATA_KEY, `${BEARER_PREFIX}${passphrase}`);
  return metadata;
}

function closeReasonForError(error: unknown): TelemetryCloseReason {
  const statusCode = readStatusCode(error);
  return statusCode === undefined ? 'error' : (CLOSE_REASONS_BY_STATUS_CODE.get(statusCode) ?? 'error');
}

function readStatusCode(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return undefined;
  }
  return typeof error.code === 'number' ? error.code : undefined;
}
