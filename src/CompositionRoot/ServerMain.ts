import DeckRequestRouter from '../Application/Deck/Controller/DeckRequestRouter.js';
import StateStreamHandler from '../Application/Deck/Controller/StateStreamHandler.js';
import StateMessageCodec from '../Application/Deck/StateMessageCodec/StateMessageCodec.js';
import DeckStateStore from '../Core/Deck/DeckStateStore.js';
import type WebServer from '../Core/Web/WebServer.js';
import loadServerConfig from '../Infrastructure/Config/ServerConfig.js';
import FileWebAssets from '../Infrastructure/Deck/FileWebAssets/FileWebAssets.js';
import NodeWebServer from '../Infrastructure/Deck/NodeWebServer/NodeWebServer.js';
import listLocalIpv4Addresses from '../Infrastructure/Network/LocalAddresses/LocalAddresses.js';

async function main(): Promise<void> {
  const config = loadServerConfig(process.env);
  const store = new DeckStateStore();
  const codec = new StateMessageCodec();
  const socketListener = new StateStreamHandler(store, codec);
  const requestHandler = new DeckRequestRouter(new FileWebAssets(config.siteDirectory));
  const server = new NodeWebServer({
    host: config.host,
    port: config.port,
    requestHandler,
    socketListener,
  });
  await server.start();
  const port = server.readPort();
  console.log(`StarControl deck: http://localhost:${port}/`);
  for (const address of await listLocalIpv4Addresses()) {
    console.log(`StarControl deck: http://${address}:${port}/`);
  }
  process.on('SIGINT', () => stopServer(server));
  process.on('SIGTERM', () => stopServer(server));
}

function stopServer(server: WebServer): void {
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
