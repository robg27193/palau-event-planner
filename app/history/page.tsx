"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  supabase,
  type Contribution,
  type Contributor,
  type Group,
  type PlannedEvent,
} from "@/lib/supabase";
import { useRequireUser } from "@/lib/use-require-user";
import { describeGoods } from "@/lib/calc";
import { eventTypeLabel, formatDate, money } from "@/lib/labels";

type Row = Contribution & {
  event: Pick<PlannedEvent, "id" | "title" | "type" | "event_date">;
};

// Reciprocity: what each person and family gave at past events, so you know
// what is appropriate to give back.
export default function HistoryPage() {
  const user = useRequireUser();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [people, setPeople] = useState<Contributor[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([
      supabase.from("contributions").select("*, event:events(id, title, type, event_date)"),
      supabase.from("contributors").select("*").order("name"),
      supabase.from("groups").select("*").order("name"),
    ]).then(([c, p, g]) => {
      if (!active) return;
      const failed = [c, p, g].find((r) => r.error);
      if (failed?.error) return setError(failed.error.message);
      setRows(c.data as Row[]);
      setPeople(p.data as Contributor[]);
      setGroups(g.data as Group[]);
    });
    return () => {
      active = false;
    };
  }, [user]);

  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const q = query.trim().toLowerCase();
  const matches = people.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.group_id && groupName.get(p.group_id)?.toLowerCase().includes(q)),
  );

  const byPerson = matches
    .map((p) => {
      const gifts = (rows ?? [])
        .filter((r) => r.contributor_id === p.id)
        .sort((a, b) => (b.event?.event_date ?? "").localeCompare(a.event?.event_date ?? ""));
      const cash = gifts
        .filter((g) => g.kind === "cash" && g.status === "received")
        .reduce((s, g) => s + Number(g.amount), 0);
      return { person: p, gifts, cash };
    })
    .filter((x) => x.gifts.length > 0);

  return (
    <main className="page">
      <header className="masthead">
        <div>
          <h1>Family history</h1>
          <p>Look up what a person or family gave at your past events, so you know what to give back.</p>
        </div>
      </header>

      {error && <p className="alert" role="alert">{error}</p>}

      <label className="field search">
        <span className="label">Search a name or group</span>
        <input
          className="text-input"
          type="search"
          placeholder="A person's name, or a group like Mother's side"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>

      {rows === null && !error && <p className="hint">Loading…</p>}

      {rows && byPerson.length === 0 && (
        <div className="card empty">
          <p>
            {q
              ? `No contributions found for "${query}".`
              : "No contributions recorded yet. They appear here once you add them to an event."}
          </p>
        </div>
      )}

      <ul className="history">
        {byPerson.map(({ person, gifts, cash }) => (
          <li key={person.id} className="card history-card">
            <div className="group-head">
              <div>
                <h3>{person.name}</h3>
                <span className="hint">{person.group_id ? groupName.get(person.group_id) : "No group"}</span>
              </div>
              <div className="history-total">
                <strong>{money.format(cash)}</strong>
                <span className="hint">
                  given across {new Set(gifts.map((g) => g.event_id)).size}{" "}
                  {new Set(gifts.map((g) => g.event_id)).size === 1 ? "event" : "events"}
                </span>
              </div>
            </div>
            <ul className="ledger">
              {gifts.map((g) => (
                <li key={g.id} className="ledger-row">
                  <div className="ledger-who">
                    <Link href={`/events/${g.event_id}/contributions`}>{g.event?.title ?? "Event"}</Link>
                    <span className="hint">
                      {g.event ? `${eventTypeLabel(g.event.type)} · ${formatDate(g.event.event_date)}` : ""}
                    </span>
                  </div>
                  <div className="ledger-what">
                    {g.kind === "cash" ? money.format(Number(g.amount)) : describeGoods(g)}
                  </div>
                  <div className="ledger-actions">
                    <span className={g.status === "received" ? "status received" : "status pledged"}>
                      {g.status === "received" ? "Received" : "Pledged"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </main>
  );
}
