import { Select } from 'antd';
import type { CustomCellEditorProps } from 'ag-grid-react';
import type { Option } from '../types';

export type SelectEditorProps = CustomCellEditorProps<unknown, string> & {
  options: Option[];
  showSearch?: boolean; // 항목이 많을 때 label로 검색
};

export function SelectEditor({ value, onValueChange, stopEditing, options, showSearch }: SelectEditorProps) {
  return (
    <Select
      autoFocus
      defaultOpen
      className='h-full w-full'
      options={options}
      showSearch={showSearch}
      optionFilterProp='label'
      value={value ?? undefined}
      // 목록은 cell 밖에 그려지므로 grid가 바깥 클릭으로 보지 않게 표시
      classNames={{ popup: { root: 'ag-custom-component-popup' } }}
      onSelect={(next: string) => {
        onValueChange(next);
        stopEditing();
      }}
    />
  );
}
