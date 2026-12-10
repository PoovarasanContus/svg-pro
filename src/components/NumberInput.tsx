import { useEffect, useState, type KeyboardEvent } from 'react';

interface NumberInputProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
  onChange: (nextValue: number) => void;
}

export function NumberInput({
  value,
  min = -Infinity,
  max = Infinity,
  step = 1,
  className = '',
  onChange,
}: NumberInputProps) {
  const [draft, setDraft] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  const commit = (raw: string) => {
    const parsed = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, parsed));
    setDraft(String(clamped));
    if (clamped !== value) {
      onChange(clamped);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commit(draft);
      (e.currentTarget as HTMLInputElement).blur();
    } else if (e.key === 'Escape') {
      setDraft(String(value));
      (e.currentTarget as HTMLInputElement).blur();
    }
  };

  return (
    <input
      type="number"
      min={Number.isFinite(min) ? min : undefined}
      max={Number.isFinite(max) ? max : undefined}
      step={step}
      value={draft}
      onFocus={() => setIsFocused(true)}
      onBlur={() => {
        setIsFocused(false);
        commit(draft);
      }}
      onKeyDown={handleKeyDown}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === '') return;
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
          onChange(parsed);
        }
      }}
      className={className}
    />
  );
}

