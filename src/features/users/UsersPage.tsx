import dayjs from 'dayjs';
import { BoardPage } from '../../shared/board/BoardPage';
import type { BoardColumn, Field, Option } from '../../shared/board/types';
import { userApi, type User, type UserSearch } from './userApi';

const statusOptions: Option[] = [
  { label: '활성', value: 'ACTIVE' },
  { label: '비활성', value: 'INACTIVE' },
];

const searchFields: Field[] = [
  { name: 'name', label: '이름', type: 'input' },
  { name: 'status', label: '상태', type: 'select', options: statusOptions },
  { name: 'joinedAt', label: '가입일', type: 'dateRange' },
];

const columns: BoardColumn<User>[] = [
  { field: 'id', headerName: 'ID', editable: false },
  { field: 'name', headerName: '이름', required: true },
  {
    field: 'email',
    headerName: '이메일',
    required: true,
    minWidth: 200,
    validate: (value) => (String(value).includes('@') ? undefined : '이메일 형식이 아닙니다.'),
  },
  { field: 'status', headerName: '상태', kind: 'select', options: statusOptions },
  { field: 'age', headerName: '나이', kind: 'number' },
  { field: 'joinedAt', headerName: '가입일', kind: 'date' },
];

const newUser = (): Partial<User> => ({
  name: '',
  email: '',
  status: 'ACTIVE',
  age: 20,
  joinedAt: dayjs().format('YYYY-MM-DD'),
});

export function UsersPage() {
  return (
    <BoardPage<User, UserSearch>
      title='사용자 관리'
      queryKey='users'
      api={userApi}
      searchFields={searchFields}
      columns={columns}
      rowId='id'
      editMode='grid'
      newRow={newUser}
      singleClickEdit
    />
  );
}
