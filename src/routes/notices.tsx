import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/notices')({
  component: () => <div>공지사항 화면 준비 중</div>,
});
