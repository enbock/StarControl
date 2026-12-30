import TelemetryCollector from '../Application/Deck/Collector/TelemetryCollector.js';
import type { TelemetryStatus } from '../Application/Deck/Collector/TelemetryCollector.js';
import CommandDispatcher from '../Application/Deck/CommandDispatcher/CommandDispatcher.js';
import ActionEndpoint from '../Application/Deck/Controller/ActionEndpoint.js';
import DeckRequestRouter from '../Application/Deck/Controller/DeckRequestRouter.js';
import LayoutEndpoint from '../Application/Deck/Controller/LayoutEndpoint.js';
import StateStreamHandler from '../Application/Deck/Controller/StateStreamHandler.js';
import LayoutService from '../Application/Deck/LayoutService/LayoutService.js';
import type { LayoutStartSource } from '../Application/Deck/LayoutService/LayoutService.js';
import StateMessageCodec from '../Application/Deck/StateMessageCodec/StateMessageCodec.js';
import CommandCatalog from '../Core/Actions/CommandCatalog.js';
import DECK_COMMANDS from '../Core/Actions/DeckCommands.js';
import DeckStateStore from '../Core/Deck/DeckStateStore.js';
import type TelemetryClient from '../Core/Telemetry/TelemetryClient.js';
import ReconnectBackoff from '../Core/Time/ReconnectBackoff.js';
import type Scheduler from '../Core/Time/Scheduler.js';
import type WebServer from '../Core/Web/WebServer.js';
import loadServerConfig from '../Infrastructure/Config/ServerConfig.js';
import type { TelemetryConfig } from '../Infrastructure/Config/ServerConfig.js';
import FileLayoutStorage from '../Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.js';
import FileWebAssets from '../Infrastructure/Deck/FileWebAssets/FileWebAssets.js';
import NodeWebServer from '../Infrastructure/Deck/NodeWebServer/NodeWebServer.js';
import loadTlsCredentials from '../Infrastructure/Deck/NodeWebServer/TlsCredentials.js';
import listLocalIpv4Addresses from '../Infrastructure/Network/LocalAddresses/LocalAddresses.js';
import DemoTelemetryClient from '../Infrastructure/Telemetry/DemoTelemetryClient/DemoTelemetryClient.js';
import GrpcTelemetryClient from '../Infrastructure/Telemetry/GrpcTelemetryClient/GrpcTelemetryClient.js';
import SystemScheduler from '../Infrastructure/Time/SystemScheduler/SystemScheduler.js';

const TELEMETRY_RECONNECT_INITIAL_DELAY_MS = 500;
const TELEMETRY_RECONNECT_MAXIMUM_DELAY_MS = 5000;

async function main(): Promise<void> {
  const config = loadServerConfig(process.env);
  const tls = config.tls === undefined ? undefined : loadTlsCredentials(config.tls);
  const store = new DeckStateStore();
  const layoutService = new LayoutService(store, new FileLayoutStorage(config.layoutFile));
  const layoutSource = await layoutService.start(config.deckLayout);
  const codec = new StateMessageCodec();
  const socketListener = new StateStreamHandler(store, codec);
  const scheduler = new SystemScheduler();
  const telemetryClient = createTelemetryClient(config.telemetry, scheduler);
  const catalog = new CommandCatalog(DECK_COMMANDS);
  const commandDispatcher = new CommandDispatcher(catalog, store, telemetryClient);
  const actionEndpoint = new ActionEndpoint(commandDispatcher);
  const layoutEndpoint = new LayoutEndpoint(layoutService);
  const requestHandler = new DeckRequestRouter(
    new FileWebAssets(config.siteDirectory),
    actionEndpoint,
    layoutEndpoint,
  );
  const server = new NodeWebServer({
    host: config.host,
    port: config.port,
    requestHandler,
    socketListener,
    ...(tls === undefined ? {} : { tls }),
  });
  console.log(telemetryStartupLine(config.telemetry));
  const collector = new TelemetryCollector(
    telemetryClient,
    store,
    new ReconnectBackoff(TELEMETRY_RECONNECT_INITIAL_DELAY_MS, TELEMETRY_RECONNECT_MAXIMUM_DELAY_MS),
    scheduler,
    logTelemetryStatus,
  );
  await server.start();
  const port = server.readPort();
  const scheme = tls === undefined ? 'http' : 'https';
  console.log(`StarControl deck: ${scheme}://localhost:${port}/`);
  for (const address of await listLocalIpv4Addresses()) {
    console.log(`StarControl deck: ${scheme}://${address}:${port}/`);
  }
  console.log(layoutStartupLine(layoutSource, config.layoutFile));
  collector.start();
  process.on('SIGINT', () => stopServer(collector, server));
  process.on('SIGTERM', () => stopServer(collector, server));
}

function createTelemetryClient(config: TelemetryConfig, scheduler: Scheduler): TelemetryClient {
  if (config.source === 'demo') {
    return new DemoTelemetryClient(scheduler);
  }
  return new GrpcTelemetryClient({
    host: config.host,
    port: config.port,
    passphrase: config.passphrase,
    protoDirectory: config.protoDirectory,
  });
}

function telemetryStartupLine(config: TelemetryConfig): string {
  if (config.source === 'demo') {
    return 'StarControl telemetry: demo source';
  }
  return `StarControl telemetry: connecting to ${config.host}:${config.port}`;
}

function layoutStartupLine(source: LayoutStartSource, layoutFile: string): string {
  if (source === 'migrated') {
    return `StarControl layout: migrated saved layout from ${layoutFile}`;
  }
  if (source === 'saved') {
    return `StarControl layout: saved layout from ${layoutFile}`;
  }
  if (source === 'seed') {
    return 'StarControl layout: initial layout from STARCONTROL_LAYOUT';
  }
  return 'StarControl layout: empty';
}

function logTelemetryStatus(status: TelemetryStatus): void {
  if (status.online) {
    console.log('StarControl telemetry: online');
    return;
  }
  console.log(`StarControl telemetry: offline (${status.reason})`);
}

function stopServer(collector: TelemetryCollector, server: WebServer): void {
  collector.stop();
  server.stop().catch((error: unknown) => {
    console.error(errorMessageOf(error));
    process.exitCode = 1;
  });
}

function errorMessageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

main().catch((error: unknown) => {
  console.error(errorMessageOf(error));
  process.exitCode = 1;
});

export default main;
