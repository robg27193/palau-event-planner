"use client";

import { useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  value: number;
  onValueChange: (n: number) => void;
};

// A number box that can be emptied with backspace. While it's blank the app
// treats it as 0, but the box itself stays empty instead of snapping back to "0".
export default function NumberField({ value, onValueChange, className = "text-input", ...rest }: Props) {
  const [text, setText] = useState(String(value));
  const [shown, setShown] = useState(value);

  // The number changed from outside (e.g. loaded from the database): show it,
  // unless the box already means the same thing (like blank meaning 0).
  if (value !== shown) {
    setShown(value);
    if (Number(text || 0) !== value) setText(String(value));
  }

  return (
    <input
      {...rest}
      className={className}
      type="number"
      inputMode="decimal"
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const n = raw.trim() === "" ? 0 : Number(raw);
        if (!Number.isNaN(n)) {
          setShown(n);
          onValueChange(n);
        }
      }}
    />
  );
}
