import type LayoutTransport from '../../../Core/Deck/LayoutTransport.js';

const LAYOUT_REQUEST_METHOD = 'PUT';
const LAYOUT_REQUEST_CONTENT_TYPE = 'application/json';

export default class BrowserLayoutTransport implements LayoutTransport {
  private readonly endpointUrl: string;

  constructor(endpointUrl: string) {
    this.endpointUrl = endpointUrl;
  }

  async put(requestText: string): Promise<boolean> {
    const response = await fetch(this.endpointUrl, {
      method: LAYOUT_REQUEST_METHOD,
      headers: { 'Content-Type': LAYOUT_REQUEST_CONTENT_TYPE },
      body: requestText,
    });
    return response.ok;
  }
}
