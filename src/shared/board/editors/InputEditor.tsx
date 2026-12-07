import { Input, type InputRef } from 'antd';
import type { CustomCellEditorProps } from 'ag-grid-react';
import { useEffect, useRef } from 'react';

// 영문, 숫자, 기호만 처리. 한글은 IME 조합이 깨지지 않게 제외
const PRINTABLE = /^[\x20-\x7e]$/;

function typedValue(eventKey: string | null): string | undefined {
  if (eventKey === 'Backspace' || eventKey === 'Delete') return '';
  return eventKey && PRINTABLE.test(eventKey) ? eventKey : undefined;
}

export function InputEditor({ value, onValueChange, eventKey }: CustomCellEditorProps<unknown, string>) {
  const inputRef = useRef<InputRef>(null);

  useEffect(() => {
    // 글자를 눌러 편집을 시작하면 그 글자부터 새로 입력, 그 외에는 전체 선택
    const typed = typedValue(eventKey);
    if (typed !== undefined) onValueChange(typed);
    inputRef.current?.focus({ cursor: typed === undefined ? 'all' : 'end' });
  }, []);

  return (
    <Input
      ref={inputRef}
      className='h-full !rounded-none'
      value={value ?? ''}
      onChange={(event) => onValueChange(event.target.value)}
    />
  );
}
