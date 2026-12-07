import { toColDefs } from './columns';
import { excelStyles } from './excelStyles';

it("문자 컬럼은 '001' 같은 값이 숫자로 바뀌지 않게 엑셀에 문자열로 내보낸다", () => {
  const [code] = toColDefs<{ code: string }>([{ field: 'code' }], false);
  expect(code.cellClass).toBe('excelText');
  expect(excelStyles.find((style) => style.id === 'excelText')?.dataType).toBe('String');
});

it('select 컬럼 editor는 options를 받고 화면의 cellEditorParams와 합쳐진다', () => {
  const options = [{ label: '활성', value: 'ACTIVE' }];
  const [status] = toColDefs<{ status: string }>(
    [{ field: 'status', kind: 'select', options, cellEditorParams: { showSearch: true } }],
    true,
  );
  expect(status.cellEditorParams).toEqual({ options, showSearch: true });
});
