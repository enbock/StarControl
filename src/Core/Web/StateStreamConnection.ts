export default interface StateStreamConnection {
  onOpen(listener: () => void): void;
  onMessage(listener: (text: string) => void): void;
  onClose(listener: () => void): void;
  connect(): void;
  close(): void;
}
