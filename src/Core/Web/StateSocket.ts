export default interface StateSocket {
  send(text: string): void;
  close(): void;
}
