import path from 'node:path';
import { credentials, loadPackageDefinition, Metadata, status } from '@grpc/grpc-js';
import type {
  Client,
  ClientReadableStream,
  GrpcObject,
  ServiceClientConstructor,
} from '@grpc/grpc-js';
import { loadSync } from '@grpc/proto-loader';
import type { Options as ProtoLoaderOptions, PackageDefinition } from '@grpc/proto-loader';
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

interface TelemetryStreamClient extends Client {
  telemetryStream(request: TelemetryStreamRequest, metadata: Metadata): TelemetryStreamCall;
}

const PROTO_API_PATH = path.join('sc', 'game', 'telemetry', 'v1', 'api.proto');
const PROTO_PACKAGE_SEGMENTS: readonly string[] = ['sc', 'game', 'telemetry', 'v1'];
const TELEMETRY_SERVICE_NAME = 'GameTelemetryService';
const TELEMETRY_STREAM_METHOD = 'telemetryStream';
const AUTHORIZATION_METADATA_KEY = 'authorization';
const BEARER_PREFIX = 'Bearer ';

const CLOSE_REASONS_BY_STATUS_CODE: ReadonlyMap<number, TelemetryCloseReason> = new Map<
  number,
  TelemetryCloseReason
>([
  [status.UNAUTHENTICATED, 'unauthorized'],
  [status.UNAVAILABLE, 'unavailable'],
  [status.RESOURCE_EXHAUSTED, 'rate-limited'],
]);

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
    const client = new this.telemetryService(this.target, credentials.createInsecure());
    if (!isTelemetryStreamClient(client)) {
      client.close();
      throw new Error(`Telemetry service ${TELEMETRY_SERVICE_NAME} has no ${TELEMETRY_STREAM_METHOD} method.`);
    }
    const call = client.telemetryStream({}, authorizationMetadata(this.passphrase));
    return new GrpcTelemetrySession(client, call, listener);
  }
}

class GrpcTelemetrySession implements TelemetrySession {
  private readonly client: TelemetryStreamClient;
  private readonly call: TelemetryStreamCall;
  private readonly listener: TelemetryListener;
  private closed = false;
  private closedReported = false;

  constructor(client: TelemetryStreamClient, call: TelemetryStreamCall, listener: TelemetryListener) {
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

function isTelemetryStreamClient(client: Client): client is TelemetryStreamClient {
  return TELEMETRY_STREAM_METHOD in client && typeof client.telemetryStream === 'function';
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
