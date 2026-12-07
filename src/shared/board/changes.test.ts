import { addRow, isDirty, rowStatus, setValue, startDraft, toChanges, toggleDelete, validateDraft } from './changes';
import type { BoardColumn } from './types';

type U = { id: string; name: string };
const base = () => startDraft<U>([{ id: '1', name: 'a' }, { id: '2', name: 'b' }], 'id');

it('수정 후 원래 값으로 되돌리면 변경이 아니다', () => {
  let d = setValue(base(), 'id', '1', 'name', 'x');
  expect(rowStatus(d, 'id', '1')).toBe('updated');
  d = setValue(d, 'id', '1', 'name', 'a');
  expect(rowStatus(d, 'id', '1')).toBe('none');
  expect(isDirty(d, 'id')).toBe(false);
});

it('생성, 수정, 삭제를 나눠 계산한다', () => {
  let d = addRow(base(), 'id', { name: 'n' }, 'tmp-1');
  d = setValue(d, 'id', '1', 'name', 'x');
  d = toggleDelete(d, 'id', ['2']);
  expect(toChanges(d, 'id')).toEqual({ created: [{ name: 'n' }], updated: [{ id: '1', name: 'x' }], deleted: ['2'] });
});

it('신규 행 삭제는 제거, 기존 행은 다시 누르면 해제한다', () => {
  let d = addRow(base(), 'id', {}, 'tmp-1');
  d = toggleDelete(d, 'id', ['tmp-1', '1']);
  expect(d.rows.map((r) => r.id)).toEqual(['1', '2']);
  expect(rowStatus(d, 'id', '1')).toBe('deleted');
  expect(rowStatus(toggleDelete(d, 'id', ['1']), 'id', '1')).toBe('none');
});

it('삭제 표시 행은 검증하지 않고 공백은 필수 오류다', () => {
  let d = setValue(base(), 'id', '1', 'name', '  ');
  const cols: BoardColumn<U>[] = [{ field: 'name', headerName: '이름', required: true }];
  expect(validateDraft(d, 'id', cols)).toEqual([{ id: '1', field: 'name', message: '이름은(는) 필수입니다.' }]);
  d = toggleDelete(d, 'id', ['1']);
  expect(validateDraft(d, 'id', cols)).toEqual([]);
});

it('삭제 표시 행과 일반 행을 함께 삭제하면 모두 삭제 표시한다', () => {
  let d = toggleDelete(base(), 'id', ['1']);
  d = toggleDelete(d, 'id', ['1', '2']);
  expect(toChanges(d, 'id').deleted.sort()).toEqual(['1', '2']);
});
