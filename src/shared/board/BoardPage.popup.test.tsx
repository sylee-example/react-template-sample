import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from 'antd';
import { lastGridApi } from '../../test/grid';
import { renderBoard } from '../../test/renderBoard';
import { BoardPage, type PopupProps } from './BoardPage';
import { createMockApi } from './createMockApi';
import type { BoardColumn, Field } from './types';

type R = { id: string; name: string; memo: string };

const columns: BoardColumn<R>[] = [
  { field: 'name', headerName: '이름' },
  { field: 'memo', headerName: '메모' },
];
const popupFields: Field[] = [
  { name: 'name', label: '입력 이름', type: 'input', required: true },
  { name: 'memo', label: '입력 메모', type: 'input' },
];

async function setup(renderPopup?: (props: PopupProps<R>) => React.ReactNode) {
  const api = createMockApi<R, object>({
    seed: [
      { id: '1', name: 'kim', memo: 'm1' },
      { id: '2', name: 'lee', memo: 'm2' },
    ],
    rowId: 'id',
    delay: 0,
    match: () => true,
  });
  const save = vi.spyOn(api, 'save');
  renderBoard(
    <BoardPage<R, object>
      title='테스트'
      queryKey='test'
      api={api}
      searchFields={[]}
      columns={columns}
      rowId='id'
      editMode='popup'
      popupFields={popupFields}
      renderPopup={renderPopup}
    />,
  );
  await screen.findByRole('gridcell', { name: 'lee' });
  return { save, user: userEvent.setup() };
}

const button = (name: string) => screen.getByRole('button', { name: new RegExp(`${name}$`) });
const select = (id: string) => act(() => lastGridApi<R>().getRowNode(id)!.setSelected(true));

it('[생성] 팝업에서 저장하면 created 1건을 보낸다', async () => {
  const { save, user } = await setup();
  await user.click(button('생성'));
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByLabelText('입력 이름'), 'park');
  await user.click(within(dialog).getByRole('button', { name: '저장' }));

  expect(await screen.findByRole('gridcell', { name: 'park' })).toBeInTheDocument();
  expect(save).toHaveBeenCalledWith({ created: [{ name: 'park', memo: '' }], updated: [], deleted: [] });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('필수값이 비면 save를 호출하지 않는다', async () => {
  const { save, user } = await setup();
  await user.click(button('생성'));
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: '저장' }));

  expect(await within(dialog).findByText('입력 이름은(는) 필수입니다.')).toBeInTheDocument();
  expect(save).not.toHaveBeenCalled();
});

it('저장 실패 시 팝업과 입력값을 유지한다', async () => {
  const { user } = await setup();
  await user.click(button('생성'));
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByLabelText('입력 이름'), '실패');
  await user.click(within(dialog).getByRole('button', { name: '저장' }));

  expect(await screen.findByText('저장에 실패했습니다.')).toBeInTheDocument();
  expect(within(screen.getByRole('dialog')).getByLabelText('입력 이름')).toHaveValue('실패');
});

it('[수정]은 1건 선택일 때만 활성화되고 비운 값도 반영한다', async () => {
  const { save, user } = await setup();
  expect(button('수정')).toBeDisabled();
  select('1');
  await vi.waitFor(() => expect(button('수정')).toBeEnabled());
  select('2');
  await vi.waitFor(() => expect(button('수정')).toBeDisabled());
  act(() => lastGridApi<R>().getRowNode('2')!.setSelected(false));
  await vi.waitFor(() => expect(button('수정')).toBeEnabled());

  await user.click(button('수정'));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByLabelText('입력 이름')).toHaveValue('kim');
  await user.clear(within(dialog).getByLabelText('입력 메모'));
  await user.click(within(dialog).getByRole('button', { name: '저장' }));

  await vi.waitFor(() =>
    expect(save).toHaveBeenCalledWith({ created: [], updated: [{ id: '1', name: 'kim', memo: '' }], deleted: [] }),
  );
});

it('[삭제]는 확인 후 deleted에 선택 ID를 담는다', async () => {
  const { save, user } = await setup();
  select('2');
  await vi.waitFor(() => expect(button('삭제')).toBeEnabled());
  await user.click(button('삭제'));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getAllByText('1건을 삭제하시겠습니까?').length).toBeGreaterThan(0);
  expect(save).not.toHaveBeenCalled();
  await user.click(within(dialog).getByRole('button', { name: '확인' }));

  await vi.waitFor(() => expect(save).toHaveBeenCalledWith({ created: [], updated: [], deleted: ['2'] }));
});

it('renderPopup을 주면 기본 팝업 대신 렌더링한다', async () => {
  const { user } = await setup(({ mode, onClose }) => <Button onClick={onClose}>직접 만든 {mode} 팝업</Button>);
  await user.click(button('생성'));
  await user.click(screen.getByRole('button', { name: '직접 만든 create 팝업' }));
  expect(screen.queryByRole('button', { name: '직접 만든 create 팝업' })).not.toBeInTheDocument();
});

it('검색과 팝업의 필드명이 같아도 input id가 겹치지 않는다', async () => {
  const api = createMockApi<R, object>({ seed: [], rowId: 'id', delay: 0, match: () => true });
  renderBoard(
    <BoardPage<R, object>
      title='테스트'
      queryKey='dup'
      api={api}
      searchFields={[{ name: 'name', label: '검색 이름', type: 'input' }]}
      columns={columns}
      rowId='id'
      editMode='popup'
      popupFields={popupFields}
    />,
  );
  await vi.waitFor(() => expect(button('생성')).toBeEnabled());
  await userEvent.click(button('생성'));
  const dialog = await screen.findByRole('dialog');
  const popupInput = within(dialog).getByRole('textbox', { name: '입력 이름' });
  expect(popupInput.id).not.toBe(screen.getByLabelText('검색 이름').id);
});
