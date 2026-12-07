import type { ColDef, EditableCallbackParams } from 'ag-grid-community';
import type { BoardColumn } from './types';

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
      cellEditor: 'agSelectCellEditor',
      cellEditorParams: { values: options.map((option) => option.value) },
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
    return {
      ...kindDef(column),
      ...(colDef as ColDef<T>),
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
