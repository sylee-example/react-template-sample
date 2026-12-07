# 게시판 공통 template 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 검색 조건, 컬럼, API만 작성하면 동작하는 게시판 화면 공통 template과 예제 화면 2개를 만든다.

**Architecture:** `shared/board`의 작은 부품(SearchForm, GridToolbar, DataGrid, FormModal, hook)을 `BoardPage`가 조립한다. 편집 상태 계산은 순수 함수(`changes.ts`)로 두고, grid는 `readOnlyEdit`로 데이터를 직접 바꾸지 않는다.

**Tech Stack:** React 19, Vite 8, TypeScript 6, antd 5, AG Grid Enterprise 33.3.2, TanStack Query 5 / Router 1, Zustand 5, Tailwind 4, Vitest 5

**Spec:** `docs/superpowers/specs/2026-12-07-board-template-design.md`

## Global Constraints

- Node 24 (`.nvmrc`에 `24`), package manager pnpm. 명령 실행 전 `nvm use`.
- `antd@^5.29.3` + `@ant-design/v5-patch-for-react-19@^1.0.3` (앱 entry와 test setup 첫 줄에서 import)
- `ag-grid-community`, `ag-grid-enterprise`, `ag-grid-react`는 `33.3.2` 고정
- `typescript@~6.0.3`, strict, `any` 금지
- 들여쓰기 2칸, 작은따옴표, 컴포넌트 PascalCase, 나머지 camelCase
- 코드 주석, 커밋 메시지, 문서는 한글
- paging 없음. `list`는 검색 결과 전체를 반환
- 커밋 메시지 끝: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`
- 화면 문구(버튼): `초기화` `조회` `행추가` `삭제` `수정` `저장` `취소` `생성` `엑셀`

## Review Focus

1. cell 입력 중 Enter 없이 [저장] → 마지막 입력값까지 전송된다. (Task 7)
2. 필터로 숨겨진 선택 행이 있는 상태에서 [삭제] → 화면에 보이는 선택 행만 대상이다. (Task 5)
3. URL의 검색값이 숫자로 해석됨(`?name=123`), 또는 기본값 있는 필드를 비우고 조회 → 문자열 유지, 빈 값 유지. (Task 4)
4. [저장] 연속 클릭 → `save`는 1번만 호출된다. (Task 7)
5. 편집 중 목록이 다시 조회됨 → 편집 내용이 덮어써지지 않는다. (Task 7)

---

### Task 1: 프로젝트 골격

**Files:**
- Create: `.nvmrc`, `.gitignore`, `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Create: `src/main.tsx`, `src/index.css`, `src/routes/__root.tsx`, `src/routes/index.tsx`, `src/stores/useAppStore.ts`, `src/test/setup.ts`
- Test: `src/stores/useAppStore.test.ts`

**Interfaces:**
- Produces: `useAppStore` — `{ siderCollapsed: boolean; user: { name: string }; toggleSider(): void }`
- Produces: `pnpm dev`, `pnpm test` (`vitest run`), `pnpm build` (`vite build && tsc --noEmit`)

- [ ] **Step 1: git 초기화**

```bash
git init -b main && git add docs && git commit -m "docs: 게시판 template 설계와 구현 계획 추가"
git switch -c feature/board-template
```

- [ ] **Step 2: 설정 파일 작성 후 `pnpm install`**

dependencies: Global Constraints의 것 + `react@^19`, `react-dom@^19`, `dayjs`, `@tanstack/react-query@^5`, `@tanstack/react-router@^1`, `zustand@^5`.
devDependencies: `vite@^8`, `@vitejs/plugin-react`, `@tanstack/router-plugin`, `tailwindcss@^4`, `@tailwindcss/vite`, `vitest@^5`, `jsdom@^26`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, `@testing-library/jest-dom`, `@types/react`, `@types/react-dom`, `@types/node@^24`.

`vite.config.ts` plugin 순서: `tanstackRouter({ target: 'react', autoCodeSplitting: true })`, `react()`, `tailwindcss()`. test: `environment: 'jsdom'`, `setupFiles: './src/test/setup.ts'`.
`setup.ts`: React 19 patch, jest-dom, `window.matchMedia`와 `ResizeObserver` stub.

