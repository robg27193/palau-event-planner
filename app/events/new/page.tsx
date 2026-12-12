"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, type EventType } from "@/lib/supabase";
import { useRequireUser } from "@/lib/use-require-user";
import { EVENT_TYPES, moneyRound } from "@/lib/labels";
import { TEMPLATES } from "@/lib/templates";
import { summarize } from "@/lib/calc";

export default function NewEventPage() {
  const router = useRouter();
  const user = useRequireUser();
  const [type, setType] = useState<EventType>("funeral");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [hostFamily, setHostFamily] = useState("");
  const [guests, setGuests] = useState(200);
  const [days, setDays] = useState(1);
  const [useTemplate, setUseTemplate] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const template = TEMPLATES[type];
  const estimate = summarize(
    { guest_count: guests, days, contingency_pct: 10 },
    useTemplate ? template : [],
    [],
  ).total;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError("");
    setBusy(true);

    const { data: event, error: eventError } = await supabase
      .from("events")
      .insert({
        type,
        title: title.trim(),
        event_date: date || null,
        host_family: hostFamily.trim() || null,
        guest_count: guests,
        days,
      })
      .select()
      .single();

    if (eventError || !event) {
      setBusy(false);
      setError(eventError?.message ?? "Couldn't create the event.");
      return;
    }

    if (useTemplate && template.length > 0) {
      // Every row must list the same columns: when rows are saved together, a column
      // missing from one row is sent as null for that row.
      const { error: itemsError } = await supabase.from("line_items").insert(
        template.map((t) => ({
          ...t,
          is_customary_payment: t.is_customary_payment ?? false,
          event_id: event.id,
        })),
      );
      if (itemsError) {
        // Don't leave a half-made event behind; the organizer can simply try again.
        await supabase.from("events").delete().eq("id", event.id);
        setBusy(false);
        setError(`Couldn't add the starting line items: ${itemsError.message}`);
        return;
      }
    }

    router.push(`/events/${event.id}`);
  }

  return (
    <main className="page narrow-wide">
      <header className="masthead">
        <div>
          <h1>New event</h1>
          <p>Pick the kind of event. We&apos;ll start your budget with typical costs.</p>
        </div>
      </header>

      <form className="card inputs" onSubmit={submit}>
        <fieldset className="field">
          <legend className="label">Type of event</legend>
          <div className="type-grid">
            {EVENT_TYPES.map((t) => (
              <label key={t.value} className={type === t.value ? "type-option active" : "type-option"}>
                <input
                  type="radio"
                  name="type"
                  value={t.value}
                  checked={type === t.value}
                  onChange={() => setType(t.value)}
                />
                <strong>{t.label}</strong>
                <span className="hint">{t.blurb}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span className="label">Event name</span>
          <input
            className="text-input"
            required
            maxLength={120}
            placeholder="e.g. Family funeral, December 2026"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <div className="row-2">
          <label className="field">
            <span className="label">Date</span>
            <input className="text-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="field">
            <span className="label">Host family</span>
            <input
              className="text-input"
              maxLength={120}
              placeholder="Optional"
              value={hostFamily}
              onChange={(e) => setHostFamily(e.target.value)}
            />
          </label>
        </div>

        <div className="row-2">
          <label className="field">
            <span className="label">Expected guests</span>
            <input
              className="text-input"
              type="number"
              min={0}
              max={100000}
              required
              value={guests}
              onChange={(e) => setGuests(Math.max(0, Number(e.target.value)))}
            />
          </label>
          <label className="field">
            <span className="label">Number of days</span>
            <input
              className="text-input"
              type="number"
              min={1}
              max={30}
              required
              value={days}
              onChange={(e) => setDays(Math.max(1, Number(e.target.value)))}
            />
          </label>
        </div>

        <label className="toggle">
          <input type="checkbox" checked={useTemplate} onChange={(e) => setUseTemplate(e.target.checked)} />
          Start with {template.length} typical line items (sample prices you can edit)
        </label>

        {useTemplate && (
          <p className="estimate">
            Starting estimate: <strong>{moneyRound.format(estimate)}</strong>
            <span className="hint"> including a 10% buffer for surprises</span>
          </p>
        )}

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="primary" disabled={busy || !user}>
          {busy ? "Creating…" : "Create event"}
        </button>
      </form>
    </main>
  );
}
