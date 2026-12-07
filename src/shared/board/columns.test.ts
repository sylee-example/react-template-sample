import { toColDefs } from './columns';
import { excelStyles } from './excelStyles';

it("문자 컬럼은 '001' 같은 값이 숫자로 바뀌지 않게 엑셀에 문자열로 내보낸다", () => {
  const [code] = toColDefs<{ code: string }>([{ field: 'code' }], false);
  expect(code.cellClass).toBe('excelText');
  expect(excelStyles.find((style) => style.id === 'excelText')?.dataType).toBe('String');
});

it('select 컬럼은 입력 시작과 동시에 목록이 열리는 editor를 쓰고 label을 보여준다', () => {
  const [status] = toColDefs<{ status: string }>(
    [{ field: 'status', kind: 'select', options: [{ label: '활성', value: 'ACTIVE' }] }],
    true,
  );
  expect(status.cellEditor).toBe('agRichSelectCellEditor');
  expect(status.cellEditorParams.values).toEqual(['ACTIVE']);
  expect(status.cellEditorParams.formatValue('ACTIVE')).toBe('활성');
});
