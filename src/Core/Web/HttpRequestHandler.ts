import type HttpRequest from './HttpRequest.js';
import type HttpResponse from './HttpResponse.js';

export default interface HttpRequestHandler {
  handle(request: HttpRequest): Promise<HttpResponse>;
}