- [ ] **Step 3: 실패하는 테스트 작성**

```ts
it('메뉴 접힘 상태를 전환한다', () => {
  expect(useAppStore.getState().siderCollapsed).toBe(false);
  useAppStore.getState().toggleSider();
  expect(useAppStore.getState().siderCollapsed).toBe(true);
});
```

Run: `pnpm test` → FAIL (`useAppStore` 없음)

- [ ] **Step 4: store, 앱 layout 구현**

`main.tsx`: `QueryClientProvider`(`refetchOnWindowFocus: false`, `retry: false`) > antd `ConfigProvider`(ko_KR) > antd `App` > `RouterProvider`.
`__root.tsx`: antd `Layout`. `Sider`(`breakpoint='md'`, `collapsedWidth={0}`, 메뉴: 사용자 관리 `/users`, 공지사항 `/notices`), header에 사용자 이름, `Content`는 화면 높이를 채움. `errorComponent` 지정.
`index.tsx`: `/users`로 redirect. (`/users`, `/notices` 화면이 생기기 전에는 임시 문구)

- [ ] **Step 5: 확인 후 커밋**

Run: `pnpm test && pnpm build` → PASS
Commit: `chore: 프로젝트 골격 구성`

---

### Task 2: 타입과 편집 계산

**Files:**
- Create: `src/shared/board/types.ts`, `src/shared/board/changes.ts`
- Test: `src/shared/board/changes.test.ts`

**Interfaces:**
- Produces (`types.ts`):

```ts
export type Option = { label: string; value: string };
export type FieldType = 'input' | 'number' | 'select' | 'date' | 'dateRange';
export type Field = {
  name: string; label: string; type: FieldType;
  options?: Option[]; required?: boolean;
  defaultValue?: string | number | [string, string];
};
export type SearchValues = Record<string, string | number | string[] | undefined>;
export type Changes<T> = { created: Partial<T>[]; updated: T[]; deleted: string[] };
export interface BoardApi<T, S> {
  list(params: S): Promise<T[]>;
  save(changes: Changes<T>): Promise<void>;
}
export type BoardColumn<T> = ColDef<T> & {
  field: keyof T & string;
  kind?: 'text' | 'number' | 'date' | 'select'; // 기본 'text'
  options?: Option[];
  required?: boolean;
  validate?: (value: unknown, row: T) => string | undefined;
};
export type RowKey<T> = keyof T & string;
export type RowStatus = 'none' | 'created' | 'updated' | 'deleted';
```

- Produces (`changes.ts`, 전부 불변 갱신):

```ts
export type Draft<T> = {
  rows: T[];
  original: ReadonlyMap<string, T>;
  created: ReadonlySet<string>;
  deleted: ReadonlySet<string>;
};
export type CellError = { id: string; field: string; message: string };
startDraft<T>(rows: T[], rowId: RowKey<T>): Draft<T>
addRow<T>(draft: Draft<T>, rowId: RowKey<T>, values: Partial<T>, tempId: string): Draft<T>  // 맨 위에 추가
setValue<T>(draft: Draft<T>, rowId: RowKey<T>, id: string, field: keyof T & string, value: unknown): Draft<T>
toggleDelete<T>(draft: Draft<T>, rowId: RowKey<T>, ids: string[]): Draft<T>  // 신규 행은 제거
rowStatus<T>(draft: Draft<T>, rowId: RowKey<T>, id: string): RowStatus
toChanges<T>(draft: Draft<T>, rowId: RowKey<T>): Changes<T>  // created에서 임시 ID 제거
isDirty<T>(draft: Draft<T>, rowId: RowKey<T>): boolean
validateDraft<T>(draft: Draft<T>, rowId: RowKey<T>, columns: BoardColumn<T>[]): CellError[]  // created, updated만 검사
```

`required` 오류 문구: `{headerName}은(는) 필수입니다.` 빈 값은 `undefined`, `null`, 공백 문자열.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
type U = { id: string; name: string };
const base = () => startDraft<U>([{ id: '1', name: 'a' }, { id: '2', name: 'b' }], 'id');

