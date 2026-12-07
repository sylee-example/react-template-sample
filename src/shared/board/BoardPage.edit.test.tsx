import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lastGridApi } from '../../test/grid';
import { renderBoard } from '../../test/renderBoard';
import { BoardPage } from './BoardPage';
import { createMockApi } from './createMockApi';
import type { BoardApi, BoardColumn } from './types';

type R = { id: string; name: string };
type S = { name?: string };

const CONFIRM = '저장하지 않은 변경 내용이 있습니다. 계속하시겠습니까?';
const columns: BoardColumn<R>[] = [{ field: 'name', headerName: '이름', required: true }];

const makeApi = (delay = 0) =>
  createMockApi<R, S>({
    seed: [
      { id: '1', name: 'kim' },
      { id: '2', name: 'lee' },
    ],
    rowId: 'id',
    delay,
    match: (r, s) => !s.name || r.name.includes(s.name),
  });

async function setup(api: BoardApi<R, S> = makeApi(), singleClickEdit?: boolean) {
  const view = renderBoard(
    <BoardPage<R, S>
      title='테스트'
      queryKey='test'
      api={api}
      searchFields={[{ name: 'name', label: '검색 이름', type: 'input' }]}
      columns={columns}
      rowId='id'
      editMode='grid'
      newRow={() => ({ name: '' })}
      singleClickEdit={singleClickEdit}
    />,
  );
  await screen.findByRole('gridcell', { name: 'lee' });
  return { ...view, user: userEvent.setup() };
}

const button = (name: string) => screen.getByRole('button', { name: new RegExp(`${name}$`) });
const setCell = (id: string, value: string) =>
  act(() => {
    lastGridApi<R>().getRowNode(id)!.setDataValue('name', value);
  });
const cell = (name: string) => screen.queryByRole('gridcell', { name });
// 지연 있는 mock은 저장 후 재조회까지 기다려야 함
const viewMode = () => screen.findByRole('button', { name: '수정' }, { timeout: 5000 });

it('수정, 추가, 삭제를 한 번에 저장하고 조회 모드로 돌아간다', async () => {
  const api = makeApi();
  const save = vi.spyOn(api, 'save');
  const { user } = await setup(api);

  await user.click(button('수정'));
  setCell('1', 'kim2');
  await user.click(button('행추가'));
  setCell('tmp-1', 'park');
  act(() => lastGridApi<R>().getRowNode('2')!.setSelected(true));
  await user.click(button('삭제'));
  await user.click(button('저장'));

  await screen.findByRole('button', { name: '수정' });
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledWith({
    created: [{ name: 'park' }],
    updated: [{ id: '1', name: 'kim2' }],
    deleted: ['2'],
  });
  expect(await screen.findByRole('gridcell', { name: 'park' })).toBeInTheDocument();
  expect(cell('lee')).not.toBeInTheDocument();
});

it('입력 중인 값을 확정하지 않고 [저장]해도 전송한다', async () => {
  const api = makeApi();
  const save = vi.spyOn(api, 'save');
  const { user } = await setup(api);

  await user.click(button('수정'));
  act(() => lastGridApi<R>().startEditingCell({ rowIndex: 0, colKey: 'name' }));
  const input = await screen.findByDisplayValue('kim');
  await user.clear(input);
  await user.type(input, '새이름');
  await user.click(button('저장'));

  await vi.waitFor(() => expect(save).toHaveBeenCalled());
  expect(save.mock.calls[0][0].updated).toEqual([{ id: '1', name: '새이름' }]);
});

it('검증 오류면 전송하지 않는다', async () => {
  const api = makeApi();
  const save = vi.spyOn(api, 'save');
  const { user } = await setup(api);

  await user.click(button('수정'));
  setCell('1', '');
  await user.click(button('저장'));

  expect(await screen.findByText('이름은(는) 필수입니다.')).toBeInTheDocument();
  expect(save).not.toHaveBeenCalled();
  expect(button('저장')).toBeInTheDocument();
});

it('저장 실패 시 편집 내용을 유지한다', async () => {
  const { user } = await setup();

  await user.click(button('수정'));
  setCell('1', '실패');
  await user.click(button('저장'));

  expect(await screen.findByText('저장에 실패했습니다.')).toBeInTheDocument();
  expect(button('저장')).toBeInTheDocument();
  expect(cell('실패')).toBeInTheDocument();
});

it('[저장] 연속 클릭에도 한 번만 전송한다', async () => {
  const api = makeApi(50);
  const save = vi.spyOn(api, 'save');
  const { user } = await setup(api);

  await user.click(button('수정'));
  setCell('1', 'kim2');
  const saveButton = button('저장');
  act(() => {
    fireEvent.click(saveButton);
    fireEvent.click(saveButton);
  });

  await viewMode();
  expect(save).toHaveBeenCalledTimes(1);
});

