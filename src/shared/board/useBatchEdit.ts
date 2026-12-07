import { useRef, useState } from 'react';
import { addRow, isDirty, rowStatus, setValue, startDraft, toggleDelete, type Draft } from './changes';
import type { RowKey, RowStatus } from './types';

// grid 일괄 편집 상태. 편집 중에는 서버 데이터의 사본(draft)만 바꾼다.
export function useBatchEdit<T>(serverRows: T[], rowId: RowKey<T>) {
  const [draft, setDraft] = useState<Draft<T> | null>(null);
  const draftRef = useRef<Draft<T> | null>(null); // 저장 직전 확정한 값도 바로 읽을 수 있게 동기 갱신
  const sequence = useRef(0);

  const apply = (next: Draft<T> | null) => {
    draftRef.current = next;
    setDraft(next);
  };
  const update = (change: (current: Draft<T>) => Draft<T>) =>
    apply(change(draftRef.current ?? startDraft(serverRows, rowId)));

  return {
    editing: draft !== null,
    rows: draft?.rows ?? serverRows,
    start: () => update((current) => current),
    cancel: () => apply(null),
    add: (values: Partial<T>) => {
      const tempId = `tmp-${++sequence.current}`;
      update((current) => addRow(current, rowId, values, tempId));
    },
    edit: (id: string, field: keyof T & string, value: unknown) =>
      update((current) => setValue(current, rowId, id, field, value)),
    remove: (ids: string[]) => update((current) => toggleDelete(current, rowId, ids)),
    status: (id: string): RowStatus => (draft ? rowStatus(draft, rowId, id) : 'none'),
    getDraft: () => draftRef.current,
    hasChanges: () => (draftRef.current ? isDirty(draftRef.current, rowId) : false),
  };
}
