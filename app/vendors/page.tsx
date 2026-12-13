"use client";

import NumberField from "@/app/number-field";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase, type PlannedEvent, type Unit, type Vendor } from "@/lib/supabase";
import { useRequireUser } from "@/lib/use-require-user";
import { CATEGORIES, money, unitLabel, UNITS } from "@/lib/labels";
import ConfirmButton from "@/app/confirm-button";

// useSearchParams (reading ?event=… from the address) must sit inside Suspense.
export default function VendorsPage() {
  return (
    <Suspense fallback={<main className="page"><p className="hint">Loading…</p></main>}>
      <Vendors />
    </Suspense>
  );
}

function Vendors() {
  const user = useRequireUser();
  const params = useSearchParams();
  const [vendors, setVendors] = useState<Vendor[] | null>(null);
  const [events, setEvents] = useState<Pick<PlannedEvent, "id" | "title">[]>([]);
  const [eventId, setEventId] = useState(params.get("event") ?? "");
  const [category, setCategory] = useState("All");
  const [error, setError] = useState("");
  const [added, setAdded] = useState<{ vendor: string; eventId: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([
      supabase.from("vendors").select("*").order("category").order("name"),
      supabase.from("events").select("id, title").eq("status", "planning").order("created_at", { ascending: false }),
    ]).then(([v, e]) => {
      if (!active) return;
      if (v.error || e.error) return setError((v.error ?? e.error)!.message);
      setVendors(v.data as Vendor[]);
      setEvents(e.data);
      setEventId((current) => current || e.data[0]?.id || "");
    });
    return () => {
      active = false;
    };
  }, [user]);

  async function addToEvent(v: Vendor) {
    if (!eventId) return;
    const { error } = await supabase.from("line_items").insert({
      event_id: eventId,
      category: v.category,
      name: v.name.replace(/^Sample: /, ""),
      vendor_id: v.id,
      qty: 1,
      unit: v.unit,
      unit_price: v.unit_price,
    });
    if (error) return setError(error.message);
    setError("");
    setAdded({ vendor: v.name.replace(/^Sample: /, ""), eventId });
  }

  async function deleteVendor(v: Vendor) {
    const { error } = await supabase.from("vendors").delete().eq("id", v.id);
    if (error) return setError(error.message);
    setVendors((list) => list && list.filter((x) => x.id !== v.id));
  }

  const shown = (vendors ?? []).filter((v) => category === "All" || v.category === category);
  const usedCategories = ["All", ...new Set((vendors ?? []).map((v) => v.category))];

  return (
    <main className="page">
      <header className="masthead">
        <div>
          <h1>Vendors</h1>
          <p>
            Caterers, rentals and entertainment. Add one to an event and its price goes into the
            budget; contact them yourself to book.
          </p>
        </div>
      </header>

      {error && <p className="alert" role="alert">{error}</p>}
      {added && (
        <p className="banner">
          Added {added.vendor} to the budget.{" "}
          <Link href={`/events/${added.eventId}`}>Back to the budget →</Link>
        </p>
      )}

      <div className="toolbar card">
        <label className="field">
          <span className="label">Add vendors to</span>
          <select className="text-input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
            {events.length === 0 && <option value="">No events in planning</option>}
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </label>
        <div className="chips" role="group" aria-label="Filter by category">
          {usedCategories.map((c) => (
            <button
              key={c}
              type="button"
              className={category === c ? "chip active" : "chip"}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {vendors === null && !error && <p className="hint">Loading…</p>}

      <ul className="vendor-grid">
        {shown.map((v) => (
          <li key={v.id} className="card vendor-card">
            <div className="event-card-top">
              <span className="tag">{v.category}</span>
              {v.is_sample ? <span className="tag muted">Sample</span> : <span className="tag mine">Yours</span>}
            </div>
            <h3>{v.name.replace(/^Sample: /, "")}</h3>
            <p className="vendor-price">
              <strong>{money.format(Number(v.unit_price))}</strong> <span className="hint">{unitLabel(v.unit)}</span>
            </p>
            {v.contact && <p className="hint">{v.contact}</p>}
            <div className="vendor-actions">
              <button type="button" className="primary" disabled={!eventId} onClick={() => addToEvent(v)}>
                Add to event
              </button>
              {!v.is_sample && (
                <ConfirmButton label="Delete" confirmLabel="Yes, delete" onConfirm={() => deleteVendor(v)} />
              )}
            </div>
          </li>
        ))}
      </ul>

      <AddVendorForm onAdded={(v) => setVendors((list) => [...(list ?? []), v])} />
    </main>
  );
}

function AddVendorForm({ onAdded }: { onAdded: (v: Vendor) => void }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Food");
  const [price, setPrice] = useState(0);
  const [unit, setUnit] = useState<Unit>("flat");
  const [contact, setContact] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase
      .from("vendors")
      .insert({ name: name.trim(), category, unit_price: price, unit, contact: contact.trim() || null })
      .select()
      .single();
    setBusy(false);
    if (error) return setError(error.message);
    setError("");
    onAdded(data as Vendor);
    setName("");
    setPrice(0);
    setContact("");
  }

  return (
    <form className="card add-form" onSubmit={submit}>
      <h2>Add your own vendor</h2>
      <p className="hint">Got a quote from someone? Save it here to reuse for future events.</p>
      <div className="add-grid">
        <label className="field grow">
          <span className="label">Name</span>
          <input className="text-input" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span className="label">Category</span>
          <select className="text-input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="label">Price ($)</span>
          <NumberField className="text-input" min={0} step="0.01" value={price} onValueChange={(n) => setPrice(n)} />
        </label>
        <label className="field">
          <span className="label">Unit</span>
          <select className="text-input" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
            {UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field grow">
          <span className="label">Contact</span>
          <input
            className="text-input"
            maxLength={200}
            placeholder="Phone, Facebook page…"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />
        </label>
      </div>
      {error && <p className="alert" role="alert">{error}</p>}
      <button type="submit" className="primary" disabled={busy}>
        {busy ? "Saving…" : "Save vendor"}
      </button>
    </form>
  );
}
