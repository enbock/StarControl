import type CommandWord from '../../../Core/Actions/CommandWord.js';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import type HttpResponse from '../../../Core/Web/HttpResponse.js';
import ActionMessageCodec from '../ActionMessageCodec/ActionMessageCodec.js';
import type { CommandDispatch } from '../CommandDispatcher/CommandDispatcher.js';

const POST_METHOD = 'POST';
const JSON_MEDIA_TYPE = 'application/json';
const TEXT_CONTENT_TYPE = 'text/plain; charset=utf-8';
const JSON_CONTENT_TYPE = 'application/json; charset=utf-8';
const OK_STATUS = 200;
const BAD_REQUEST_STATUS = 400;
const METHOD_NOT_ALLOWED_STATUS = 405;
const UNSUPPORTED_MEDIA_TYPE_STATUS = 415;

export default class ActionEndpoint implements HttpRequestHandler {
  private readonly dispatcher: CommandDispatch;
  private readonly codec = new ActionMessageCodec();

  constructor(dispatcher: CommandDispatch) {
    this.dispatcher = dispatcher;
  }

  async handle(request: HttpRequest): Promise<HttpResponse> {
    if (request.method !== POST_METHOD) {
      return textResponse(METHOD_NOT_ALLOWED_STATUS, { Allow: POST_METHOD }, 'Method not allowed');
    }
    if (!isJsonContentType(request.headers['content-type'])) {
      return textResponse(UNSUPPORTED_MEDIA_TYPE_STATUS, {}, 'Unsupported Media Type');
    }
    let command: CommandWord;
    try {
      command = this.codec.parseRequest(request.body);
    } catch {
      return textResponse(BAD_REQUEST_STATUS, {}, 'Bad request');
    }
    const outcome = await this.dispatcher.dispatch(command);
    return {
      status: OK_STATUS,
      headers: { 'Content-Type': JSON_CONTENT_TYPE, 'Cache-Control': 'no-store' },
      body: this.codec.encodeOutcome(outcome),
    };
  }
}

function isJsonContentType(contentType: string | undefined): boolean {
  if (contentType === undefined) {
    return false;
  }
  const mediaType = contentType.split(';', 1)[0]?.trim().toLowerCase();
  return mediaType === JSON_MEDIA_TYPE;
}

function textResponse(status: number, headers: Readonly<Record<string, string>>, body: string): HttpResponse {
  return { status, headers: { ...headers, 'Content-Type': TEXT_CONTENT_TYPE }, body };
}
