import type { CellClassParams, ColDef, EditableCallbackParams, HeaderClassParams } from 'ag-grid-community';
import type { BoardColumn } from './types';

type ClassValue = string | string[] | null | undefined;

const classList = (value: ClassValue): string[] => (value ? ([] as string[]).concat(value) : []);

// 화면에서 준 class가 kind 기본 class(엑셀 형식, 정렬)를 지우지 않게 합침
function mergeClass<P>(base: ClassValue, custom: ClassValue | ((params: P) => ClassValue)) {
  if (!custom) return base ?? undefined;
  if (typeof custom === 'function') return (params: P) => [...classList(base), ...classList(custom(params))];
  return [...classList(base), ...classList(custom)];
}

function kindDef<T>({ kind = 'text', options = [] }: BoardColumn<T>): ColDef<T> {
  if (kind === 'number') {
    return {
      cellEditor: 'agNumberCellEditor',
      filter: 'agNumberColumnFilter',
      cellClass: ['excelNumber', 'ag-right-aligned-cell'],
      headerClass: 'ag-right-aligned-header',
      valueFormatter: ({ value }) => (typeof value === 'number' ? value.toLocaleString() : ''),
      useValueFormatterForExport: false, // 엑셀에는 숫자 그대로 넣고 표시 형식은 excelNumber가 담당
    };
  }
  if (kind === 'date') {
    return { cellEditor: 'agDateStringCellEditor', filter: 'agTextColumnFilter', cellClass: 'excelDate' };
  }
  if (kind === 'select') {
    const label = (value: unknown) => options.find((option) => option.value === value)?.label ?? String(value ?? '');
    return {
      // 입력을 시작하면 바로 목록이 열려 한 번 클릭 편집에서도 추가 클릭이 필요 없음
      cellEditor: 'agRichSelectCellEditor',
      cellEditorParams: { values: options.map((option) => option.value), formatValue: label },
      filter: 'agSetColumnFilter',
      filterParams: { valueFormatter: ({ value }: { value: unknown }) => label(value) },
      valueFormatter: ({ value }) => label(value),
    };
  }
  return { cellEditor: 'agTextCellEditor', filter: 'agTextColumnFilter', cellClass: 'excelText' };
}

export function toColDefs<T>(
  columns: BoardColumn<T>[],
  editing: boolean,
  isLocked: (data: T) => boolean = () => false,
  saving = false,
): ColDef<T>[] {
  return columns.map((column) => {
    // AG Grid가 모르는 속성은 제거하고 전달
    const { kind: _kind, options: _options, required: _required, validate: _validate, editable, ...colDef } = column;
    const base = kindDef(column);
    return {
      ...base,
      ...(colDef as ColDef<T>),
      cellClass: mergeClass<CellClassParams<T>>(base.cellClass as ClassValue, column.cellClass),
      headerClass: mergeClass<HeaderClassParams<T>>(base.headerClass as ClassValue, column.headerClass),
      // 편집 중에는 값 수정으로 행이 이동하거나 사라지지 않게 정렬, 필터를 잠금
      ...(editing && { sortable: false, filter: false }),
      editable:
        editing && !saving && editable !== false
          ? (params: EditableCallbackParams<T>) =>
              !!params.data && !isLocked(params.data) && (typeof editable === 'function' ? editable(params) : true)
          : false,
    };
  });
}
