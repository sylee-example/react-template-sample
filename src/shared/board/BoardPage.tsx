import { useBlocker, useNavigate, useSearch } from '@tanstack/react-router';
import { App, Card } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { isDirty, toChanges, validateDraft } from './changes';
import { DataGrid, type DataGridHandle } from './DataGrid';
import { defaultValues, parseSearch, toSearch } from './fieldValues';
import { FormModal } from './FormModal';
import { GridToolbar, type ToolbarAction } from './GridToolbar';
import { SearchForm } from './SearchForm';
import type { BoardApi, BoardColumn, Field, RowKey, SearchValues } from './types';
import { useBatchEdit } from './useBatchEdit';
import { useBoardQuery } from './useBoardQuery';

export type PopupProps<T> = {
  mode: 'create' | 'edit';
  row?: T;
  saving: boolean;
  onSubmit: (values: Partial<T>) => void;
  onClose: () => void;
};

export type BoardPageProps<T, S> = {
  title: string; // 엑셀 파일명에 사용
  queryKey: string;
  api: BoardApi<T, S>;
  searchFields: Field[];
  columns: BoardColumn<T>[]; // 컴포넌트 밖 상수 또는 useMemo로 전달
  rowId: RowKey<T>;
  toolbarExtra?: (selected: T[]) => ReactNode;
} & (
  | { editMode: 'grid'; newRow: () => Partial<T>; singleClickEdit?: boolean }
  | { editMode: 'popup'; popupFields: Field[]; renderPopup?: (props: PopupProps<T>) => ReactNode }
);

const DISCARD_MESSAGE = '저장하지 않은 변경 내용이 있습니다. 계속하시겠습니까?';
const NO_ERRORS: ReadonlyMap<string, string> = new Map();

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, index) => id === b[index]);

