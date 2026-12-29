export interface ActionTransportResponse {
  readonly ok: boolean;
  readonly text: string;
}

export default interface ActionTransport {
  post(requestText: string): Promise<ActionTransportResponse>;
}
