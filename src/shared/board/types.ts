import type { ColDef } from 'ag-grid-community';

export type Option = { label: string; value: string };
export type FieldType = 'input' | 'number' | 'select' | 'date' | 'dateRange';

// 검색 영역과 팝업이 함께 쓰는 입력 항목 정의
export type Field = {
  name: string;
  label: string;
  type: FieldType;
  options?: Option[];
  required?: boolean;
  defaultValue?: string | number | [string, string];
};

export type SearchValues = Record<string, string | number | string[] | undefined>;

export type Changes<T> = { created: Partial<T>[]; updated: T[]; deleted: string[] };

export interface BoardApi<T, S> {
  list(params: S): Promise<T[]>; // 검색 결과 전체
  save(changes: Changes<T>): Promise<void>; // 전부 성공하거나 전부 실패
}

// valueSetter는 편집 내용을 수집하는 데 사용하므로 화면에서 지정할 수 없음
export type BoardColumn<T> = Omit<ColDef<T>, 'valueSetter'> & {
  field: keyof T & string;
  kind?: 'text' | 'number' | 'date' | 'select'; // 기본 'text'
  options?: Option[];
  required?: boolean;
  validate?: (value: unknown, row: T) => string | undefined;
};

export type RowKey<T> = keyof T & string; // 값은 string이어야 함
export type RowStatus = 'none' | 'created' | 'updated' | 'deleted';
