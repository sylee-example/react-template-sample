import type { ExcelStyle } from 'ag-grid-community';

const line = { color: '#BFBFBF', lineStyle: 'Continuous', weight: 1 } as const;
const borders = { borderTop: line, borderBottom: line, borderLeft: line, borderRight: line };

// id 'header'는 모든 header, 'cell'은 모든 data cell에 자동 적용
export const excelStyles: ExcelStyle[] = [
  {
    id: 'header',
    interior: { color: '#D9E1F2', pattern: 'Solid' },
    font: { bold: true },
    alignment: { horizontal: 'Center', vertical: 'Center' },
    borders,
  },
  { id: 'cell', alignment: { vertical: 'Center' }, borders },
  { id: 'excelNumber', numberFormat: { format: '#,##0' } },
  { id: 'excelDate', alignment: { horizontal: 'Center', vertical: 'Center' } },
  { id: 'excelText', dataType: 'String' }, // '001' 같은 코드값이 숫자로 바뀌지 않게
];
