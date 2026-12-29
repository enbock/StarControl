export default interface WebServer {
  start(): Promise<void>;
  stop(): Promise<void>;
}