it('수정 후 원래 값으로 되돌리면 변경이 아니다', () => {
  let d = setValue(base(), 'id', '1', 'name', 'x');
  expect(rowStatus(d, 'id', '1')).toBe('updated');
  d = setValue(d, 'id', '1', 'name', 'a');
  expect(rowStatus(d, 'id', '1')).toBe('none');
  expect(isDirty(d, 'id')).toBe(false);
});

it('생성, 수정, 삭제를 나눠 계산한다', () => {
  let d = addRow(base(), 'id', { name: 'n' }, 'tmp-1');
  d = setValue(d, 'id', '1', 'name', 'x');
  d = toggleDelete(d, 'id', ['2']);
  expect(toChanges(d, 'id')).toEqual({ created: [{ name: 'n' }], updated: [{ id: '1', name: 'x' }], deleted: ['2'] });
});

it('신규 행 삭제는 제거, 기존 행은 다시 누르면 해제한다', () => {
  let d = addRow(base(), 'id', {}, 'tmp-1');
  d = toggleDelete(d, 'id', ['tmp-1', '1']);
  expect(d.rows.map((r) => r.id)).toEqual(['1', '2']);
  expect(rowStatus(d, 'id', '1')).toBe('deleted');
  expect(rowStatus(toggleDelete(d, 'id', ['1']), 'id', '1')).toBe('none');
});

it('삭제 표시 행은 검증하지 않고 공백은 필수 오류다', () => {
  let d = setValue(base(), 'id', '1', 'name', '  ');
  const cols: BoardColumn<U>[] = [{ field: 'name', headerName: '이름', required: true }];
  expect(validateDraft(d, 'id', cols)).toEqual([{ id: '1', field: 'name', message: '이름은(는) 필수입니다.' }]);
  d = toggleDelete(d, 'id', ['1']);
  expect(validateDraft(d, 'id', cols)).toEqual([]);
});
```

- [ ] **Step 2:** `pnpm test changes` → FAIL
- [ ] **Step 3:** `types.ts`, `changes.ts` 구현. 값 비교는 필드별 `Object.is`.
- [ ] **Step 4:** `pnpm test changes` → PASS
- [ ] **Step 5:** Commit: `feat: 게시판 타입과 편집 변경 계산 추가`

---

### Task 3: mock API와 예제 데이터

**Files:**
- Create: `src/shared/board/createMockApi.ts`, `src/features/users/userApi.ts`, `src/features/notices/noticeApi.ts`
- Test: `src/shared/board/createMockApi.test.ts`

**Interfaces:**
- Consumes: `BoardApi`, `Changes` (Task 2)
- Produces:

```ts
createMockApi<T extends object, S>(config: {
  seed: T[]; rowId: RowKey<T>;
  match: (row: T, search: S) => boolean;
  delay?: number; // 기본 300ms
}): BoardApi<T, S>

