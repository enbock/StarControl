export interface WebAsset {
  readonly contentType: string;
  readonly body: Uint8Array;
}

export default interface WebAssets {
  readAsset(path: string): Promise<WebAsset | undefined>;
}
