import { createMockApi } from './createMockApi';

type R = { id: string; name: string };
const make = () =>
  createMockApi<R, { name?: string }>({
    seed: [{ id: '1', name: 'a' }],
    rowId: 'id',
    delay: 0,
    match: (r, s) => !s.name || r.name.includes(s.name),
  });

it('생성 시 ID를 부여하고 반환값 수정이 저장소에 영향 없다', async () => {
  const api = make();
  await api.save({ created: [{ name: 'b' }], updated: [], deleted: [] });
  const rows = await api.list({});
  expect(rows).toHaveLength(2);
  expect(new Set(rows.map((r) => r.id)).size).toBe(2);
  rows[0].name = 'changed';
  expect((await api.list({})).some((r) => r.name === 'changed')).toBe(false);
});

it('없는 ID가 섞이면 아무것도 반영하지 않는다', async () => {
  const api = make();
  await expect(api.save({ created: [{ name: 'b' }], updated: [], deleted: ['999'] })).rejects.toThrow();
  expect(await api.list({})).toHaveLength(1);
});

it("값이 '실패'이면 저장에 실패한다", async () => {
  const api = make();
  await expect(api.save({ created: [{ name: '실패' }], updated: [], deleted: [] })).rejects.toThrow(
    '저장에 실패했습니다.',
  );
});

it('createDefaults로 서버가 채우는 값을 흉내 낸다', async () => {
  const api = createMockApi<R, object>({ seed: [], rowId: 'id', delay: 0, match: () => true, createDefaults: () => ({ name: '기본' }) });
  await api.save({ created: [{}], updated: [], deleted: [] });
  expect((await api.list({}))[0].name).toBe('기본');
});
