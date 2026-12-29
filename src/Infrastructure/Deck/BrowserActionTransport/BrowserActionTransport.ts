import type ActionTransport from '../../../Core/Actions/ActionTransport.js';
import type { ActionTransportResponse } from '../../../Core/Actions/ActionTransport.js';

const ACTION_REQUEST_METHOD = 'POST';
const ACTION_REQUEST_CONTENT_TYPE = 'application/json';

export default class BrowserActionTransport implements ActionTransport {
  private readonly endpointUrl: string;

  constructor(endpointUrl: string) {
    this.endpointUrl = endpointUrl;
  }

  async post(requestText: string): Promise<ActionTransportResponse> {
    const response = await fetch(this.endpointUrl, {
      method: ACTION_REQUEST_METHOD,
      headers: { 'Content-Type': ACTION_REQUEST_CONTENT_TYPE },
      body: requestText,
    });
    return { ok: response.ok, text: await response.text() };
  }
}