it('편집 중 재조회돼도 편집 값이 유지된다', async () => {
  const api = makeApi();
  const { user, queryClient } = await setup(api);

  await user.click(button('수정'));
  setCell('1', '편집값');
  await api.save({ created: [], updated: [{ id: '1', name: '서버값' }], deleted: [] });
  await act(() => queryClient.invalidateQueries());

  expect(cell('편집값')).toBeInTheDocument();
  expect(cell('서버값')).not.toBeInTheDocument();
});

it('변경이 있으면 [조회] 전에 확인한다', async () => {
  const api = makeApi();
  const list = vi.spyOn(api, 'list');
  const { user } = await setup(api);

  await user.click(button('수정'));
  setCell('1', '편집값');
  await user.click(button('조회'));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getAllByText(CONFIRM).length).toBeGreaterThan(0); // antd는 제목을 두 번 렌더링
  await user.click(within(dialog).getByRole('button', { name: '취소' }));

  expect(list).toHaveBeenCalledTimes(1);
  expect(cell('편집값')).toBeInTheDocument();
});

it('변경이 있으면 화면 이동 전에 확인한다', async () => {
  const { user, router } = await setup();

  await user.click(button('수정'));
  setCell('1', '편집값');
  act(() => {
    void router.navigate({ to: '/other' } as never);
  });
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: '확인' }));

  expect(await screen.findByText('다른 화면')).toBeInTheDocument();
});

it('뒤로 가기 등으로 검색 조건이 바뀌면 확인 후 편집을 버린다', async () => {
  const { user, router } = await setup();

  await user.click(button('수정'));
  setCell('1', '편집값');
  act(() => {
    void router.navigate({ to: '/', search: { name: 'kim' } as never });
  });
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: '확인' }));

  expect(await screen.findByRole('gridcell', { name: 'kim' })).toBeInTheDocument();
  expect(button('수정')).toBeInTheDocument();
});

it('저장 중에는 편집할 수 없다', async () => {
  const { user } = await setup(makeApi(100));

  await user.click(button('수정'));
  setCell('1', 'kim2');
  await user.click(button('저장'));

  expect(button('행추가')).toBeDisabled();
  expect(button('취소')).toBeDisabled();
  act(() => lastGridApi<R>().startEditingCell({ rowIndex: 0, colKey: 'name' }));
  expect(screen.queryByDisplayValue('kim2')).not.toBeInTheDocument();
  await viewMode();
});

const sortable = () => lastGridApi<R>().getColumn('name')!.isSortable();
const filterable = () => lastGridApi<R>().getColumn('name')!.isFilterAllowed();
const rowNames = () => {
  const names: string[] = [];
  lastGridApi<R>().forEachNodeAfterFilterAndSort((node) => names.push(node.data!.name));
  return names;
};

it('편집 모드에서는 걸려 있던 정렬, 필터를 해제하고 잠근다', async () => {
  const { user } = await setup();
  await act(async () => {
    lastGridApi<R>().applyColumnState({ state: [{ colId: 'name', sort: 'desc' }] });
    await lastGridApi<R>().setColumnFilterModel('name', { filterType: 'text', type: 'equals', filter: 'kim' });
    lastGridApi<R>().onFilterChanged();
  });
  expect(rowNames()).toEqual(['kim']);

  await user.click(button('수정'));

  await vi.waitFor(() => expect(rowNames()).toEqual(['kim', 'lee']));
  expect(sortable()).toBe(false);
  expect(filterable()).toBe(false);
  await user.click(screen.getByRole('columnheader', { name: /이름/ }));
  expect(rowNames()).toEqual(['kim', 'lee']);

  await user.click(button('취소'));
  await vi.waitFor(() => expect(sortable()).toBe(true));
  expect(filterable()).toBe(true);
});

it('저장 중에도 정렬, 필터는 잠겨 있다', async () => {
  const { user } = await setup(makeApi(100));

  await user.click(button('수정'));
  setCell('1', 'kim2');
  await user.click(button('저장'));

  expect(sortable()).toBe(false);
  expect(filterable()).toBe(false);
  await viewMode();
});

it('singleClickEdit이면 한 번 클릭으로 입력을 시작한다', async () => {
  const { user } = await setup(makeApi(), true);
  await user.click(cell('kim')!);
  expect(screen.queryByDisplayValue('kim')).not.toBeInTheDocument(); // 조회 모드에서는 수정 불가

  await user.click(button('수정'));
  await user.click(cell('kim')!);
  expect(await screen.findByDisplayValue('kim')).toBeInTheDocument();
});

it('기본값은 한 번 클릭으로 입력을 시작하지 않는다', async () => {
  const { user } = await setup();
  await user.click(button('수정'));
  await user.click(cell('kim')!);
  expect(screen.queryByDisplayValue('kim')).not.toBeInTheDocument();
  await user.dblClick(cell('kim')!);
  expect(await screen.findByDisplayValue('kim')).toBeInTheDocument();
});
