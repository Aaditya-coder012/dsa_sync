import { useEffect, useState } from 'react';

export default function ContestSearch({ value, onChange, delay = 350 }) {
  const [text, setText] = useState(value || '');
  useEffect(() => { setText(value || ''); }, [value]);
  useEffect(() => {
    const trimmed = text.trim();
    if (trimmed === (value || '')) return undefined;
    const id = setTimeout(() => onChange(trimmed), delay);
    return () => clearTimeout(id);
  }, [text, value, delay]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <label htmlFor="contest-search" className="mb-1 block text-sm font-semibold">Search by title</label>
      <input id="contest-search" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Div. 2, Weekly" maxLength={100}
        className="w-full rounded-md border border-line bg-surface px-3 py-2 placeholder:text-muted/70" />
    </div>
  );
}
