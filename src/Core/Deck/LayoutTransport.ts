export default interface LayoutTransport {
  put(requestText: string): Promise<boolean>;
}
