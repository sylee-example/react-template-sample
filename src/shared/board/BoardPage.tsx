import { useNavigate, useSearch } from '@tanstack/react-router';
import { Card } from 'antd';
import dayjs from 'dayjs';
import { useRef, useState, type ReactNode } from 'react';
import { DataGrid, type DataGridHandle } from './DataGrid';
import { defaultValues, parseSearch, toSearch } from './fieldValues';
import { GridToolbar, type ToolbarAction } from './GridToolbar';
import { SearchForm } from './SearchForm';
import type { BoardApi, BoardColumn, Field, RowKey, SearchValues } from './types';
import { useBoardQuery } from './useBoardQuery';

export type PopupProps<T> = {
  mode: 'create' | 'edit';
  row?: T;
  saving: boolean;
  onSubmit: (values: Partial<T>) => void;
  onClose: () => void;
};

export type BoardPageProps<T, S> = {
  title: string; // 엑셀 파일명에 사용
  queryKey: string;
  api: BoardApi<T, S>;
  searchFields: Field[];
  columns: BoardColumn<T>[]; // 컴포넌트 밖 상수 또는 useMemo로 전달
  rowId: RowKey<T>;
  toolbarExtra?: (selected: T[]) => ReactNode;
} & (
  | { editMode: 'grid'; newRow: () => Partial<T> }
  | { editMode: 'popup'; popupFields: Field[]; renderPopup?: (props: PopupProps<T>) => ReactNode }
);

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, index) => id === b[index]);

export function BoardPage<T, S>(props: BoardPageProps<T, S>) {
  const { title, queryKey, api, searchFields, columns, rowId, toolbarExtra } = props;
  const navigate = useNavigate();
  const search = parseSearch(searchFields, useSearch({ strict: false }) as Record<string, unknown>);
  const board = useBoardQuery(queryKey, api, search as S);
  const gridRef = useRef<DataGridHandle>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const goSearch = (values: SearchValues) => {
    const next = toSearch(searchFields, values);
    // 조건이 같으면 URL이 바뀌지 않으므로 직접 다시 조회
    if (JSON.stringify(parseSearch(searchFields, next)) === JSON.stringify(search)) board.refetch();
    else void navigate({ to: '.', search: next as never });
  };

  const selected = board.rows.filter((row) => selectedIds.includes(String(row[rowId])));

  const actions: ToolbarAction[] = [
    { label: '엑셀', onClick: () => gridRef.current?.exportExcel(`${title}_${dayjs().format('YYYYMMDD')}.xlsx`) },
  ];

  return (
    <div className='flex h-full min-h-0 flex-col gap-3'>
      <Card size='small'>
        <SearchForm
          fields={searchFields}
          values={search}
          onSearch={goSearch}
          onReset={() => goSearch(defaultValues(searchFields))}
        />
      </Card>
      <GridToolbar actions={actions} extra={toolbarExtra?.(selected)} />
      <div className='min-h-[320px] flex-1'>
        <DataGrid<T>
          ref={gridRef}
          rows={board.rows}
          columns={columns}
          rowId={rowId}
          editing={false}
          loading={board.loading}
          onSelectionChange={(ids) => setSelectedIds((previous) => (sameIds(previous, ids) ? previous : ids))}
        />
      </div>
    </div>
  );
}
