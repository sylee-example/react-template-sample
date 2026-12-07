import { create } from 'zustand';

type AppState = {
  siderCollapsed: boolean;
  user: { name: string };
  toggleSider: () => void;
};

export const useAppStore = create<AppState>()((set) => ({
  siderCollapsed: false,
  user: { name: '홍길동' }, // 로그인 연동 전 mock 사용자
  toggleSider: () => set((state) => ({ siderCollapsed: !state.siderCollapsed })),
}));
