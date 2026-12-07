import type { ColDef, GridApi, RowClassParams, RowSelectionOptions } from 'ag-grid-community';
import { AgGridReact } from 'ag-grid-react';
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, type Ref } from 'react';
import './agGridSetup';
import './board.css';
import { toColDefs } from './columns';
import { excelStyles } from './excelStyles';
import type { BoardColumn, RowKey, RowStatus } from './types';

const SELECTION_COLUMN_ID = 'ag-Grid-SelectionColumn';
const isTest = import.meta.env.MODE === 'test';
// render마다 새 객체를 넘기면 grid가 컬럼을 다시 구성하므로 상수로 둠
const DEFAULT_COL_DEF: ColDef = { sortable: true, cellDataType: false, resizable: true, flex: 1, minWidth: 120 };
const ROW_SELECTION: RowSelectionOptions = { mode: 'multiRow', selectAll: 'filtered' };

export type DataGridHandle = {
  stopEditing: () => void;
  getSelectedIds: () => string[];
  exportExcel: (fileName: string) => void;
};

type DataGridProps<T> = {
  rows: T[]; // 내용이 바뀔 때만 새 배열이어야 함
  columns: BoardColumn<T>[];
  rowId: RowKey<T>;
  editing: boolean; // 편집 모드. 정렬, 필터가 해제되고 잠김
  saving?: boolean; // 저장 중에는 cell 수정 불가
  singleClickEdit?: boolean; // 편집 모드에서 한 번 클릭으로 입력 시작 (기본: double click)
  loading: boolean;
  rowStatus?: (id: string) => RowStatus;
  errors?: ReadonlyMap<string, string>; // key: `${id}:${field}`
  onEdit?: (id: string, field: keyof T & string, value: unknown) => void;
  onSelectionChange: (ids: string[]) => void;
  ref: Ref<DataGridHandle>;
};

// 필터를 통과해 화면에 보이는 선택 행만 반환
function visibleSelectedIds<T>(api: GridApi<T>): string[] {
  const ids: string[] = [];
  api.forEachNodeAfterFilter((node) => {
    if (node.isSelected() && node.id) ids.push(node.id);
  });
  return ids;
}

export function DataGrid<T>({
  rows,
  columns,
  rowId,
  editing,
  saving,
  singleClickEdit = false,
  loading,
  rowStatus,
  errors,
  onEdit,
  onSelectionChange,
  ref,
}: DataGridProps<T>) {
  const gridRef = useRef<AgGridReact<T>>(null);
  // AG Grid callback은 자식 effect에서 실행되므로 render 시점에 최신값을 담아 둠
  const stateRef = useRef({ rowStatus, errors, onEdit });
  stateRef.current = { rowStatus, errors, onEdit };
  const previousRef = useRef(new Map<string, { status: RowStatus; data: T }>());

  const statusOf = (id: string | undefined): RowStatus =>
    (id && stateRef.current.rowStatus?.(id)) || 'none';

  const columnDefs = useMemo(
    () =>
      toColDefs(columns, editing, (data) => statusOf(String(data[rowId])) === 'deleted', saving).map(
        (colDef): ColDef<T> => {
          const errorOf = (data: T | undefined) =>
            data ? stateRef.current.errors?.get(`${String(data[rowId])}:${colDef.field}`) : undefined;
          return {
            ...colDef,
            // 화면에서 준 규칙과 tooltip은 유지하고 오류 표시를 더함
            cellClassRules: { ...colDef.cellClassRules, 'board-cell-error': ({ data }) => !!errorOf(data) },
            tooltipField: undefined,
            tooltipValueGetter: (params) =>
              errorOf(params.data) ??
              colDef.tooltipValueGetter?.(params) ??
              (colDef.tooltipField ? params.data?.[colDef.tooltipField as unknown as keyof T] : undefined),
            // grid의 data는 직접 바꾸지 않고 변경만 알림.
            // grid event는 비동기라 저장 직전 값이 빠지므로 동기 호출되는 valueSetter를 사용
            valueSetter: ({ node, newValue }) => {
              if (node?.id) stateRef.current.onEdit?.(node.id, String(colDef.field) as keyof T & string, newValue);
              return false;
            },
          };
        },
      ),
    [columns, editing, saving, rowId],
  );

  const rowClassRules = useMemo(
    () =>
      Object.fromEntries(
        (['created', 'updated', 'deleted'] as const).map((status) => [
          `board-row-${status}`,
          ({ node }: RowClassParams<T>) => statusOf(node.id) === status,
        ]),
      ),
    [],
  );

  // 데이터가 바뀐 행은 grid가 스스로 다시 그림.
  // 데이터는 그대로이고 상태만 바뀐 행(삭제 표시)만 직접 다시 그려 입력 중인 editor를 보존
  useEffect(() => {
    const api = gridRef.current?.api;
    if (!api) return;
    const previous = previousRef.current;
    const next = new Map<string, { status: RowStatus; data: T }>();
    const stale: Parameters<GridApi<T>['redrawRows']>[0] = { rowNodes: [] };
    api.forEachNode((node) => {
      if (!node.id || !node.data) return;
      const current = { status: statusOf(node.id), data: node.data };
      const before = previous.get(node.id);
      if (before && before.data === current.data && before.status !== current.status) stale.rowNodes!.push(node);
      next.set(node.id, current);
    });
    previousRef.current = next;
    if (stale.rowNodes!.length) api.redrawRows(stale);
  }, [rows, rowStatus]);

  useEffect(() => {
    gridRef.current?.api?.refreshCells({ force: true });
  }, [errors]);

  // 편집 모드에 들어가면 걸려 있던 정렬, 필터를 해제.
  // 컬럼 설정이 바뀌기 전에 실행되도록 layout effect 사용
  useLayoutEffect(() => {
    const api = gridRef.current?.api;
    if (!editing || !api) return;
    api.setFilterModel(null);
    api.applyColumnState({ defaultState: { sort: null } });
  }, [editing]);

  useImperativeHandle(
    ref,
    () => ({
      stopEditing: () => gridRef.current?.api.stopEditing(),
      getSelectedIds: () => (gridRef.current ? visibleSelectedIds(gridRef.current.api) : []),
      exportExcel: (fileName) => {
        const api = gridRef.current?.api;
        api?.exportDataAsExcel({
          fileName,
          columnKeys: api.getAllDisplayedColumns().filter((column) => column.getColId() !== SELECTION_COLUMN_ID),
        });
      },
    }),
    [],
  );

  const notifySelection = ({ api }: { api: GridApi<T> }) => onSelectionChange(visibleSelectedIds(api));

  return (
    <div className='h-full w-full'>
      <AgGridReact<T>
        ref={gridRef}
        rowData={rows}
        columnDefs={columnDefs}
        defaultColDef={DEFAULT_COL_DEF as ColDef<T>}
        getRowId={({ data }) => String(data[rowId])}
        loading={loading}
        stopEditingWhenCellsLoseFocus
        singleClickEdit={singleClickEdit}
        rowSelection={ROW_SELECTION}
        onSelectionChanged={notifySelection}
        onFilterChanged={notifySelection}
        onRowDataUpdated={notifySelection}
        rowClassRules={rowClassRules}
        excelStyles={excelStyles}
        tooltipShowDelay={200}
        suppressColumnVirtualisation={isTest}
        suppressRowVirtualisation={isTest}
      />
    </div>
  );
}
