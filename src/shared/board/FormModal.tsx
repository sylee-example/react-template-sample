import { Form, Modal } from 'antd';
import type { PopupProps } from './BoardPage';
import { FieldInput } from './FieldInput';
import { defaultValues, fromFormValues, toFormValues } from './fieldValues';
import type { Field, SearchValues } from './types';

type FormModalProps<T> = PopupProps<T> & { title: string; fields: Field[] };

// 비운 값도 전송해야 기존 값이 지워짐
function withEmptyValues(fields: Field[], values: SearchValues) {
  return Object.fromEntries(
    fields.map((field) => {
      const empty = field.type === 'number' || field.type === 'dateRange' ? null : '';
      return [field.name, values[field.name] ?? empty];
    }),
  );
}

export function FormModal<T>({ title, fields, mode, row, saving, onSubmit, onClose }: FormModalProps<T>) {
  const [form] = Form.useForm();

  return (
    <Modal
      open
      title={`${title} ${mode === 'create' ? '생성' : '수정'}`}
      okText='저장'
      cancelText='취소'
      confirmLoading={saving}
      cancelButtonProps={{ disabled: saving }}
      closable={!saving}
      maskClosable={false}
      onOk={() => form.submit()}
      onCancel={() => !saving && onClose()}
    >
      <Form
        form={form}
        name='popup' // 검색 form과 input id가 겹치지 않게
        layout='vertical'
        initialValues={toFormValues(fields, row ?? defaultValues(fields))}
        onFinish={(input: Record<string, unknown>) =>
          onSubmit(withEmptyValues(fields, fromFormValues(fields, input)) as Partial<T>)
        }
      >
        {fields.map((field) => (
          <Form.Item
            key={field.name}
            name={field.name}
            label={field.label}
            rules={[{ required: field.required, message: `${field.label}은(는) 필수입니다.` }]}
          >
            <FieldInput field={field} />
          </Form.Item>
        ))}
      </Form>
    </Modal>
  );
}
