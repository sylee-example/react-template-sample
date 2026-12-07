import { useAppStore } from './useAppStore';

it('메뉴 접힘 상태를 전환한다', () => {
  expect(useAppStore.getState().siderCollapsed).toBe(false);
  useAppStore.getState().toggleSider();
  expect(useAppStore.getState().siderCollapsed).toBe(true);
});
