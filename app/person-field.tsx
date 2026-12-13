"use client";

import { useId, useState } from "react";
import type { Contributor } from "@/lib/supabase";

// Type a person's name. Names already used anywhere (budget or contributions)
// are suggested; a new name is saved as a person once and then suggested
// everywhere. Leaving it blank means "nobody".
export default function PersonField({
  people,
  valueId,
  onPick,
  onCreate,
  placeholder,
  disabled,
  ariaLabel,
}: {
  people: Contributor[];
  valueId: string | null;
  onPick: (id: string | null) => void;
  onCreate: (name: string) => Promise<Contributor | null>;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const listId = useId();
  const nameOf = (id: string | null) => people.find((p) => p.id === id)?.name ?? "";
  const [text, setText] = useState(nameOf(valueId));
  const [shownId, setShownId] = useState(valueId);
  const [busy, setBusy] = useState(false);

  // The chosen person changed from outside: show their name.
  if (valueId !== shownId) {
    setShownId(valueId);
    setText(nameOf(valueId));
  }

  async function commit() {
    const name = text.trim();
    if (name === nameOf(valueId)) return; // nothing changed
    if (!name) {
      setShownId(null);
      onPick(null);
      return;
    }
    const match = people.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (match) {
      setShownId(match.id);
      setText(match.name);
      onPick(match.id);
      return;
    }
    setBusy(true);
    const created = await onCreate(name);
    setBusy(false);
    if (created) {
      setShownId(created.id);
      onPick(created.id);
    }
  }

  return (
    <>
      <input
        className="text-input"
        list={listId}
        maxLength={120}
        placeholder={placeholder}
        aria-label={ariaLabel}
        disabled={disabled || busy}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
      <datalist id={listId}>
        {people.map((p) => (
          <option key={p.id} value={p.name} />
        ))}
      </datalist>
    </>
  );
}
