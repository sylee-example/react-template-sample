import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchForm } from './SearchForm';
import type { Field } from './types';

const fields: Field[] = [{ name: 'name', label: '이름', type: 'input' }];

it('Enter로 조회하고 [초기화]하면 입력값을 비운다', async () => {
  const user = userEvent.setup();
  const onSearch = vi.fn();
  const onReset = vi.fn();
  render(<SearchForm fields={fields} values={{}} onSearch={onSearch} onReset={onReset} />);

  await user.type(screen.getByLabelText('이름'), 'kim{Enter}');
  await vi.waitFor(() => expect(onSearch).toHaveBeenCalledWith({ name: 'kim' }));

  await user.click(screen.getByRole('button', { name: '초기화' }));
  expect(onReset).toHaveBeenCalled();
  expect(screen.getByLabelText('이름')).toHaveValue('');
});
