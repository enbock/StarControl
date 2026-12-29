import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import type HttpResponse from '../../../Core/Web/HttpResponse.js';
import type WebAssets from '../../../Core/Web/WebAssets.js';

const INDEX_ASSET_PATH = 'index.html';
const TEXT_CONTENT_TYPE = 'text/plain; charset=utf-8';
const ALLOWED_METHOD = 'GET';
const NOT_FOUND_STATUS = 404;
const METHOD_NOT_ALLOWED_STATUS = 405;
const OK_STATUS = 200;

export default class DeckRequestRouter implements HttpRequestHandler {
  private readonly assets: WebAssets;

  constructor(assets: WebAssets) {
    this.assets = assets;
  }

  async handle(request: HttpRequest): Promise<HttpResponse> {
    if (request.method !== ALLOWED_METHOD) {
      return textResponse(METHOD_NOT_ALLOWED_STATUS, { Allow: ALLOWED_METHOD }, 'Method not allowed');
    }
    const asset = await this.assets.readAsset(assetPathFor(request.path));
    if (asset === undefined) {
      return textResponse(NOT_FOUND_STATUS, {}, 'Not found');
    }
    return { status: OK_STATUS, headers: { 'Content-Type': asset.contentType }, body: asset.body };
  }
}

function assetPathFor(path: string): string {
  return path === '/' ? INDEX_ASSET_PATH : path.slice(1);
}

function textResponse(status: number, headers: Readonly<Record<string, string>>, body: string): HttpResponse {
  return { status, headers: { ...headers, 'Content-Type': TEXT_CONTENT_TYPE }, body };
}
