import { createMockApi } from '../../shared/board/createMockApi';

export type Notice = {
  id: string;
  title: string;
  category: 'NOTICE' | 'EVENT';
  content: string;
  createdAt: string;
};

export type NoticeSearch = { title?: string; category?: string };

const seed: Notice[] = Array.from({ length: 20 }, (_, index) => ({
  id: String(index + 1),
  title: `${index % 3 === 0 ? '이벤트' : '공지'} 안내 ${index + 1}`,
  category: index % 3 === 0 ? 'EVENT' : 'NOTICE',
  content: `${index + 1}번 게시글 내용입니다.`,
  createdAt: `2026-11-${String((index % 28) + 1).padStart(2, '0')}`,
}));

export const noticeApi = createMockApi<Notice, NoticeSearch>({
  seed,
  rowId: 'id',
  createDefaults: () => ({ createdAt: new Date().toLocaleDateString('sv-SE') }), // YYYY-MM-DD
  match: (notice, { title, category }) =>
    (!title || notice.title.includes(title)) && (!category || notice.category === category),
});
