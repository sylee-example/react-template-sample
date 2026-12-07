# 게시판 화면 공통 template 설계

작성일: 2026-12-07

## 목적

업무 화면 대부분이 "검색 영역 + 버튼 그룹 + AG Grid" 형태다. 화면마다 **검색 조건, 컬럼, API**만 작성하면 동작하는 공통 template을 만든다.

## 목표 / 비목표

**목표**
- 일반 화면은 설정만으로 구성한다.
- 특이한 화면은 공통 부품을 직접 조립한다. 이때 `BoardPage`를 고치지 않는다.
- 저장 방식 2가지를 지원한다: grid 일괄 저장(대부분), 팝업 저장(일부).
- mock data로 테스트하고 검증한다.

**비목표**
- 실제 backend, 로그인, 권한별 버튼 제어
- 서버 paging, 서버 정렬, 컬럼 설정 저장, master-detail, 트리, 그룹핑
- 다국어, dark mode

**실패 조건**
- 화면 하나를 추가하는데 `shared/board` 코드를 고쳐야 한다.
- 저장 실패나 화면 이동으로 편집 내용이 알림 없이 사라진다.

## 환경

| 항목 | 버전 |
|---|---|
| Node | 24 (`.nvmrc`). Vitest 5가 Node 20을 지원하지 않음 |
| React | 19.x |
| Vite | 8.x |
| TypeScript | 6.0.x (`any` 금지) |
| antd | 5.x + `@ant-design/v5-patch-for-react-19` |
| AG Grid (community, enterprise, react) | 33.3.2 고정 |
| TanStack Query / Router | 5.x / 1.x |
| Zustand | 5.x |
| Tailwind CSS | 4.x |
| 테스트 | Vitest + Testing Library |
| package manager | pnpm |

AG Grid license key는 환경 변수 `VITE_AG_GRID_LICENSE_KEY`(선택)로 받는다. 없으면 watermark와 console error가 표시되지만 개발은 가능하다.

## 접근 방식

| 방식 | 장점 | 단점 |
|---|---|---|
| 1. 설정형 `BoardPage`만 | 화면당 코드 최소 | 특이한 화면마다 옵션 증가 |
| 2. 조립형 부품 + hook | 자유도 높음 | 같은 조립 코드 반복 |
| **3. 부품 위에 `BoardPage`를 얇게 (선택)** | 일반 화면은 설정, 특이한 화면은 조립 | 파일 수가 조금 많음 |

선택 이유: "화면 대부분이 같고 일부만 다름" 구조에 맞는다.

## 구조

```
src/
  shared/board/        공통 부품
    BoardPage          설정을 받아 아래 부품을 조립
    SearchForm         antd Form 검색 영역
    GridToolbar        버튼 그룹
    DataGrid           AG Grid wrapper
    FormModal          팝업 입력 form
    useBoardQuery      목록 조회, 저장 (React Query)
    useBatchEdit       편집 중인 행 관리
    changes.ts         생성/수정/삭제 계산 (순수 함수)
    types.ts
  features/users/      예제 1: grid 일괄 저장 (columns, fields, mock API)
  features/notices/    예제 2: 팝업 저장
  routes/              TanStack Router (file 기반)
  stores/              Zustand
```

## 화면 설정

```tsx
<BoardPage<User, UserSearch>
  title='사용자 관리'
  queryKey='users'
  api={userApi}
  searchFields={searchFields}
  columns={columns}
  rowId='id'
  editMode='grid'                 // 'grid' | 'popup'
  newRow={() => ({ name: '', status: 'ACTIVE' })}
  // popupFields={...}            // popup 모드의 입력 항목
  // renderPopup={...}            // 복잡한 팝업은 직접 만든 컴포넌트
  // toolbarExtra={(selected) => ...}  // 화면 전용 버튼
/>
```

검색 영역과 팝업은 같은 필드 정의를 쓴다.

```ts
type Field = {
  name: string;
  label: string;
  type: 'input' | 'number' | 'select' | 'date' | 'dateRange';
  options?: { label: string; value: string }[];
  required?: boolean;
};
```

서버에서 받는 select 옵션은 화면에서 조회해 `options`에 넣는다.

## API 계약

```ts
interface BoardApi<T, S> {
  list(params: S): Promise<T[]>;  // 검색 결과 전체
  save(changes: { created: Partial<T>[]; updated: T[]; deleted: string[] }): Promise<void>;
}
```

