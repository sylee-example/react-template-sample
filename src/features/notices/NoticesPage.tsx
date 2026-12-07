import { BoardPage } from '../../shared/board/BoardPage';
import type { BoardColumn, Field, Option } from '../../shared/board/types';
import { noticeApi, type Notice, type NoticeSearch } from './noticeApi';

const categoryOptions: Option[] = [
  { label: '공지', value: 'NOTICE' },
  { label: '이벤트', value: 'EVENT' },
];

const searchFields: Field[] = [
  { name: 'title', label: '제목', type: 'input' },
  { name: 'category', label: '구분', type: 'select', options: categoryOptions },
];

const popupFields: Field[] = [
  { name: 'category', label: '구분', type: 'select', options: categoryOptions, required: true },
  { name: 'title', label: '제목', type: 'input', required: true },
  { name: 'content', label: '내용', type: 'input' },
];

const columns: BoardColumn<Notice>[] = [
  { field: 'category', headerName: '구분', kind: 'select', options: categoryOptions, flex: 0, width: 120 },
  { field: 'title', headerName: '제목', minWidth: 200 },
  { field: 'content', headerName: '내용', minWidth: 240, flex: 2 },
  { field: 'createdAt', headerName: '등록일', kind: 'date', flex: 0, width: 140 },
];

export function NoticesPage() {
  return (
    <BoardPage<Notice, NoticeSearch>
      title='공지사항'
      queryKey='notices'
      api={noticeApi}
      searchFields={searchFields}
      columns={columns}
      rowId='id'
      editMode='popup'
      popupFields={popupFields}
    />
  );
}
