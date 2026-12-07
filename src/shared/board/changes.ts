import type { BoardColumn, Changes, RowKey, RowStatus } from './types';

export type Draft<T> = {
  rows: T[];
  original: ReadonlyMap<string, T>;
  created: ReadonlySet<string>;
  deleted: ReadonlySet<string>;
};

export type CellError = { id: string; field: string; message: string };

const idOf = <T>(row: T, rowId: RowKey<T>) => String(row[rowId]);

// 행마다 상태를 물으므로 rows 배열별로 ID 색인을 한 번만 생성
const indexCache = new WeakMap<object, Map<string, unknown>>();

function findRow<T>(rows: T[], rowId: RowKey<T>, id: string): T | undefined {
  let index = indexCache.get(rows);
  if (!index) {
    index = new Map(rows.map((row) => [idOf(row, rowId), row]));
    indexCache.set(rows, index);
  }
  return index.get(id) as T | undefined;
}

export function startDraft<T>(rows: T[], rowId: RowKey<T>): Draft<T> {
  return {
    rows,
    original: new Map(rows.map((row) => [idOf(row, rowId), row])),
    created: new Set(),
    deleted: new Set(),
  };
}

export function addRow<T>(draft: Draft<T>, rowId: RowKey<T>, values: Partial<T>, tempId: string): Draft<T> {
  const row = { ...values, [rowId]: tempId } as T;
  return { ...draft, rows: [row, ...draft.rows], created: new Set(draft.created).add(tempId) };
}

export function setValue<T>(
  draft: Draft<T>,
  rowId: RowKey<T>,
  id: string,
  field: keyof T & string,
  value: unknown,
): Draft<T> {
  return {
    ...draft,
    rows: draft.rows.map((row) => (idOf(row, rowId) === id ? { ...row, [field]: value } : row)),
  };
}

export function toggleDelete<T>(draft: Draft<T>, rowId: RowKey<T>, ids: string[]): Draft<T> {
  const created = new Set(draft.created);
  const deleted = new Set(draft.deleted);
  const removed = new Set<string>();
  // 선택이 모두 삭제 표시일 때만 해제하고, 하나라도 아니면 모두 삭제 표시
  const unmark = ids.every((id) => deleted.has(id));
  ids.forEach((id) => {
    if (created.delete(id)) removed.add(id);
    else if (unmark) deleted.delete(id);
    else deleted.add(id);
  });
  return { ...draft, rows: draft.rows.filter((row) => !removed.has(idOf(row, rowId))), created, deleted };
}

function isChanged<T>(row: T, original: T): boolean {
  const keys = new Set([...Object.keys(row as object), ...Object.keys(original as object)]) as Set<keyof T>;
  return [...keys].some((key) => !Object.is(row[key], original[key]));
}

export function rowStatus<T>(draft: Draft<T>, rowId: RowKey<T>, id: string): RowStatus {
  if (draft.created.has(id)) return 'created';
  if (draft.deleted.has(id)) return 'deleted';
  const row = findRow(draft.rows, rowId, id);
  const original = draft.original.get(id);
  return row && original && isChanged(row, original) ? 'updated' : 'none';
}

export function toChanges<T>(draft: Draft<T>, rowId: RowKey<T>): Changes<T> {
  const changes: Changes<T> = { created: [], updated: [], deleted: [...draft.deleted] };
  draft.rows.forEach((row) => {
    const id = idOf(row, rowId);
    if (draft.created.has(id)) {
      const values: Partial<T> = { ...row };
      delete values[rowId]; // 신규 행의 ID는 서버가 부여
      changes.created.push(values);
      return;
    }
    const original = draft.original.get(id);
    if (!draft.deleted.has(id) && original && isChanged(row, original)) changes.updated.push(row);
  });
  return changes;
}

export function isDirty<T>(draft: Draft<T>, rowId: RowKey<T>): boolean {
  const { created, updated, deleted } = toChanges(draft, rowId);
  return created.length + updated.length + deleted.length > 0;
}

const isEmpty = (value: unknown) => value === undefined || value === null || String(value).trim() === '';

export function validateDraft<T>(draft: Draft<T>, rowId: RowKey<T>, columns: BoardColumn<T>[]): CellError[] {
  return draft.rows.flatMap((row) => {
    const id = idOf(row, rowId);
    const status = rowStatus(draft, rowId, id);
    if (status !== 'created' && status !== 'updated') return [];
    return columns.flatMap((column) => {
      const value = row[column.field];
      const message =
        column.required && isEmpty(value)
          ? `${column.headerName ?? column.field}은(는) 필수입니다.`
          : column.validate?.(value, row);
      return message ? [{ id, field: column.field, message }] : [];
    });
  });
}
