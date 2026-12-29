export default interface StateStreamConnection {
  onMessage(listener: (text: string) => void): void;
  connect(): void;
  close(): void;
}
