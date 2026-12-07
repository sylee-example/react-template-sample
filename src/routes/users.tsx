import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/users')({
  component: () => <div>사용자 관리 화면 준비 중</div>,
});