- 두 저장 방식이 같은 `save`를 쓴다. 팝업은 1건만 담아 보낸다.
- `save`는 전부 성공하거나 전부 실패한다.
- 실패는 `Error` throw로 통일한다.
- 행 ID는 string이고 신규 행의 ID는 서버가 부여한다.
- mock은 메모리 배열 + 지연이다. 실제 API로 바꿀 때는 `api` 객체만 교체한다.

## 상태 담당

| 상태 | 담당 |
|---|---|
| 서버 데이터 | React Query |
| 검색 조건 | URL search params (날짜는 `YYYY-MM-DD` 문자열) |
| 앱 전역 UI, 사용자 정보 | Zustand (예제: 메뉴 접힘, mock 사용자) |
| 편집 중인 행 | `useBatchEdit` |

## 동작

**조회**
- 진입 시 자동 조회한다.
- [조회]: 검색 결과 전체를 가져온다. 조건이 같아도 다시 조회한다.
- [초기화]: 조건을 기본값으로 되돌리고 조회한다.
- paging은 없다. 컬럼 정렬과 필터는 grid에서 처리한다.

**grid 모드** — 버튼: [행추가] [삭제] [수정] [엑셀], 편집 중에는 [행추가] [삭제] [저장] [취소]
- [수정], [행추가], [삭제] 중 하나를 누르면 편집 모드가 된다.
- 문자, select 컬럼은 antd 기반 custom editor를 쓴다. 화면은 `cellEditor`로 직접 만든 컴포넌트를 끼울 수 있다.
- cell 입력은 기본 double click으로 시작한다. `singleClickEdit` 옵션을 주면 한 번 클릭으로 시작한다.
- 편집 모드에 들어가면 정렬과 필터를 해제하고, 저장이나 취소 전까지 잠근다.
- 신규 행, 수정된 행, 삭제 표시 행은 색으로 구분한다.
- 수정한 값이 원본과 같아지면 수정 표시를 해제한다.
- 삭제 표시 행에 다시 [삭제]를 누르면 해제한다. 신규 행은 바로 제거한다.
- [저장]: 입력 중인 cell을 확정하고 검증한다. 오류 cell은 표시하고 전송하지 않는다.
- 저장 성공: 다시 조회하고 조회 모드로 돌아간다. 실패: 편집 내용을 유지하고 오류를 알린다.
- 저장 안 한 변경이 있는 상태에서 조회, 화면 이동, 새로고침을 하면 확인을 받는다.

**popup 모드** — 버튼: [생성] [수정] [삭제] [엑셀]
- [수정]은 1건 선택 시에만 활성화한다.
- [삭제]는 확인 팝업 후 바로 처리한다.
- 저장 실패 시 팝업과 입력값을 유지한다.

**엑셀**
- 화면의 데이터(정렬, 필터 반영)를 `{title}_YYYYMMDD.xlsx`로 받는다. 선택 컬럼은 제외하고 코드값은 화면에 보이는 label로 출력한다.
- 스타일: header 배경색 + 굵게 + 가운데 정렬, 전체 cell 테두리, 숫자 천 단위 구분, 날짜 가운데 정렬. 컬럼 폭은 grid를 따른다.
- 편집 모드에서는 비활성화한다.

**반응형**
- 검색 필드는 화면 폭에 따라 1, 2, 4열로 배치한다.
- 버튼 그룹은 줄바꿈한다. grid는 남은 높이를 채우되 최소 높이를 둔다.

**오류 처리**
- 조회, 저장 실패는 antd message로 알린다. 화면 render 오류는 route의 error 화면으로 처리한다.

## 검증

- `changes.ts`: 단위 테스트
- `BoardPage`: 조회, 일괄 저장, 저장 실패, 팝업 저장 통합 테스트
- 브라우저에서 예제 화면 2개 직접 확인 (엑셀 다운로드, 좁은 화면 포함)

## 작업 방식

- 커밋은 사용자가 한다. 커밋 메시지는 한글이며 husky + commitlint로 형식을 검사한다.

## 구현자 재량

컴포넌트 내부 props, 색상과 간격, mock data 내용, Tailwind와 antd의 CSS 우선순위 처리, `jsdom` 버전.
