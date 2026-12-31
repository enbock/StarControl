export const REQUEST_ART_TAG_NAME = 'request-art';
export const REQUEST_ART_GLYPH_TAG_NAME = 'request-art-glyph';

const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ARIA_HIDDEN_VALUE = 'true';

export default function createRequestArt(): HTMLElement {
  const art = document.createElement(REQUEST_ART_TAG_NAME);
  const glyph = document.createElement(REQUEST_ART_GLYPH_TAG_NAME);
  glyph.setAttribute(ARIA_HIDDEN_ATTRIBUTE, ARIA_HIDDEN_VALUE);
  art.append(glyph);
  return art;
}
