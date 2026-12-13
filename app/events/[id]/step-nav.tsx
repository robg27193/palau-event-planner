import Link from "next/link";

export type Step = "budget" | "contributions" | "summary";

// The three event pages in order, so organizers can move through them with Back / Next.
export const STEPS: { key: Step; label: string; path: string; next: string }[] = [
  { key: "budget", label: "Budget", path: "", next: "Plan what the event will cost." },
  { key: "contributions", label: "Contributions", path: "/contributions", next: "Record what families give." },
  { key: "summary", label: "Summary", path: "/summary", next: "See totals, who to pay back, and print." },
];

export default function StepNav({ eventId, current }: { eventId: string; current: Step }) {
  const i = STEPS.findIndex((s) => s.key === current);
  const prev = STEPS[i - 1];
  const next = STEPS[i + 1];
  const href = (path: string) => `/events/${eventId}${path}`;

  return (
    <nav className="step-nav no-print" aria-label="Move between steps">
      {prev ? (
        <Link href={href(prev.path)} className="nav-button">
          ← Back: {prev.label}
        </Link>
      ) : (
        <Link href="/" className="nav-button">
          ← All events
        </Link>
      )}
      {next ? (
        <Link href={href(next.path)} className="primary step-next">
          <span>
            Next: {i + 2}. {next.label} →
          </span>
          <small>{next.next}</small>
        </Link>
      ) : (
        <Link href="/" className="primary step-next">
          <span>Done: back to all events</span>
          <small>Everything is saved as you go.</small>
        </Link>
      )}
    </nav>
  );
}
