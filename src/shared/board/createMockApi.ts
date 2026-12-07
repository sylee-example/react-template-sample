import type { BoardApi, RowKey } from './types';

type MockConfig<T, S> = {
  seed: T[];
  rowId: RowKey<T>;
  match: (row: T, search: S) => boolean;
  delay?: number;
  createDefaults?: () => Partial<T>; // 서버가 채우는 값(등록일 등)
};

// 메모리 배열을 사용하는 mock API. 실제 API로 바꿀 때는 BoardApi 구현만 교체한다.
export function createMockApi<T extends object, S>({
  seed,
  rowId,
  match,
  delay = 300,
  createDefaults,
}: MockConfig<T, S>): BoardApi<T, S> {
  let store = seed.map((row) => ({ ...row }));
  let sequence = 0;
  const wait = () => new Promise((resolve) => setTimeout(resolve, delay));
  const idOf = (row: T) => String(row[rowId]);

  return {
    async list(params) {
      await wait();
      return store.filter((row) => match(row, params)).map((row) => ({ ...row }));
    },
    async save({ created, updated, deleted }) {
      await wait();
      // 오류 처리 확인용: 값이 '실패'인 항목이 있으면 저장 실패
      if ([...created, ...updated].some((row) => Object.values(row).includes('실패'))) {
        throw new Error('저장에 실패했습니다.');
      }
      const ids = new Set(store.map(idOf));
      if ([...updated.map(idOf), ...deleted].some((id) => !ids.has(id))) {
        throw new Error('대상 데이터가 없습니다.');
      }
      const changed = new Map(updated.map((row) => [idOf(row), row]));
      const removed = new Set(deleted);
      const added = created.map((row) => ({ ...createDefaults?.(), ...row, [rowId]: `new-${++sequence}` }) as T);
      store = [
        ...added,
        ...store.filter((row) => !removed.has(idOf(row))).map((row) => ({ ...(changed.get(idOf(row)) ?? row) })),
      ];
    },
  };
}
