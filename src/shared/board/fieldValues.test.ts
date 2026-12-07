import { fromFormValues, parseSearch, toFormValues, toSearch } from './fieldValues';
import type { Field } from './types';

const fields: Field[] = [
  { name: 'name', label: '이름', type: 'input' },
  { name: 'status', label: '상태', type: 'select', defaultValue: 'ACTIVE', options: [] },
];

it('URL의 숫자는 문자열 필드에서 문자열이 된다', () => {
  expect(parseSearch(fields, { name: 123 })).toEqual({ name: '123', status: 'ACTIVE' });
});

it('기본값 있는 필드를 비우면 비운 상태가 유지된다', () => {
  const url = toSearch(fields, { name: '', status: undefined });
  expect(url).toEqual({ status: '' });
  expect(parseSearch(fields, url).status).toBeUndefined();
});

it('날짜 범위는 폼과 URL 사이에서 YYYY-MM-DD를 유지한다', () => {
  const range: Field[] = [{ name: 'period', label: '기간', type: 'dateRange' }];
  const form = toFormValues(range, { period: ['2026-01-01', '2026-01-31'] });
  expect(fromFormValues(range, form)).toEqual({ period: ['2026-01-01', '2026-01-31'] });
  expect(parseSearch(range, { period: 'abc' })).toEqual({});
});
