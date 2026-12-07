import { Button } from 'antd';
import type { ReactNode } from 'react';

export type ToolbarAction = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  type?: 'primary' | 'default';
  danger?: boolean;
};

export function GridToolbar({ actions, extra }: { actions: ToolbarAction[]; extra?: ReactNode }) {
  return (
    <div className='flex flex-wrap justify-end gap-2'>
      {extra}
      {actions.map(({ label, ...props }) => (
        <Button key={label} {...props}>
          {label}
        </Button>
      ))}
    </div>
  );
}
