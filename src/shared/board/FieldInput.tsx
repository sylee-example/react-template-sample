import { DatePicker, Input, InputNumber, Select } from 'antd';
import type { Dayjs } from 'dayjs';
import type { Field } from './types';

// id, value, onChange는 antd Form.Item이 주입
type FieldInputProps = {
  field: Field;
  id?: string;
  value?: unknown;
  onChange?: (value: unknown) => void;
};

export function FieldInput({ field, id, value, onChange }: FieldInputProps) {
  switch (field.type) {
    case 'number':
      return <InputNumber id={id} className='!w-full' value={value as number | undefined} onChange={onChange} />;
    case 'select':
      return (
        <Select
          id={id}
          allowClear
          placeholder='전체'
          options={field.options}
          value={value as string | undefined}
          onChange={onChange}
        />
      );
    case 'date':
      return <DatePicker id={id} className='w-full' value={value as Dayjs | undefined} onChange={onChange} />;
    case 'dateRange':
      return (
        <DatePicker.RangePicker
          id={{ start: id }}
          className='w-full'
          value={value as [Dayjs, Dayjs] | undefined}
          onChange={onChange}
        />
      );
    default:
      return <Input id={id} allowClear value={value as string | undefined} onChange={onChange} />;
  }
}
