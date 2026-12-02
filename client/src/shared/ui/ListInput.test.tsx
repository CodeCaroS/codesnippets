import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ListInput } from './ListInput';

const Harness = () => {
  const [value, setValue] = useState<string[]>([]);
  return (
    <>
      <ListInput aria-label="Tags" onChange={setValue} prefix="#" value={value} />
      <output>{value.join('|')}</output>
      <button onClick={() => setValue([])} type="button">Clear</button>
    </>
  );
};

describe('ListInput', () => {
  afterEach(cleanup);

  it('accepts separators while typing and follows outside changes', () => {
    render(<Harness />);
    const input = screen.getByLabelText('Tags');

    fireEvent.change(input, { target: { value: '#ui, ' } });
    expect(input).toHaveValue('#ui, ');
    fireEvent.change(input, { target: { value: '#ui, css' } });
    expect(screen.getByText('ui|css')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(input).toHaveValue('');
  });
});
