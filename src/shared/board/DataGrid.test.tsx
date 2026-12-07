import { act, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { lastGridApi } from '../../test/grid';
import { DataGrid, type DataGridHandle } from './DataGrid';
import { excelStyles } from './excelStyles';
import type { BoardColumn } from './types';

type R = { id: string; name: string; status: string };

const columns: BoardColumn<R>[] = [
  { field: 'name', headerName: '이름' },
  {
    field: 'status',
    headerName: '상태',
    kind: 'select',
    options: [
      { label: '활성', value: 'ACTIVE' },
      { label: '비활성', value: 'INACTIVE' },
    ],
  },
];
const rows: R[] = [
  { id: '1', name: 'a', status: 'ACTIVE' },
  { id: '2', name: 'b', status: 'INACTIVE' },
];

async function renderGrid() {
  const handle = createRef<DataGridHandle>();
  const onSelectionChange = vi.fn();
  render(
    <DataGrid
      ref={handle}
      rows={rows}
      columns={columns}
      rowId='id'
      editing={false}
      loading={false}
      onSelectionChange={onSelectionChange}
    />,
  );
  await screen.findByText('활성');
  const api = lastGridApi<R>();
  return { handle, api, onSelectionChange };
}

it('select 컬럼은 label을 표시한다', async () => {
  await renderGrid();
  expect(screen.getByText('비활성')).toBeInTheDocument();
});

it('필터로 숨겨진 선택 행은 선택 목록에서 제외한다', async () => {
  const { handle, api, onSelectionChange } = await renderGrid();
  act(() => {
    api.getRowNode('1')!.setSelected(true);
    api.getRowNode('2')!.setSelected(true);
  });
  await act(async () => {
    await api.setColumnFilterModel('name', { filterType: 'text', type: 'equals', filter: 'a' });
    api.onFilterChanged();
  });
  expect(handle.current!.getSelectedIds()).toEqual(['1']);
  await vi.waitFor(() => expect(onSelectionChange).toHaveBeenLastCalledWith(['1']));
});

it('엑셀 스타일 id를 정의한다', () => {
  expect(excelStyles.map((s) => s.id)).toEqual(['header', 'cell', 'excelNumber', 'excelDate', 'excelText']);
});

it('화면에서 준 cellClass, cellClassRules, tooltip을 기본 설정과 함께 적용한다', async () => {
  type P = { id: string; price: number };
  render(
    <DataGrid<P>
      ref={createRef<DataGridHandle>()}
      rows={[{ id: '1', price: -5 }]}
      columns={[
        {
          field: 'price',
          kind: 'number',
          cellClass: 'my-class',
          cellClassRules: { negative: ({ value }) => Number(value) < 0 },
          tooltipValueGetter: () => '내 tooltip',
        },
      ]}
      rowId='id'
      editing={false}
      loading={false}
      onSelectionChange={() => {}}
    />,
  );
  const cell = await screen.findByRole('gridcell', { name: '-5' });
  expect(cell).toHaveClass('excelNumber', 'ag-right-aligned-cell', 'my-class', 'negative');
  const colDef = lastGridApi<P>().getColumn('price')!.getColDef();
  expect(colDef.tooltipValueGetter?.({ data: { id: '1', price: -5 } } as never)).toBe('내 tooltip');
});
