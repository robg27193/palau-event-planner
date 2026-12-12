"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase, type Contributor, type LineItem, type PlannedEvent, type Unit } from "@/lib/supabase";
import { useEventData } from "@/lib/use-event-data";
import { costByCategory, itemCost, summarize, unitMultiplier } from "@/lib/calc";
import { CATEGORIES, money, moneyRound, UNITS } from "@/lib/labels";
import EventHeader from "./event-header";
import ConfirmButton from "@/app/confirm-button";

export default function BudgetPage() {
  const { id } = useParams<{ id: string }>();
  const { data, setData, error } = useEventData(id);
  const [saveError, setSaveError] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");

  if (error) return <main className="page"><p className="alert" role="alert">{error}</p></main>;
  if (!data) return <main className="page"><p className="hint">Loading…</p></main>;

  const { event, items, contributions, contributors } = data;
  const summary = summarize(event, items, contributions);
  const categories = costByCategory(items, event);
  const locked = event.status === "closed";

  // Runs a database change and keeps the "Saving… / Saved" note up to date.
  async function track(run: () => PromiseLike<{ error: { message: string } | null }>, what: string) {
    setSaveState("saving");
    const { error } = await run();
    if (error) {
      setSaveState("idle");
      setSaveError(`Couldn't save ${what}: ${error.message}`);
      return false;
    }
    setSaveError("");
    setSaveState("saved");
    return true;
  }

  // Change the page right away; the database is updated when the field loses focus.
  function patchItem(itemId: string, patch: Partial<LineItem>) {
    setData((d) => d && { ...d, items: d.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) });
  }

  async function saveItem(item: LineItem) {
    await track(() => supabase
      .from("line_items")
      .update({
        name: item.name,
        category: item.category,
        qty: Number(item.qty) || 0,
        unit: item.unit,
        unit_price: Number(item.unit_price) || 0,
        paid_by_contributor_id: item.paid_by_contributor_id,
        pay_from: item.pay_from,
        pay_to: item.pay_to,
      })
      .eq("id", item.id), `"${item.name}"`);
  }

  async function deleteItem(item: LineItem) {
    const ok = await track(() => supabase.from("line_items").delete().eq("id", item.id), `"${item.name}"`);
    if (ok) setData((d) => d && { ...d, items: d.items.filter((i) => i.id !== item.id) });
  }

  // Adds a person (no group) so they can be chosen as "who paid".
  async function addPerson(name: string): Promise<Contributor | null> {
    const { data: row, error } = await supabase
      .from("contributors")
      .insert({ name: name.trim() })
      .select()
      .single();
    if (error) {
      setSaveError(`Couldn't add ${name}: ${error.message}`);
      return null;
    }
    const person = row as Contributor;
    setData((d) => d && { ...d, contributors: [...d.contributors, person].sort((a, b) => a.name.localeCompare(b.name)) });
    return person;
  }

  function patchEvent(patch: Partial<PlannedEvent>) {
    setData((d) => d && { ...d, event: { ...d.event, ...patch } });
  }

  async function saveEvent() {
    await track(
      () =>
        supabase
          .from("events")
          .update({
            guest_count: Number(event.guest_count) || 0,
            days: Math.max(1, Number(event.days) || 1),
            contingency_pct: Number(event.contingency_pct) || 0,
          })
          .eq("id", event.id),
      "the event size",
    );
  }

  async function addItem(newItem: Omit<LineItem, "id" | "created_at" | "event_id">) {
    setSaveState("saving");
    const { data: row, error } = await supabase
      .from("line_items")
      .insert({ ...newItem, event_id: event.id })
      .select()
      .single();
    if (error) {
      setSaveState("idle");
      setSaveError(error.message);
      return false;
    }
    setSaveState("saved");
    setData((d) => d && { ...d, items: [...d.items, row as LineItem] });
    return true;
  }

  // Keep the category order of the CATEGORIES list, then any custom ones.
  const grouped = [...new Set([...CATEGORIES, ...items.map((i) => i.category)])]
    .map((c) => ({ category: c, items: items.filter((i) => i.category === c) }))
    .filter((g) => g.items.length > 0);

  return (
    <main className="page">
      <EventHeader event={event} summary={summary} />

      {saveError && <p className="alert" role="alert">{saveError}</p>}
      {locked && (
        <p className="banner">This event is closed. Reopen it on the Summary tab to make changes.</p>
      )}

      <div className="budget-layout">
        <section className="card settings">
          <h2>Event size</h2>
          <p className="hint">Per-guest and per-day costs update when you change these.</p>
          <div className="row-3">
            <label className="field">
              <span className="label">Guests</span>
              <input
                className="text-input"
                type="number"
                min={0}
                disabled={locked}
                value={event.guest_count}
                onChange={(e) => patchEvent({ guest_count: Number(e.target.value) })}
                onBlur={saveEvent}
              />
            </label>
            <label className="field">
              <span className="label">Days</span>
              <input
                className="text-input"
                type="number"
                min={1}
                max={30}
                disabled={locked}
                value={event.days}
                onChange={(e) => patchEvent({ days: Number(e.target.value) })}
                onBlur={saveEvent}
              />
            </label>
            <label className="field">
              <span className="label">Buffer %</span>
              <input
                className="text-input"
                type="number"
                min={0}
                max={100}
                disabled={locked}
                value={event.contingency_pct}
                onChange={(e) => patchEvent({ contingency_pct: Number(e.target.value) })}
                onBlur={saveEvent}
              />
            </label>
          </div>
          <dl className="breakdown">
            <div>
              <dt>Line items</dt>
              <dd>{money.format(summary.subtotal)}</dd>
            </div>
            <div>
              <dt>Buffer ({Number(event.contingency_pct)}%)</dt>
              <dd>{money.format(summary.contingency)}</dd>
            </div>
            <div className="total">
              <dt>Total</dt>
              <dd>{money.format(summary.total)}</dd>
            </div>
          </dl>
          <p className="hint explain">
            <strong>What&apos;s the buffer?</strong> Extra money set aside for surprises, like more guests
            than expected, prices going up, or a forgotten item. {Number(event.contingency_pct)}% of{" "}
            {money.format(summary.subtotal)} adds {money.format(summary.contingency)}. Set it to 0 if
            you don&apos;t want one.
          </p>
          {categories.length > 0 && (
            <div className="bars">
              {categories.map((c) => (
                <div key={c.category} className="bar-row">
                  <span>{c.category}</span>
                  <span className="bar">
                    <span style={{ width: `${summary.subtotal ? (c.cost / summary.subtotal) * 100 : 0}%` }} />
                  </span>
                  <span className="num">{moneyRound.format(c.cost)}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="items">
          <div className="items-head">
            <div>
              <h2>Budget</h2>
              <span className="hint save-status" aria-live="polite">
                {saveState === "saving"
                  ? "Saving…"
                  : saveState === "saved"
                    ? "✓ All changes saved"
                    : "Changes save automatically"}
              </span>
            </div>
            {!locked && (
              <Link href={`/vendors?event=${event.id}`} className="nav-button">
                Browse vendors
              </Link>
            )}
          </div>

          {grouped.length === 0 && (
            <div className="card empty">
              <p>No costs yet. Add a line item below or pick a vendor.</p>
            </div>
          )}

          {grouped.map((g) => (
            <div key={g.category} className="card item-group">
              <h3>{g.category}</h3>
              {g.items.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  event={event}
                  contributors={contributors}
                  locked={locked}
                  onPatch={(patch) => patchItem(item.id, patch)}
                  onSave={saveItem}
                  onDelete={() => deleteItem(item)}
                  onAddPerson={addPerson}
                />
              ))}
            </div>
          ))}

          {!locked && <AddItemForm onAdd={addItem} />}
        </section>
      </div>
    </main>
  );
}

function ItemRow({
  item,
  event,
  contributors,
  locked,
  onPatch,
  onSave,
  onDelete,
  onAddPerson,
}: {
  item: LineItem;
  event: PlannedEvent;
  contributors: Contributor[];
  locked: boolean;
  onPatch: (patch: Partial<LineItem>) => void;
  onSave: (item: LineItem) => void;
  onDelete: () => void;
  onAddPerson: (name: string) => Promise<Contributor | null>;
}) {
  const mult = unitMultiplier(item.unit, event);
  const save = () => onSave(item);
  const [addingPerson, setAddingPerson] = useState(false);
  const [newPerson, setNewPerson] = useState("");
  const payer = contributors.find((c) => c.id === item.paid_by_contributor_id);

  function setPayer(paid_by_contributor_id: string | null) {
    onPatch({ paid_by_contributor_id });
    onSave({ ...item, paid_by_contributor_id });
  }

  async function addAndSetPayer() {
    if (!newPerson.trim()) return;
    const person = await onAddPerson(newPerson);
    if (!person) return;
    setPayer(person.id);
    setAddingPerson(false);
    setNewPerson("");
  }

  return (
    <div className="item-row">
      <input
        className="text-input item-name"
        aria-label="Item name"
        disabled={locked}
        value={item.name}
        onChange={(e) => onPatch({ name: e.target.value })}
        onBlur={save}
      />
      <div className="item-numbers">
        <label className="mini">
          <span>Qty</span>
          <input
            className="text-input"
            type="number"
            min={0}
            step="any"
            disabled={locked}
            value={item.qty}
            onChange={(e) => onPatch({ qty: Number(e.target.value) })}
            onBlur={save}
          />
        </label>
        <label className="mini">
          <span>Price ($)</span>
          <input
            className="text-input"
            type="number"
            min={0}
            step="0.01"
            disabled={locked}
            value={item.unit_price}
            onChange={(e) => onPatch({ unit_price: Number(e.target.value) })}
            onBlur={save}
          />
        </label>
        <label className="mini">
          <span>Unit</span>
          <select
            className="text-input"
            disabled={locked}
            value={item.unit}
            onChange={(e) => {
              const unit = e.target.value as Unit;
              onPatch({ unit });
              onSave({ ...item, unit });
            }}
          >
            {UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
          </select>
        </label>
        <div className="item-cost">
          <strong>{money.format(itemCost(item, event))}</strong>
          {mult !== 1 && (
            <span className="hint">
              {Number(item.qty)} × {money.format(Number(item.unit_price))} × {mult}
            </span>
          )}
        </div>
      </div>

      {item.is_customary_payment && (
        <div className="item-extra">
          <label className="mini grow">
            <span>Paid from (family or side)</span>
            <input
              className="text-input"
              placeholder="e.g. Husband's side"
              disabled={locked}
              value={item.pay_from ?? ""}
              onChange={(e) => onPatch({ pay_from: e.target.value || null })}
              onBlur={save}
            />
          </label>
          <label className="mini grow">
            <span>Paid to (family or side)</span>
            <input
              className="text-input"
              placeholder="e.g. Wife's side"
              disabled={locked}
              value={item.pay_to ?? ""}
              onChange={(e) => onPatch({ pay_to: e.target.value || null })}
              onBlur={save}
            />
          </label>
        </div>
      )}

      <div className="item-extra">
        <label className={payer ? "mini grow payer set" : "mini grow payer"}>
          <span>Did someone pay for this out of their own pocket?</span>
          <select
            className="text-input"
            disabled={locked}
            value={addingPerson ? "__new__" : item.paid_by_contributor_id ?? ""}
            onChange={(e) => {
              if (e.target.value === "__new__") {
                setAddingPerson(true);
                return;
              }
              setAddingPerson(false);
              setPayer(e.target.value || null);
            }}
          >
            <option value="">No, paid from event funds</option>
            {contributors.map((c) => (
              <option key={c.id} value={c.id}>
                Yes, {c.name} paid (pay them back)
              </option>
            ))}
            <option value="__new__">Yes, someone else…</option>
          </select>
        </label>
        {!locked && (
          <ConfirmButton
            label="Remove"
            confirmLabel="Yes, remove"
            ariaLabel={`Remove ${item.name}`}
            onConfirm={onDelete}
          />
        )}
      </div>

      {addingPerson && (
        <div className="item-extra">
          <input
            className="text-input"
            autoFocus
            maxLength={120}
            placeholder="Their name"
            aria-label="Name of the person who paid"
            value={newPerson}
            onChange={(e) => setNewPerson(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addAndSetPayer();
              }
            }}
          />
          <button type="button" className="nav-button" onClick={addAndSetPayer} disabled={!newPerson.trim()}>
            Save
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={() => {
              setAddingPerson(false);
              setNewPerson("");
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {payer && (
        <p className="payback-note">
          Pay back <strong>{payer.name}</strong> {money.format(itemCost(item, event))}. Listed on the
          Summary tab.
        </p>
      )}
    </div>
  );
}

function AddItemForm({
  onAdd,
}: {
  onAdd: (item: Omit<LineItem, "id" | "created_at" | "event_id">) => Promise<boolean>;
}) {
  const [category, setCategory] = useState("Food");
  const [name, setName] = useState("");
  const [qty, setQty] = useState(1);
  const [unit, setUnit] = useState<Unit>("flat");
  const [price, setPrice] = useState(0);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const ok = await onAdd({
      category,
      name: name.trim(),
      qty,
      unit,
      unit_price: price,
      vendor_id: null,
      paid_by_contributor_id: null,
      is_customary_payment: category === "Customary payment",
      pay_from: null,
      pay_to: null,
    });
    setBusy(false);
    if (ok) {
      setName("");
      setQty(1);
      setPrice(0);
    }
  }

  return (
    <form className="card add-form" onSubmit={submit}>
      <h3>Add a cost</h3>
      <div className="add-grid">
        <label className="field">
          <span className="label">Category</span>
          <select className="text-input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="field grow">
          <span className="label">What is it?</span>
          <input
            className="text-input"
            required
            maxLength={120}
            placeholder="e.g. Fish for dinner"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="label">Qty</span>
          <input className="text-input" type="number" min={0} step="any" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
        </label>
        <label className="field">
          <span className="label">Price ($)</span>
          <input className="text-input" type="number" min={0} step="0.01" value={price} onChange={(e) => setPrice(Number(e.target.value))} />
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
      </div>
      <button type="submit" className="primary" disabled={busy}>
        {busy ? "Adding…" : "Add to budget"}
      </button>
    </form>
  );
}
