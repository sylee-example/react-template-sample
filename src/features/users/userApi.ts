import { createMockApi } from '../../shared/board/createMockApi';

export type User = {
  id: string;
  name: string;
  email: string;
  status: 'ACTIVE' | 'INACTIVE';
  age: number;
  joinedAt: string;
};

export type UserSearch = { name?: string; status?: string; joinedAt?: [string, string] };

const names = ['김민준', '이서연', '박지훈', '최수아', '정도윤', '강하은', '조현우', '윤지아', '장예준', '임채원'];
const pad = (value: number) => String(value).padStart(2, '0');

const seed: User[] = Array.from({ length: 50 }, (_, index) => ({
  id: String(index + 1),
  name: `${names[index % names.length]}${Math.floor(index / names.length) + 1}`,
  email: `user${index + 1}@example.com`,
  status: index % 4 === 0 ? 'INACTIVE' : 'ACTIVE',
  age: 22 + (index % 30),
  joinedAt: `2026-${pad((index % 12) + 1)}-${pad((index % 27) + 1)}`,
}));

export const userApi = createMockApi<User, UserSearch>({
  seed,
  rowId: 'id',
  match: (user, { name, status, joinedAt }) =>
    (!name || user.name.includes(name)) &&
    (!status || user.status === status) &&
    (!joinedAt || (user.joinedAt >= joinedAt[0] && user.joinedAt <= joinedAt[1])),
});
