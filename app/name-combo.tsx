"use client";

import { useId, useState } from "react";

// A text box with our own dropdown of names. Unlike the browser's built-in
// suggestions (which Safari hides until you type), this shows the whole list
// as soon as the box is clicked, narrows it as you type, and offers to add a
// new name. Works the same in every browser and on phones.
export default function NameCombo({
  value,
  onChange,
  options,
  onPick,
  onCommit,
  placeholder,
  disabled,
  ariaLabel,
  required,
  newLabel = "Add new person",
}: {
  value: string;
  onChange: (text: string) => void;
  options: string[];
  onPick?: (name: string) => void;
  onCommit?: (text: string) => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  required?: boolean;
  newLabel?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const q = value.trim().toLowerCase();
  const matches = options.filter((o) => !q || o.toLowerCase().includes(q));
  const exact = options.some((o) => o.toLowerCase() === q);
  const showNew = q !== "" && !exact;
  // Rows: matching names, then (maybe) "Add new person".
  const rowCount = matches.length + (showNew ? 1 : 0);

  function pick(name: string) {
    onChange(name);
    onPick?.(name);
    setOpen(false);
    setActive(-1);
  }

  return (
    <div className="combo">
      <input
        className="text-input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={ariaLabel}
        autoComplete="off"
        maxLength={120}
        required={required}
        placeholder={placeholder}
        disabled={disabled}
        value={value}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onBlur={() => {
          setOpen(false);
          onCommit?.(value);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(rowCount - 1, i + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(-1, i - 1));
          } else if (e.key === "Escape") {
            setOpen(false);
          } else if (e.key === "Enter") {
            if (open && active >= 0 && active < matches.length) {
              e.preventDefault();
              pick(matches[active]);
            } else if (open && showNew && active === matches.length) {
              e.preventDefault();
              pick(value.trim());
            } else if (onCommit) {
              e.preventDefault();
              (e.target as HTMLInputElement).blur();
            }
          }
        }}
      />
      {open && !disabled && rowCount > 0 && (
        <ul className="combo-list" id={listId} role="listbox">
          {matches.map((name, i) => (
            <li
              key={name}
              role="option"
              aria-selected={i === active}
              className={i === active ? "combo-option active" : "combo-option"}
              // mousedown (not click) so the box doesn't lose focus first
              onMouseDown={(e) => {
                e.preventDefault();
                pick(name);
              }}
            >
              {name}
            </li>
          ))}
          {showNew && (
            <li
              role="option"
              aria-selected={active === matches.length}
              className={active === matches.length ? "combo-option new active" : "combo-option new"}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(value.trim());
              }}
            >
              + {newLabel}: <strong>{value.trim()}</strong>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