export function BoardPage<T, S>(props: BoardPageProps<T, S>) {
  const { title, queryKey, api, searchFields, columns, rowId, toolbarExtra } = props;
  const navigate = useNavigate();
  const search = parseSearch(searchFields, useSearch({ strict: false }) as Record<string, unknown>);
  const board = useBoardQuery(queryKey, api, search as S);
  const gridRef = useRef<DataGridHandle>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [errors, setErrors] = useState(NO_ERRORS);
  const [popup, setPopup] = useState<{ mode: 'create' | 'edit'; row?: T } | null>(null);
  const batch = useBatchEdit(board.rows, rowId);
  const savingRef = useRef(false);
  const { message, modal } = App.useApp();
  const searchKey = JSON.stringify(search);

  const finishEdit = () => {
    batch.cancel();
    setErrors(NO_ERRORS);
  };

  const confirmDiscard = () =>
    new Promise<boolean>((resolve) => {
      modal.confirm({
        title: DISCARD_MESSAGE,
        okText: '확인',
        cancelText: '취소',
        onOk: () => resolve(true),
        onCancel: () => resolve(false),
      });
    });

  // 팝업이 열려 있으면 입력 중인 값이 있는 것으로 봄 (직접 만든 팝업은 입력 여부를 알 수 없음)
  const hasUnsaved = () => popup !== null || batch.hasChanges();

  // 메뉴 이동, 뒤로 가기, 새로고침 전에 확인
  useBlocker({
    shouldBlockFn: async () => hasUnsaved() && !(await confirmDiscard()),
    enableBeforeUnload: hasUnsaved,
  });

  // 검색 조건이 바뀌면 이전 조회 결과의 편집과 팝업은 유효하지 않음
  useEffect(() => {
    finishEdit();
    setPopup(null);
  }, [searchKey]);

  const goSearch = async (values: SearchValues) => {
    gridRef.current?.stopEditing();
    if (batch.hasChanges() && !(await confirmDiscard())) return;
    finishEdit();
    const next = toSearch(searchFields, values);
    // 조건이 같으면 URL이 바뀌지 않으므로 직접 다시 조회
    if (JSON.stringify(parseSearch(searchFields, next)) === searchKey) board.refetch();
    else await navigate({ to: '.', search: next as never, ignoreBlocker: true });
  };

  const save = async () => {
    if (savingRef.current) return;
    gridRef.current?.stopEditing(); // 입력 중인 cell 확정
    const draft = batch.getDraft();
    if (!draft) return;

    const found = validateDraft(draft, rowId, columns);
    setErrors(new Map(found.map((error) => [`${error.id}:${error.field}`, error.message])));
    if (found.length) {
      void message.error(found[0].message);
      return;
    }
    if (!isDirty(draft, rowId)) {
      finishEdit();
      return;
    }

    savingRef.current = true;
    try {
      await board.save(toChanges(draft, rowId));
      finishEdit();
    } catch {
      // 오류 메시지는 useBoardQuery가 표시. 편집 내용은 유지
    } finally {
      savingRef.current = false;
    }
  };

  const cancel = async () => {
    gridRef.current?.stopEditing();
    if (batch.hasChanges() && !(await confirmDiscard())) return;
    finishEdit();
  };

  const edit = (id: string, field: keyof T & string, value: unknown) => {
    batch.edit(id, field, value);
    setErrors((previous) => {
      if (!previous.has(`${id}:${field}`)) return previous;
      const next = new Map(previous);
      next.delete(`${id}:${field}`);
      return next;
    });
  };

  // 팝업 저장. 실패하면 팝업과 입력값을 유지
  const submitPopup = async (values: Partial<T>) => {
    if (!popup || savingRef.current) return;
    savingRef.current = true;
    try {
      await board.save(
        popup.row
          ? { created: [], updated: [{ ...popup.row, ...values }], deleted: [] }
          : { created: [values], updated: [], deleted: [] },
      );
      setPopup(null);
    } catch {
      // 오류 메시지는 useBoardQuery가 표시
    } finally {
      savingRef.current = false;
    }
  };

  const confirmDelete = () => {
    const ids = gridRef.current?.getSelectedIds() ?? [];
    modal.confirm({
      title: `${ids.length}건을 삭제하시겠습니까?`,
      okText: '확인',
      cancelText: '취소',
      onOk: () => board.save({ created: [], updated: [], deleted: ids }).catch(() => {}),
    });
  };

  const selected = batch.rows.filter((row) => selectedIds.includes(String(row[rowId])));
  const busy = board.saving || (board.loading && !batch.editing); // 조회 중 편집을 시작하면 빈 사본이 생김

  const excelAction: ToolbarAction = {
    label: '엑셀',
    disabled: batch.editing,
    onClick: () => gridRef.current?.exportExcel(`${title}_${dayjs().format('YYYYMMDD')}.xlsx`),
  };

  const gridActions = (newRow: () => Partial<T>): ToolbarAction[] => [
    {
      label: '행추가',
      disabled: busy,
      onClick: () => batch.add(newRow()),
    },
    {
      label: '삭제',
      danger: true,
      disabled: busy || selectedIds.length === 0,
      onClick: () => batch.remove(gridRef.current?.getSelectedIds() ?? []),
    },
    ...(batch.editing
      ? [
          { label: '저장', type: 'primary' as const, loading: board.saving, onClick: () => void save() },
          { label: '취소', disabled: board.saving, onClick: () => void cancel() },
        ]
      : [{ label: '수정', disabled: busy, onClick: batch.start }]),
  ];

  const popupActions: ToolbarAction[] = [
    { label: '생성', type: 'primary', disabled: busy, onClick: () => setPopup({ mode: 'create' }) },
    {
      label: '수정',
      disabled: busy || selected.length !== 1,
      onClick: () => setPopup({ mode: 'edit', row: selected[0] }),
    },
    { label: '삭제', danger: true, disabled: busy || selected.length === 0, onClick: confirmDelete },
  ];

  const actions = [...(props.editMode === 'grid' ? gridActions(props.newRow) : popupActions), excelAction];

  const renderPopup = () => {
    if (!popup || props.editMode !== 'popup') return null;
    const popupProps: PopupProps<T> = {
      ...popup,
      saving: board.saving,
      onSubmit: (values) => void submitPopup(values),
      onClose: () => setPopup(null),
    };
    return props.renderPopup ? (
      props.renderPopup(popupProps)
    ) : (
      <FormModal<T> {...popupProps} title={title} fields={props.popupFields} />
    );
  };

  return (
    <div className='flex h-full min-h-0 flex-col gap-3'>
      <Card size='small'>
        <SearchForm
          fields={searchFields}
          values={search}
          onSearch={(values) => void goSearch(values)}
          onReset={() => void goSearch(defaultValues(searchFields))}
        />
      </Card>
      <GridToolbar actions={actions} extra={toolbarExtra?.(selected)} />
      <div className='min-h-[320px] flex-1'>
        <DataGrid<T>
          ref={gridRef}
          rows={batch.rows}
          columns={columns}
          rowId={rowId}
          editing={batch.editing}
          saving={board.saving}
          singleClickEdit={props.editMode === 'grid' && props.singleClickEdit}
          loading={board.loading && !batch.editing}
          rowStatus={batch.status}
          errors={errors}
          onEdit={edit}
          onSelectionChange={(ids) => setSelectedIds((previous) => (sameIds(previous, ids) ? previous : ids))}
        />
      </div>
      {renderPopup()}
    </div>
  );
}
