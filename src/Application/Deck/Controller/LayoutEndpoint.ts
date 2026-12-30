import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';
import { encodeLayoutDocument, parseLayoutDocument } from '../../../Core/Deck/LayoutDocument.js';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import type HttpResponse from '../../../Core/Web/HttpResponse.js';

export interface LayoutSave {
  save(slots: readonly SlotAssignment[]): Promise<void>;
}

const PUT_METHOD = 'PUT';
const JSON_MEDIA_TYPE = 'application/json';
const TEXT_CONTENT_TYPE = 'text/plain; charset=utf-8';
const JSON_CONTENT_TYPE = 'application/json; charset=utf-8';
const OK_STATUS = 200;
const BAD_REQUEST_STATUS = 400;
const METHOD_NOT_ALLOWED_STATUS = 405;
const UNSUPPORTED_MEDIA_TYPE_STATUS = 415;
const INTERNAL_ERROR_STATUS = 500;

export default class LayoutEndpoint implements HttpRequestHandler {
  private readonly saver: LayoutSave;

  constructor(saver: LayoutSave) {
    this.saver = saver;
  }

  async handle(request: HttpRequest): Promise<HttpResponse> {
    if (request.method !== PUT_METHOD) {
      return textResponse(METHOD_NOT_ALLOWED_STATUS, { Allow: PUT_METHOD }, 'Method not allowed');
    }
    if (!isJsonContentType(request.headers['content-type'])) {
      return textResponse(UNSUPPORTED_MEDIA_TYPE_STATUS, {}, 'Unsupported Media Type');
    }
    let slots: readonly SlotAssignment[];
    try {
      slots = parseLayoutDocument(request.body);
    } catch {
      return textResponse(BAD_REQUEST_STATUS, {}, 'Bad request');
    }
    try {
      await this.saver.save(slots);
    } catch {
      return textResponse(INTERNAL_ERROR_STATUS, {}, 'Internal error');
    }
    return {
      status: OK_STATUS,
      headers: { 'Content-Type': JSON_CONTENT_TYPE, 'Cache-Control': 'no-store' },
      body: encodeLayoutDocument(slots),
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
