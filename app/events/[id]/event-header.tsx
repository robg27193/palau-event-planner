"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { PlannedEvent } from "@/lib/supabase";
import type { BudgetSummary } from "@/lib/calc";
import { eventTypeLabel, formatDate, moneyRound } from "@/lib/labels";

// Title, tabs and the money summary shown at the top of every event page.
export default function EventHeader({
  event,
  summary,
}: {
  event: PlannedEvent;
  summary: BudgetSummary;
}) {
  const pathname = usePathname();
  const base = `/events/${event.id}`;
  const tabs = [
    { href: base, label: "Budget" },
    { href: `${base}/contributions`, label: "Contributions" },
    { href: `${base}/summary`, label: "Summary" },
  ];
  const covered = summary.shortfall <= 0;

  return (
    <>
      <header className="masthead event-masthead">
        <div>
          <p className="eyebrow">
            <span className="tag">{eventTypeLabel(event.type)}</span>
            {event.status === "closed" && <span className="tag muted">Closed</span>}
            <span className="hint">{formatDate(event.event_date)}</span>
          </p>
          <h1>{event.title}</h1>
          <p>
            {event.guest_count} guests · {event.days} {event.days === 1 ? "day" : "days"}
            {event.host_family ? ` · Host: ${event.host_family}` : ""}
          </p>
        </div>
      </header>

      <div className="stats">
        <div className="stat">
          <span className="label">Total cost</span>
          <strong>{moneyRound.format(summary.total)}</strong>
        </div>
        <div className="stat">
          <span className="label">Received</span>
          <strong>{moneyRound.format(summary.received)}</strong>
        </div>
        <div className="stat">
          <span className="label">Pledged</span>
          <strong>{moneyRound.format(summary.pledged)}</strong>
        </div>
        <div className={covered ? "stat good" : "stat warn"}>
          <span className="label">{covered ? "Surplus" : "Still needed"}</span>
          <strong>{moneyRound.format(Math.abs(summary.shortfall))}</strong>
        </div>
      </div>

      {!covered && summary.received + summary.pledged >= summary.total && summary.total > 0 && (
        <p className="banner no-print">
          Pledges cover the rest once they&apos;re received. Mark them received on the
          Contributions tab as money comes in.
        </p>
      )}

      <nav className="tabs no-print" aria-label="Event sections">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={pathname === t.href ? "tab active" : "tab"}
            aria-current={pathname === t.href ? "page" : undefined}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
