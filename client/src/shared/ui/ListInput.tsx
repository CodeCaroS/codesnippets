import { useState } from 'react';
import type { InputHTMLAttributes } from 'react';

type ListInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  onChange: (value: string[]) => void;
  prefix?: string;
  value: string[];
};

const parse = (text: string, prefix: string): string[] => text
  .split(',')
  .map((item) => item.trim())
  .map((item) => (prefix && item.startsWith(prefix) ? item.slice(prefix.length) : item))
  .filter(Boolean);

/** Comma-separated list. Keeps the raw text while typing, so separators and spaces are not swallowed. */
export const ListInput = ({ onChange, prefix = '', value, ...props }: ListInputProps) => {
  const [text, setText] = useState('');
  const isCurrent = parse(text, prefix).join('\n') === value.join('\n');

  return (
    <input
      {...props}
      onChange={(event) => {
        setText(event.target.value);
        onChange(parse(event.target.value, prefix));
      }}
      value={isCurrent ? text : value.map((item) => `${prefix}${item}`).join(', ')}
    />
  );
};
