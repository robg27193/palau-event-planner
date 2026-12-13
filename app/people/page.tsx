"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, type Contributor, type Group } from "@/lib/supabase";
import { useRequireUser } from "@/lib/use-require-user";
import ConfirmButton from "@/app/confirm-button";

type Person = Contributor & { contributions: { count: number }[] };

// Everyone you've typed in, as a contributor or as "paid out of pocket by",
// so typos and test names can be fixed or removed.
export default function PeoplePage() {
  const user = useRequireUser();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([
      supabase.from("contributors").select("*, contributions(count)").order("name"),
      supabase.from("groups").select("*").order("name"),
    ]).then(([p, g]) => {
      if (!active) return;
      if (p.error || g.error) return setError((p.error ?? g.error)!.message);
      setPeople(p.data as Person[]);
      setGroups(g.data as Group[]);
    });
    return () => {
      active = false;
    };
  }, [user]);

  async function rename(person: Person, name: string) {
    const clean = name.trim();
    if (!clean || clean === person.name) return;
    const { error } = await supabase.from("contributors").update({ name: clean }).eq("id", person.id);
    if (error) return setError(error.message);
    setError("");
    setPeople((list) => list && list.map((p) => (p.id === person.id ? { ...p, name: clean } : p)));
    setNote(`Renamed to ${clean}.`);
  }

  async function changeGroup(person: Person, groupId: string) {
    const group_id = groupId || null;
    const { error } = await supabase.from("contributors").update({ group_id }).eq("id", person.id);
    if (error) return setError(error.message);
    setError("");
    setPeople((list) => list && list.map((p) => (p.id === person.id ? { ...p, group_id } : p)));
  }

  async function removePerson(person: Person) {
    const { error } = await supabase.from("contributors").delete().eq("id", person.id);
    if (error) return setError(error.message);
    setError("");
    setPeople((list) => list && list.filter((p) => p.id !== person.id));
    setNote(`Deleted ${person.name}.`);
  }

  async function removeGroup(group: Group) {
    const { error } = await supabase.from("groups").delete().eq("id", group.id);
    if (error) return setError(error.message);
    setError("");
    setGroups((list) => list.filter((g) => g.id !== group.id));
    setPeople((list) => list && list.map((p) => (p.group_id === group.id ? { ...p, group_id: null } : p)));
    setNote(`Deleted group ${group.name}. Its people are kept, with no group.`);
  }

  const countOf = (p: Person) => p.contributions?.[0]?.count ?? 0;

  return (
    <main className="page">
      <header className="masthead">
        <div>
          <h1>People</h1>
          <p>
            Everyone you&apos;ve entered on the Budget or Contributions pages. Fix a typo, change their
            group, or delete names you don&apos;t need.
          </p>
        </div>
      </header>

      {error && <p className="alert" role="alert">{error}</p>}
      {note && <p className="banner" aria-live="polite">{note}</p>}
      {people === null && !error && <p className="hint">Loading…</p>}

      {people && people.length === 0 && (
        <div className="card empty">
          <p>No people yet. They appear here when you record a contribution or type who paid for a cost.</p>
          <Link href="/" className="primary">
            Go to your events
          </Link>
        </div>
      )}

      {people && people.length > 0 && (
        <section className="card people-list">
          {people.map((p) => (
            <div key={p.id} className="person-row">
              <input
                className="text-input"
                aria-label={`Name of ${p.name}`}
                defaultValue={p.name}
                maxLength={120}
                onBlur={(e) => rename(p, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                }}
              />
              <select
                className="text-input"
                aria-label={`Group for ${p.name}`}
                value={p.group_id ?? ""}
                onChange={(e) => changeGroup(p, e.target.value)}
              >
                <option value="">No group</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <span className="hint person-count">
                {countOf(p)} {countOf(p) === 1 ? "contribution" : "contributions"}
              </span>
              <ConfirmButton
                label="Delete"
                confirmLabel={countOf(p) > 0 ? `Yes, delete + ${countOf(p)} gifts` : "Yes, delete"}
                ariaLabel={`Delete ${p.name}`}
                onConfirm={() => removePerson(p)}
              />
            </div>
          ))}
          <p className="hint">
            Deleting a person also deletes their contributions and clears them from any &quot;paid out
            of pocket&quot; box. This can&apos;t be undone.
          </p>
        </section>
      )}

      {groups.length > 0 && (
        <section className="card people-list spaced-top">
          <h2>Groups</h2>
          {groups.map((g) => (
            <div key={g.id} className="person-row">
              <span className="group-name">{g.name}</span>
              <span className="hint person-count">
                {(people ?? []).filter((p) => p.group_id === g.id).length} people
              </span>
              <ConfirmButton
                label="Delete"
                confirmLabel="Yes, delete group"
                ariaLabel={`Delete group ${g.name}`}
                onConfirm={() => removeGroup(g)}
              />
            </div>
          ))}
          <p className="hint">Deleting a group keeps its people; they just have no group.</p>
        </section>
      )}
    </main>
  );
}
