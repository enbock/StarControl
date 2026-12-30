type ButtonTypeId = string;

const BUTTON_TYPE_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export type { ButtonTypeId as default };

export function isButtonTypeId(value: unknown): value is ButtonTypeId {
  return typeof value === 'string' && BUTTON_TYPE_ID_PATTERN.test(value);
}
