"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, type Contribution, type LineItem, type PlannedEvent } from "@/lib/supabase";
import { useRequireUser } from "@/lib/use-require-user";
import { summarize } from "@/lib/calc";
import { eventTypeLabel, formatDate, moneyRound } from "@/lib/labels";

type EventRow = PlannedEvent & {
  line_items: Pick<LineItem, "qty" | "unit_price" | "unit">[];
  contributions: Pick<Contribution, "kind" | "amount" | "status">[];
};

export default function EventsPage() {
  const user = useRequireUser();
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    supabase
      .from("events")
      .select("*, line_items(qty, unit_price, unit), contributions(kind, amount, status)")
      .order("event_date", { ascending: false, nullsFirst: true })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setError(error.message);
        else setEvents(data as EventRow[]);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const planning = events?.filter((e) => e.status === "planning") ?? [];
  const closed = events?.filter((e) => e.status === "closed") ?? [];

  return (
    <main className="page">
      <header className="masthead">
        <div>
          <h1>Your events</h1>
          <p>Budgets, contributions and family history for every gathering you organize.</p>
        </div>
        <Link href="/events/new" className="primary">
          + New event
        </Link>
      </header>

      {error && (
        <p className="alert" role="alert">
          Couldn&apos;t load your events: {error}
        </p>
      )}
      {!error && events === null && <p className="hint">Loading…</p>}

      {events && events.length === 0 && (
        <div className="card empty">
          <h2>No events yet</h2>
          <p className="hint">
            Start with a template for a funeral, first-birth ceremony or ocheraol. You get a
            budget with typical costs that you can adjust.
          </p>
          <Link href="/events/new" className="primary">
            Plan your first event
          </Link>
        </div>
      )}

      {planning.length > 0 && <EventList title="Planning" events={planning} />}
      {closed.length > 0 && <EventList title="Closed" events={closed} />}
    </main>
  );
}

function EventList({ title, events }: { title: string; events: EventRow[] }) {
  return (
    <section className="section">
      <h2 className="section-title">{title}</h2>
      <ul className="event-list">
        {events.map((e) => {
          const s = summarize(e, e.line_items, e.contributions);
          const pct = s.total > 0 ? Math.min(100, (s.received / s.total) * 100) : 0;
          return (
            <li key={e.id}>
              <Link href={`/events/${e.id}`} className="card event-card">
                <div className="event-card-top">
                  <span className="tag">{eventTypeLabel(e.type)}</span>
                  <span className="hint">{formatDate(e.event_date)}</span>
                </div>
                <h3>{e.title}</h3>
                <p className="hint">
                  {e.guest_count} guests · {e.days} {e.days === 1 ? "day" : "days"}
                  {e.host_family ? ` · ${e.host_family}` : ""}
                </p>
                <div className="progress" aria-hidden="true">
                  <span style={{ width: `${pct}%` }} />
                </div>
                <p className="event-card-money">
                  <strong>{moneyRound.format(s.received)}</strong> received of{" "}
                  {moneyRound.format(s.total)}
                  {s.total === 0 ? (
                    <span className="hint"> · no costs added yet</span>
                  ) : s.shortfall > 0 ? (
                    <span className="short"> · {moneyRound.format(s.shortfall)} still needed</span>
                  ) : (
                    <span className="ok"> · fully covered</span>
                  )}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
