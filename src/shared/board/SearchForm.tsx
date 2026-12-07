import { Button, Col, Form, Row } from 'antd';
import { useEffect } from 'react';
import { FieldInput } from './FieldInput';
import { defaultValues, fromFormValues, toFormValues } from './fieldValues';
import type { Field, SearchValues } from './types';

type SearchFormProps = {
  fields: Field[];
  values: SearchValues;
  onSearch: (values: SearchValues) => void;
  onReset: () => void;
};

export function SearchForm({ fields, values, onSearch, onReset }: SearchFormProps) {
  const [form] = Form.useForm();
  const valuesKey = JSON.stringify(values);

  // URL이 바뀌면(뒤로 가기 포함) 입력값을 다시 채움
  useEffect(() => {
    form.setFieldsValue(toFormValues(fields, JSON.parse(valuesKey) as SearchValues));
    // fields는 화면 설정이라 값이 바뀔 때만 다시 채우면 됨
  }, [form, valuesKey]);

  const reset = () => {
    form.setFieldsValue(toFormValues(fields, defaultValues(fields)));
    onReset();
  };

  return (
    <Form form={form} name='search' layout='vertical' onFinish={(input: Record<string, unknown>) => onSearch(fromFormValues(fields, input))}>
      <Row gutter={12} align='bottom'>
        {fields.map((field) => (
          <Col key={field.name} xs={24} sm={12} lg={6}>
            <Form.Item
              name={field.name}
              label={field.label}
              rules={[{ required: field.required, message: `${field.label}은(는) 필수입니다.` }]}
              className='!mb-3'
            >
              <FieldInput field={field} />
            </Form.Item>
          </Col>
        ))}
        <Col flex='auto'>
          <div className='mb-3 flex justify-end gap-2'>
            <Button onClick={reset}>초기화</Button>
            <Button type='primary' htmlType='submit'>
              조회
            </Button>
          </div>
        </Col>
      </Row>
    </Form>
  );
}
