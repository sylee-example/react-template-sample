import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderBoard } from '../../test/renderBoard';
import { BoardPage } from './BoardPage';
import { createMockApi } from './createMockApi';
import type { BoardApi } from './types';

type R = { id: string; name: string };
type S = { name?: string };

const makeApi = () =>
  createMockApi<R, S>({
    seed: [
      { id: '1', name: 'kim' },
      { id: '2', name: 'lee' },
    ],
    rowId: 'id',
    delay: 0,
    match: (r, s) => !s.name || r.name.includes(s.name),
  });

const TestBoard = ({ api }: { api: BoardApi<R, S> }) => (
  <BoardPage<R, S>
    title='테스트'
    queryKey='test'
    api={api}
    searchFields={[{ name: 'name', label: '검색 이름', type: 'input' }]}
    columns={[{ field: 'name', headerName: '이름' }]}
    rowId='id'
    editMode='grid'
    newRow={() => ({ name: '' })}
  />
);

it('진입 시 URL 조건으로 조회한다', async () => {
  const api = makeApi();
  const list = vi.spyOn(api, 'list');
  renderBoard(<TestBoard api={api} />, '/?name=kim');
  expect(await screen.findByRole('gridcell', { name: 'kim' })).toBeInTheDocument();
  expect(screen.queryByRole('gridcell', { name: 'lee' })).not.toBeInTheDocument();
  expect(list).toHaveBeenCalledWith({ name: 'kim' });
});

it('같은 조건으로 [조회]하면 다시 조회한다', async () => {
  const api = makeApi();
  const list = vi.spyOn(api, 'list');
  renderBoard(<TestBoard api={api} />);
  await screen.findByRole('gridcell', { name: 'lee' });
  await userEvent.click(screen.getByRole('button', { name: '조회' }));
  await vi.waitFor(() => expect(list).toHaveBeenCalledTimes(2));
});

it('다른 조건으로 [조회]하면 URL에 담아 조회한다', async () => {
  const api = makeApi();
  const { router } = renderBoard(<TestBoard api={api} />);
  await screen.findByRole('gridcell', { name: 'lee' });
  await userEvent.type(screen.getByLabelText('검색 이름'), 'kim{Enter}');
  await vi.waitFor(() => expect(screen.queryByRole('gridcell', { name: 'lee' })).not.toBeInTheDocument());
  expect(router.state.location.search).toEqual({ name: 'kim' });
});

it('조회 실패 시 오류 메시지를 보여준다', async () => {
  const api = makeApi();
  vi.spyOn(api, 'list').mockRejectedValue(new Error('조회에 실패했습니다.'));
  renderBoard(<TestBoard api={api} />);
  expect(await screen.findByText('조회에 실패했습니다.')).toBeInTheDocument();
});
