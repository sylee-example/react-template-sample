# 게시판 화면 공통 template

"검색 영역 + 버튼 그룹 + AG Grid" 화면을 설정만으로 만드는 React template.

## 실행

```bash
nvm use        # Node 24
pnpm install
pnpm dev       # http://localhost:5173
pnpm test
pnpm build
```

AG Grid Enterprise license key가 있으면 `.env.local`에 넣는다. 없으면 watermark와 console 안내문이 보이지만 개발은 가능하다.

```
VITE_AG_GRID_LICENSE_KEY=발급받은_key
```

## 구조

```
src/
  shared/board/   공통 부품 (화면을 추가할 때 고치지 않음)
  features/       화면별 설정과 API
  routes/         TanStack Router (파일 기반)
  stores/         Zustand (앱 전역 상태)
```

## 새 화면 추가

예제: `src/features/users`(grid 일괄 저장), `src/features/notices`(팝업 저장)

**1. API** — `BoardApi<T, S>`를 구현한다. `T`는 행, `S`는 검색 조건.

```ts
export const productApi: BoardApi<Product, ProductSearch> = {
  list: (search) => ...,   // 검색 결과 전체 반환, 실패는 Error throw
  save: (changes) => ...,  // { created, updated, deleted }, 전부 성공하거나 전부 실패
};
```

backend가 없으면 `createMockApi({ seed, rowId, match })`를 쓴다.

**2. 설정과 화면**

```tsx
const searchFields: Field[] = [{ name: 'name', label: '상품명', type: 'input' }];

const columns: BoardColumn<Product>[] = [
  { field: 'name', headerName: '상품명', required: true },
  { field: 'price', headerName: '가격', kind: 'number' },
];

export function ProductsPage() {
  return (
    <BoardPage<Product, ProductSearch>
      title='상품 관리'
      queryKey='products'
      api={productApi}
      searchFields={searchFields}
      columns={columns}
      rowId='id'
      editMode='grid'
      newRow={() => ({ name: '', price: 0 })}
    />
  );
}
```

**3. route** — `src/routes/products.tsx`

```tsx
export const Route = createFileRoute('/products')({ component: ProductsPage });
```

**4. 메뉴** — `src/routes/__root.tsx`의 `menuItems`에 추가한다.

### 설정 규칙

- `columns`는 컴포넌트 밖 상수나 `useMemo`로 만든다. render마다 새 배열이면 grid가 컬럼을 다시 구성한다.
- `rowId`가 가리키는 값은 string이다. 신규 행의 ID는 서버가 부여한다.
- 서버에서 받는 select 옵션은 화면에서 조회해 `options`에 넣는다.

| 입력 항목 `Field.type` | `input` `number` `select` `date` `dateRange` |
|---|---|
| 컬럼 `kind` | `text`(기본) `number` `date` `select` |

### 옵션

| prop | 용도 |
|---|---|
| `editMode='popup'` + `popupFields` | 팝업 입력 후 바로 저장 |
| `singleClickEdit` | grid 편집 모드에서 한 번 클릭으로 입력 시작 (기본: double click). 컬럼 하나에만 주려면 컬럼에 `singleClickEdit: true` |
| `renderPopup` | 직접 만든 팝업 사용 (`mode`, `row`, `saving`, `onSubmit`, `onClose`를 받음) |
| `toolbarExtra` | 화면 전용 버튼. 선택한 행을 받음 |
| 컬럼 `required`, `validate` | grid 일괄 저장 전 검증 |
| 컬럼 `editable: false` | 편집 불가 |
| 컬럼 `cellClass`, `cellClassRules`, tooltip | AG Grid 설정 그대로. 기본 설정에 더해짐 (`valueSetter`는 지정 불가) |

## cell 입력 컴포넌트 (custom editor)

| 컬럼 `kind` | 편집 모드 입력 |
|---|---|
| `text` | antd `Input` (`shared/board/editors/InputEditor.tsx`) |
| `select` | antd `Select` (`shared/board/editors/SelectEditor.tsx`). 항목이 많으면 `cellEditorParams: { showSearch: true }` |
| `number`, `date` | AG Grid 기본 입력 |

직접 만든 컴포넌트는 컬럼의 `cellEditor`에 넣는다. 추가 값은 `cellEditorParams`로 전달한다.

```tsx
import type { CustomCellEditorProps } from 'ag-grid-react';

function UpperCaseEditor({ value, onValueChange }: CustomCellEditorProps<Product, string>) {
  return <input autoFocus value={value ?? ''} onChange={(e) => onValueChange(e.target.value.toUpperCase())} />;
}

const columns: BoardColumn<Product>[] = [{ field: 'code', headerName: '코드', cellEditor: UpperCaseEditor }];
```

- 값이 바뀔 때마다 `onValueChange`를 호출한다. 저장과 검증은 template이 처리한다.
- 고르는 즉시 편집을 끝내려면 `onValueChange` 다음에 `stopEditing()`을 호출한다.
- dropdown, 달력처럼 cell 밖에 그리는 요소에는 `ag-custom-component-popup` class를 붙인다. 없으면 클릭하는 순간 편집이 끝난다.
- 방향키나 Enter를 컴포넌트가 직접 써야 하면 컬럼에 `suppressKeyboardEvent`를 준다.

## 커밋 규칙

husky가 커밋할 때 commitlint로 메시지를 검사한다. `pnpm install` 하면 hook이 설치된다.

```
<type>: <설명>     예) feat: 검색 영역 추가
```

type: `feat` `fix` `docs` `style` `refactor` `perf` `test` `build` `ci` `chore` `revert`

## 특이한 화면: 부품 직접 조립

`BoardPage`를 고치지 말고 `shared/board`의 부품을 조립한다.

```tsx
function ReportPage() {
  const [search, setSearch] = useState<SearchValues>({});
  const gridRef = useRef<DataGridHandle>(null);
  const board = useBoardQuery('report', reportApi, search);

  return (
    <div className='flex h-full flex-col gap-3'>
      <SearchForm fields={searchFields} values={search} onSearch={setSearch} onReset={() => setSearch({})} />
      <GridToolbar actions={[{ label: '엑셀', onClick: () => gridRef.current?.exportExcel('report.xlsx') }]} />
      <div className='min-h-[320px] flex-1'>
        <DataGrid
          ref={gridRef}
          rows={board.rows}
          columns={columns}
          rowId='id'
          editing={false}
          loading={board.loading}
          onSelectionChange={() => {}}
        />
      </div>
    </div>
  );
}
```

일괄 편집이 필요하면 `useBatchEdit(board.rows, rowId)`를 함께 쓴다. 저장 흐름은 `BoardPage.tsx`의 `save`를 참고한다.

## 동작

- 검색 조건은 URL에 남는다. 새로고침과 링크 공유에도 유지된다.
- 저장하지 않은 변경이 있거나 팝업이 열려 있으면 화면 이동과 새로고침 전에 확인한다. 조회도 변경이 있으면 확인한다.
- 편집 모드에 들어가면([수정], [행추가], [삭제]) 정렬과 필터가 해제되고, 저장이나 취소 전까지 잠긴다.
- [삭제]는 화면에 보이는 선택 행만 대상이다.
- 엑셀은 화면의 데이터(정렬, 필터 반영)를 내려받는다. 스타일은 `shared/board/excelStyles.ts`.
- mock에서 값에 `실패`를 입력하고 저장하면 저장 실패를 확인할 수 있다.