type User = { id: string; name: string; email: string; status: 'ACTIVE' | 'INACTIVE'; age: number; joinedAt: string };
type UserSearch = { name?: string; status?: string; joinedAt?: [string, string] };
type Notice = { id: string; title: string; category: 'NOTICE' | 'EVENT'; content: string; createdAt: string };
type NoticeSearch = { title?: string; category?: string };
userApi: BoardApi<User, UserSearch>      // 50건
noticeApi: BoardApi<Notice, NoticeSearch> // 20건
```

저장 실패 재현: 저장 데이터의 문자열 값 중 `실패`와 정확히 같은 것이 있으면 `Error('저장에 실패했습니다.')`.

- [ ] **Step 1: 실패하는 테스트**

```ts
type R = { id: string; name: string };
const make = () => createMockApi<R, { name?: string }>({
  seed: [{ id: '1', name: 'a' }], rowId: 'id', delay: 0,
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
```

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3:** 구현 (검사 전부 통과 후 반영, `list`는 복사본 반환)
- [ ] **Step 4:** PASS 확인
- [ ] **Step 5:** Commit: `feat: mock API와 예제 데이터 추가`

---

### Task 4: 검색 영역

**Files:**
- Create: `src/shared/board/fieldValues.ts`, `src/shared/board/FieldInput.tsx`, `src/shared/board/SearchForm.tsx`
- Test: `src/shared/board/fieldValues.test.ts`, `src/shared/board/SearchForm.test.tsx`

**Interfaces:**
- Consumes: `Field`, `SearchValues`
- Produces:

```ts
parseSearch(fields: Field[], raw: Record<string, unknown>): SearchValues  // URL → 값. 키 없음=기본값, ''=비움
toSearch(fields: Field[], values: SearchValues): SearchValues             // 값 → URL. 빈 값은 생략, 기본값 있는 필드만 ''
defaultValues(fields: Field[]): SearchValues
toFormValues(fields: Field[], values: object): Record<string, unknown>    // 날짜 문자열 → dayjs
fromFormValues(fields: Field[], form: Record<string, unknown>): SearchValues // dayjs → 'YYYY-MM-DD'
FieldInput(props: { field: Field } & antd Form.Item이 주입하는 value/onChange)
SearchForm(props: { fields: Field[]; values: SearchValues; onSearch(values: SearchValues): void; onReset(): void })
```

- [ ] **Step 1: 실패하는 테스트**

```ts
const fields: Field[] = [
  { name: 'name', label: '이름', type: 'input' },
  { name: 'status', label: '상태', type: 'select', defaultValue: 'ACTIVE', options: [] },
];

it('URL의 숫자는 문자열 필드에서 문자열이 된다', () => {
  expect(parseSearch(fields, { name: 123 })).toEqual({ name: '123', status: 'ACTIVE' });
});

it('기본값 있는 필드를 비우면 비운 상태가 유지된다', () => {
  const url = toSearch(fields, { name: '', status: undefined });
  expect(url).toEqual({ status: '' });
  expect(parseSearch(fields, url).status).toBeUndefined();
});
```

SearchForm 테스트: 이름에 `kim` 입력 후 Enter → `onSearch`가 `{ name: 'kim', ... }`로 호출. [초기화] → `onReset` 호출.

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3:** 구현. 필드 배치는 antd `Col xs={24} sm={12} lg={6}`, 버튼은 오른쪽 정렬. `values`가 바뀌면 form을 다시 채운다(뒤로 가기 대응).
- [ ] **Step 4:** PASS 확인
- [ ] **Step 5:** Commit: `feat: 검색 영역 추가`

---

### Task 5: DataGrid와 엑셀 스타일

**Files:**
- Create: `src/shared/board/agGridSetup.ts`, `src/shared/board/columns.ts`, `src/shared/board/excelStyles.ts`, `src/shared/board/DataGrid.tsx`
- Test: `src/shared/board/DataGrid.test.tsx`

**Interfaces:**
- Consumes: `BoardColumn`, `RowKey`, `RowStatus`
- Produces:

```ts
toColDefs<T>(columns: BoardColumn<T>[], editing: boolean): ColDef<T>[]  // kind/options/required/validate 제거 후 변환
type DataGridHandle = {
  stopEditing(): void;
  getSelectedIds(): string[];       // 필터를 통과해 보이는 선택 행만
  clearSortAndFilter(): void;
  exportExcel(fileName: string): void;
};
type DataGridProps<T> = {
  rows: T[]; columns: BoardColumn<T>[]; rowId: RowKey<T>;
  editing: boolean; loading: boolean;
  rowStatus?: (id: string) => RowStatus;
  errors?: ReadonlyMap<string, string>;   // key: `${id}:${field}`
  onEdit?: (id: string, field: keyof T & string, value: unknown) => void;
  onSelectionChange: (ids: string[]) => void;  // 보이는 선택 행. 필터가 바뀌어도 호출
  ref: Ref<DataGridHandle>;
};
```

구현 결정:
- `agGridSetup.ts`: `ModuleRegistry.registerModules([AllEnterpriseModule])`, `VITE_AG_GRID_LICENSE_KEY`가 있으면 `LicenseManager.setLicenseKey`.
- grid 옵션: `getRowId`, `readOnlyEdit`(+`onCellEditRequest`→`onEdit`), `stopEditingWhenCellsLoseFocus`, `rowSelection={{ mode: 'multiRow', selectAll: 'filtered' }}`, `defaultColDef={{ sortable: true, filter: true, cellDataType: false }}`, 테스트에서만 `suppressColumnVirtualisation`.
- editor: text `agTextCellEditor`, number `agNumberCellEditor`, date `agDateStringCellEditor`, select `agSelectCellEditor`(값은 code, 표시는 label). `editable`은 `editing && 컬럼 editable !== false && 삭제 표시 아님`.
- 상태별 `rowClassRules`, 오류 cell은 `cellClassRules` + tooltip. 상태/오류가 바뀌면 `redrawRows`.
- `excelStyles`: `header`(배경 `#D9E1F2`, bold, 가운데), `cell`(thin 테두리 4면, 세로 가운데), `excelNumber`(`#,##0`), `excelDate`(가로 가운데). `header`에도 테두리. number 컬럼은 `useValueFormatterForExport: false`.
- `exportExcel`: `columnKeys`에서 선택 컬럼 제외, 정렬과 필터가 반영된 현재 화면 데이터.

- [ ] **Step 1: 실패하는 테스트**

```tsx
it('select 컬럼은 label을 표시한다', async () => {
  renderGrid(); // rows: 활성/비활성 각 1건
  expect(await screen.findByText('활성')).toBeInTheDocument();
});

it('필터로 숨겨진 선택 행은 선택 목록에서 제외한다', async () => {
  const { handle, api } = await renderGrid();
  act(() => { api.getRowNode('1')!.setSelected(true); api.getRowNode('2')!.setSelected(true); });
  await act(async () => { await api.setColumnFilterModel('name', { type: 'equals', filter: 'a', filterType: 'text' }); api.onFilterChanged(); });
  expect(handle.current!.getSelectedIds()).toEqual(['1']);
});

it('엑셀 스타일 id를 정의한다', () => {
  expect(excelStyles.map((s) => s.id)).toEqual(['header', 'cell', 'excelNumber', 'excelDate']);
});
```

`renderGrid`는 테스트 파일 안의 helper이며 `getGridApi`(ag-grid-community)로 api를 얻는다.

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3:** 구현
- [ ] **Step 4:** PASS 확인
- [ ] **Step 5:** Commit: `feat: AG Grid wrapper와 엑셀 스타일 추가`

---

### Task 6: BoardPage 조회와 사용자 화면

**Files:**
- Create: `src/shared/board/useBoardQuery.ts`, `src/shared/board/GridToolbar.tsx`, `src/shared/board/BoardPage.tsx`, `src/features/users/UsersPage.tsx`, `src/routes/users.tsx`, `src/test/renderBoard.tsx`
- Test: `src/shared/board/BoardPage.view.test.tsx`

**Interfaces:**
- Consumes: Task 3~5
- Produces:

```ts
useBoardQuery<T, S>(queryKey: string, api: BoardApi<T, S>, search: S): {
  rows: T[]; loading: boolean; refetch(): void;
  save(changes: Changes<T>): Promise<void>; saving: boolean;  // 성공 시 invalidate
}
GridToolbar(props: { actions: ToolbarAction[]; extra?: ReactNode })
type ToolbarAction = { label: string; onClick(): void; disabled?: boolean; loading?: boolean; type?: 'primary' | 'default'; danger?: boolean };
type PopupProps<T> = { mode: 'create' | 'edit'; row?: T; saving: boolean; onSubmit(values: Partial<T>): void; onClose(): void };
type BoardPageProps<T, S> = {
  title: string; queryKey: string; api: BoardApi<T, S>;
  searchFields: Field[]; columns: BoardColumn<T>[]; rowId: RowKey<T>;
  toolbarExtra?: (selected: T[]) => ReactNode;
} & (
  | { editMode: 'grid'; newRow: () => Partial<T> }
  | { editMode: 'popup'; popupFields: Field[]; renderPopup?: (props: PopupProps<T>) => ReactNode }
);
renderBoard(ui: ReactElement, url?: string)  // memory history router + QueryClient + antd App
```

- 검색값은 `useSearch({ strict: false })` → `parseSearch`. [조회]는 `navigate({ to: '.', search: toSearch(...) })`, URL이 같으면 `refetch()`. route 파일은 컴포넌트 연결만 한다.
- 조회 실패는 antd `message.error`.
- 엑셀 파일명: `{title}_YYYYMMDD.xlsx`.
- layout: 검색 `Card` → 버튼 그룹(`flex flex-wrap justify-end gap-2`) → grid(`flex-1 min-h-[320px]`).
- `UsersPage`: 검색 = 이름(input), 상태(select), 가입일(dateRange). 컬럼 = ID(편집 불가), 이름(필수), 이메일(필수, `@` 없으면 `이메일 형식이 아닙니다.`), 상태(select), 나이(number), 가입일(date).

- [ ] **Step 1: 실패하는 테스트** (`api`는 `createMockApi`, `delay: 0`)

```tsx
it('진입 시 URL 조건으로 조회한다', async () => {
  const list = vi.spyOn(api, 'list');
  renderBoard(<TestBoard api={api} />, '/?name=kim');
  expect(await screen.findByText('kim')).toBeInTheDocument();
  expect(list).toHaveBeenCalledWith({ name: 'kim' });
});

it('같은 조건으로 [조회]하면 다시 조회한다', async () => { /* 클릭 후 list 호출 2번 */ });
it('조회 실패 시 오류 메시지를 보여준다', async () => { /* list reject → 메시지 텍스트 확인 */ });
```

`TestBoard`는 테스트 파일 안의 최소 설정 컴포넌트다. 아래 두 테스트의 본문은 주석에 적은 assertion 그대로 작성한다.

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3:** 구현 (이 task의 버튼은 [엑셀]만)
- [ ] **Step 4:** PASS, `pnpm build` 확인
- [ ] **Step 5:** Commit: `feat: BoardPage 조회와 사용자 화면 추가`

---

### Task 7: grid 일괄 편집

**Files:**
- Create: `src/shared/board/useBatchEdit.ts`
- Modify: `src/shared/board/BoardPage.tsx`
- Test: `src/shared/board/BoardPage.edit.test.tsx`

**Interfaces:**
- Consumes: Task 2, 5, 6
- Produces:

```ts
useBatchEdit<T>(serverRows: T[], rowId: RowKey<T>): {
  editing: boolean; dirty: boolean; rows: T[];       // 편집 중이면 draft, 아니면 serverRows
  start(): void; cancel(): void;
  add(values: Partial<T>): void; edit(id: string, field: keyof T & string, value: unknown): void;
  remove(ids: string[]): void; status(id: string): RowStatus;
  getDraft(): Draft<T> | null;                        // 항상 최신값 (ref를 동기 갱신)
}
```

- 버튼: 조회 모드 `행추가 삭제 수정 엑셀`, 편집 모드 `행추가 삭제 저장 취소 엑셀(disabled)`. [삭제]는 선택 0건이면 disabled.
- [행추가]는 `clearSortAndFilter()` 후 추가한다.
- [저장]: `stopEditing()` → `getDraft()` → `validateDraft` → 오류면 cell 표시 + 첫 문구 `message.error` / 변경 없으면 조회 모드로 / 아니면 `save(toChanges())`. 저장 중에는 ref guard로 재진입 차단, 버튼 loading.
- 변경 버리기 확인(`modal.confirm`): 문구 `저장하지 않은 변경 내용이 있습니다. 계속하시겠습니까?`
  - [조회], [초기화]: dirty면 확인 후 draft 폐기, `navigate`는 `ignoreBlocker: true`.
  - 그 외 이동: `useBlocker({ shouldBlockFn: async () => dirty && !(await confirm()), enableBeforeUnload: () => dirty })`.
- [취소]는 dirty면 같은 확인을 받는다.

- [ ] **Step 1: 실패하는 테스트** (cell 편집은 `api.getRowNode(id).setDataValue(field, value)`)

```tsx
it('수정, 추가, 삭제를 한 번에 저장하고 조회 모드로 돌아간다', async () => {
  // 1건 수정 + 1건 추가 + 1건 삭제 → save 1번, 인자의 created/updated/deleted 길이 각 1, [수정] 버튼 다시 표시
});

it('입력 중인 값을 확정하지 않고 [저장]해도 전송한다', async () => {
  // startEditingCell 후 input에 '새이름' 입력, Enter 없이 [저장] → updated[0].name === '새이름'
});

it('검증 오류면 전송하지 않는다', async () => { /* name='' → save 호출 0번, '이름은(는) 필수입니다.' 표시 */ });
it('저장 실패 시 편집 내용을 유지한다', async () => { /* name='실패' → 오류 메시지, [저장] 버튼 유지, cell 값 '실패' */ });
it('[저장] 연속 클릭에도 한 번만 전송한다', async () => { /* delay 50ms api, 두 번 클릭 → save 1번 */ });
it('편집 중 재조회돼도 편집 값이 유지된다', async () => { /* 수정 후 queryClient.invalidateQueries → cell 값 유지 */ });
it('변경이 있으면 [조회] 전에 확인한다', async () => { /* 확인창 문구 표시, 취소하면 list 추가 호출 없음 */ });
```

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3:** 구현
- [ ] **Step 4:** `pnpm test` 전체 PASS
- [ ] **Step 5:** Commit: `feat: grid 일괄 편집과 저장 추가`

---

### Task 8: popup 저장과 공지사항 화면

**Files:**
- Create: `src/shared/board/FormModal.tsx`, `src/features/notices/NoticesPage.tsx`, `src/routes/notices.tsx`
- Modify: `src/shared/board/BoardPage.tsx`
- Test: `src/shared/board/BoardPage.popup.test.tsx`

**Interfaces:**
- Consumes: `PopupProps<T>`, `FieldInput`, `toFormValues`, `fromFormValues`
- Produces: `FormModal<T>(props: PopupProps<T> & { title: string; fields: Field[] })` — `renderPopup`이 없을 때 기본 팝업

- 버튼: `생성 수정 삭제 엑셀`. [수정]은 1건 선택일 때만, [삭제]는 1건 이상.
- 생성: `{ created: [values], updated: [], deleted: [] }`, 수정: `updated: [{ ...row, ...values }]`.
- 삭제 확인 문구: `{n}건을 삭제하시겠습니까?`
- 성공하면 팝업을 닫고, 실패하면 팝업과 입력값을 유지한다. 저장 중 확인 버튼 loading.
- `NoticesPage`: 검색 = 제목(input), 구분(select). 팝업 = 구분(select, 필수), 제목(input, 필수), 내용(input). textarea가 필요하면 `Field.type`을 늘리지 않고 `renderPopup`을 쓴다.

- [ ] **Step 1: 실패하는 테스트**

```tsx
it('[생성] 팝업에서 저장하면 created 1건을 보낸다', async () => {});
it('필수값이 비면 save를 호출하지 않는다', async () => {});
it('저장 실패 시 팝업과 입력값을 유지한다', async () => {});
it('[수정]은 1건 선택일 때만 활성화된다', async () => {});
it('[삭제]는 확인 후 deleted에 선택 ID를 담는다', async () => {});
it('renderPopup을 주면 기본 팝업 대신 렌더링한다', async () => {});
```

각 테스트 이름이 assertion이다.

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3:** 구현
- [ ] **Step 4:** `pnpm test && pnpm build` PASS
- [ ] **Step 5:** Commit: `feat: popup 저장 모드와 공지사항 화면 추가`

---

### Task 9: 브라우저 검증과 README

**Files:**
- Create: `README.md`

- [ ] **Step 1:** `pnpm dev` 실행 후 브라우저에서 확인: 두 화면의 조회/저장/삭제, 편집 중 메뉴 이동 확인창, 새로고침 확인창, 폭 375px 배치
- [ ] **Step 2:** 엑셀 다운로드 후 파일을 열어 header 스타일, 테두리, 숫자 형식, select label, 선택 컬럼 제외 확인
- [ ] **Step 3:** `README.md` 작성: 실행 방법, **새 화면 추가 절차**(api → 필드/컬럼 → `BoardPage` → route → 메뉴), 부품 직접 조립 예, mock 저장 실패 재현 방법, license key 설정
- [ ] **Step 4:** `pnpm test && pnpm build` PASS 확인 후 Commit: `docs: README 추가`
