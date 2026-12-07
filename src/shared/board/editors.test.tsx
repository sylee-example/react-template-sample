import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CustomCellEditorProps } from 'ag-grid-react';
import { createRef } from 'react';
import { lastGridApi } from '../../test/grid';
import { DataGrid, type DataGridHandle } from './DataGrid';
import type { BoardColumn } from './types';

type R = { id: string; name: string; status: string };
const options = [
  { label: '활성', value: 'ACTIVE' },
  { label: '비활성', value: 'INACTIVE' },
];

async function renderEditing(columns: BoardColumn<R>[]) {
  const onEdit = vi.fn();
  render(
    <DataGrid<R>
      ref={createRef<DataGridHandle>()}
      rows={[{ id: '1', name: 'kim', status: 'ACTIVE' }]}
      columns={columns}
      rowId='id'
      editing
      loading={false}
      onEdit={onEdit}
      onSelectionChange={() => {}}
    />,
  );
  await screen.findAllByRole('gridcell');
  const start = (colKey: string) => act(() => lastGridApi<R>().startEditingCell({ rowIndex: 0, colKey }));
  return { onEdit, start, user: userEvent.setup() };
}

it('문자 컬럼은 antd Input으로 입력하고 값을 전달한다', async () => {
  const { onEdit, start, user } = await renderEditing([{ field: 'name' }]);
  start('name');
  const input = await screen.findByDisplayValue('kim');
  expect(input).toHaveClass('ant-input');
  await user.clear(input);
  await user.type(input, 'lee');
  act(() => lastGridApi<R>().stopEditing());
  expect(onEdit).toHaveBeenCalledWith('1', 'name', 'lee');
});

it('select 컬럼은 antd Select 목록에서 고르면 값을 전달하고 편집을 끝낸다', async () => {
  const { onEdit, start, user } = await renderEditing([{ field: 'status', kind: 'select', options }]);
  start('status');
  const option = await screen.findByTitle('비활성');
  // 이 class가 없으면 grid가 목록 클릭을 바깥 클릭으로 보고 편집을 끝냄
  expect(option.closest('.ag-custom-component-popup')).not.toBeNull();
  await user.click(option);
  expect(onEdit).toHaveBeenCalledWith('1', 'status', 'INACTIVE');
  expect(lastGridApi<R>().getEditingCells()).toHaveLength(0);
});

function MyEditor({ value, onValueChange, suffix }: CustomCellEditorProps<R, string> & { suffix: string }) {
  return <button onClick={() => onValueChange(`${value}${suffix}`)}>내 editor</button>;
}

it('화면에서 만든 editor를 cellEditor로 바꿔 끼울 수 있다', async () => {
  const { onEdit, start, user } = await renderEditing([
    { field: 'name', cellEditor: MyEditor, cellEditorParams: { suffix: '!' } },
  ]);
  start('name');
  await user.click(await screen.findByRole('button', { name: '내 editor' }));
  act(() => lastGridApi<R>().stopEditing());
  expect(onEdit).toHaveBeenCalledWith('1', 'name', 'kim!');
});
