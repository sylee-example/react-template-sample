import dayjs, { type Dayjs } from 'dayjs';
import type { Field, SearchValues } from './types';

const DATE_FORMAT = 'YYYY-MM-DD';

const isEmpty = (value: unknown) =>
  value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);

// URL에서 읽은 값을 필드 타입에 맞게 변환
function coerce(field: Field, value: unknown): SearchValues[string] {
  if (isEmpty(value)) return undefined;
  if (field.type === 'dateRange') {
    return Array.isArray(value) && value.length === 2 ? value.map(String) : undefined;
  }
  if (field.type === 'number') {
    return Number.isNaN(Number(value)) ? undefined : Number(value);
  }
  return String(value);
}

const compact = (entries: [string, SearchValues[string]][]): SearchValues =>
  Object.fromEntries(entries.filter(([, value]) => value !== undefined));

export function defaultValues(fields: Field[]): SearchValues {
  return compact(fields.map((field) => [field.name, field.defaultValue]));
}

// URL → 값. 키가 없으면 기본값, ''이면 사용자가 비운 것
export function parseSearch(fields: Field[], raw: Record<string, unknown>): SearchValues {
  return compact(
    fields.map((field) => [
      field.name,
      field.name in raw ? coerce(field, raw[field.name]) : field.defaultValue,
    ]),
  );
}

// 값 → URL. 빈 값은 생략하되, 기본값이 있는 필드는 ''로 남겨 기본값이 되살아나지 않게 함
export function toSearch(fields: Field[], values: SearchValues): SearchValues {
  return compact(
    fields.map((field) => {
      const value = values[field.name];
      if (!isEmpty(value)) return [field.name, value];
      return [field.name, field.defaultValue === undefined ? undefined : ''];
    }),
  );
}

export function toFormValues(fields: Field[], values: object): Record<string, unknown> {
  const source = values as Record<string, unknown>;
  return Object.fromEntries(
    fields.map((field) => {
      const value = source[field.name];
      if (isEmpty(value)) return [field.name, undefined];
      if (field.type === 'date') return [field.name, dayjs(String(value))];
      if (field.type === 'dateRange') return [field.name, (value as string[]).map((item) => dayjs(item))];
      return [field.name, value];
    }),
  );
}

export function fromFormValues(fields: Field[], form: Record<string, unknown>): SearchValues {
  return compact(
    fields.map((field) => {
      const value = form[field.name];
      if (isEmpty(value)) return [field.name, undefined];
      if (field.type === 'date') return [field.name, (value as Dayjs).format(DATE_FORMAT)];
      if (field.type === 'dateRange') {
        const [from, to] = value as (Dayjs | null)[];
        return [field.name, from && to ? [from.format(DATE_FORMAT), to.format(DATE_FORMAT)] : undefined];
      }
      return [field.name, value as string | number];
    }),
  );
}
