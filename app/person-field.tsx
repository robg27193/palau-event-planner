"use client";

import { useState } from "react";
import type { Contributor } from "@/lib/supabase";
import NameCombo from "./name-combo";

// Type or pick a person's name. Names already used anywhere (budget or
// contributions) are listed; a new name is saved as a person once and then
// listed everywhere. Leaving it blank means "nobody".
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
  const nameOf = (id: string | null) => people.find((p) => p.id === id)?.name ?? "";
  const [text, setText] = useState(nameOf(valueId));
  const [shownId, setShownId] = useState(valueId);
  const [busy, setBusy] = useState(false);

  // The chosen person changed from outside: show their name.
  if (valueId !== shownId) {
    setShownId(valueId);
    setText(nameOf(valueId));
  }

  async function commit(raw: string) {
    const name = raw.trim();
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
      setText(created.name);
      onPick(created.id);
    }
  }

  return (
    <NameCombo
      value={text}
      onChange={setText}
      options={people.map((p) => p.name)}
      onPick={commit}
      onCommit={commit}
      placeholder={placeholder}
      disabled={disabled || busy}
      ariaLabel={ariaLabel}
    />
  );
}
