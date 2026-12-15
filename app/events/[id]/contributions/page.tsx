"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import {
  supabase,
  type Contribution,
  type ContributionKind,
  type ContributionStatus,
  type Contributor,
  type Group,
  type PaymentMethod,
} from "@/lib/supabase";
import { useEventData } from "@/lib/use-event-data";
import { describeGoods, itemCost, rollupByGroup, summarize } from "@/lib/calc";
import { GOODS_TYPES, money, PAYMENT_METHODS } from "@/lib/labels";
import EventHeader from "../event-header";
import StepNav from "../step-nav";
import ConfirmButton from "@/app/confirm-button";
import NameCombo from "@/app/name-combo";

const NEW_GROUP = "__new__";

export default function ContributionsPage() {
  const { id } = useParams<{ id: string }>();
  const { data, setData, error } = useEventData(id);
  const [actionError, setActionError] = useState("");

  if (error) return <main className="page"><p className="alert" role="alert">{error}</p></main>;
  if (!data) return <main className="page"><p className="hint">Loading…</p></main>;

  const { event, items, contributions, contributors, groups } = data;
  const summary = summarize(event, items, contributions);
  const rollups = rollupByGroup(contributions, contributors, groups);
  const contributorById = new Map(contributors.map((c) => [c.id, c]));
  const locked = event.status === "closed";

  async function toggleStatus(c: Contribution) {
    const status: ContributionStatus = c.status === "received" ? "pledged" : "received";
    const { error } = await supabase.from("contributions").update({ status }).eq("id", c.id);
    if (error) return setActionError(error.message);
    setData((d) => d && { ...d, contributions: d.contributions.map((x) => (x.id === c.id ? { ...x, status } : x)) });
  }

  async function remove(c: Contribution) {
    const { error } = await supabase.from("contributions").delete().eq("id", c.id);
    if (error) return setActionError(error.message);
    setData((d) => d && { ...d, contributions: d.contributions.filter((x) => x.id !== c.id) });
  }

  // Budget costs a relative paid for themselves (marked on the Budget tab).
  const outOfPocket = items
    .filter((i) => i.paid_by_contributor_id)
    .map((i) => ({
      item: i,
      person: contributorById.get(i.paid_by_contributor_id!),
      cost: Math.round(itemCost(i, event) * 100) / 100,
    }));

  // Turns "we owe them" into "it was their gift": records a received cash
  // contribution for the amount and removes the pay-back on the budget item.
  async function countAsContribution(itemId: string, personId: string, itemName: string, cost: number) {
    const { data: row, error } = await supabase
      .from("contributions")
      .insert({
        event_id: event.id,
        contributor_id: personId,
        kind: "cash",
        amount: cost,
        status: "received",
        method: null,
        note: `Paid directly for ${itemName}`.slice(0, 200),
      })
      .select()
      .single();
    if (error) return setActionError(error.message);
    const { error: itemError } = await supabase
      .from("line_items")
      .update({ paid_by_contributor_id: null })
      .eq("id", itemId);
    if (itemError) {
      // Undo the gift so the money isn't counted twice.
      await supabase.from("contributions").delete().eq("id", (row as Contribution).id);
      return setActionError(itemError.message);
    }
    setActionError("");
    setData(
      (d) =>
        d && {
          ...d,
          contributions: [...d.contributions, row as Contribution],
          items: d.items.map((i) => (i.id === itemId ? { ...i, paid_by_contributor_id: null } : i)),
        },
    );
  }

  function onAdded(c: Contribution, person: Contributor, group: Group | null) {
    setData(
      (d) =>
        d && {
          ...d,
          contributions: [...d.contributions, c],
          contributors: d.contributors.some((p) => p.id === person.id)
            ? d.contributors.map((p) => (p.id === person.id ? person : p))
            : [...d.contributors, person],
          groups: group && !d.groups.some((g) => g.id === group.id) ? [...d.groups, group] : d.groups,
        },
    );
  }

  return (
    <main className="page">
      <EventHeader event={event} summary={summary} />
      {actionError && <p className="alert" role="alert">{actionError}</p>}

      <div className="budget-layout">
        {!locked ? (
          <AddContribution
            eventId={event.id}
            contributors={contributors}
            groups={groups}
            onAdded={onAdded}
          />
        ) : (
          <p className="banner">This event is closed. Reopen it on the Summary tab to add contributions.</p>
        )}

        <section className="items">
          {outOfPocket.length > 0 && (
            <div className="card item-group out-of-pocket">
              <div className="group-head">
                <h3>Paid out of pocket (from the Budget tab)</h3>
                <span className="hint">
                  {money.format(outOfPocket.reduce((s, o) => s + o.cost, 0))} to pay back
                </span>
              </div>
              <p className="hint">
                These relatives paid for a cost themselves. By default they get paid back from the
                money collected. If it was their gift instead, count it as their contribution.
              </p>
              <ul className="ledger">
                {outOfPocket.map(({ item, person, cost }) => (
                  <li key={item.id} className="ledger-row">
                    <div className="ledger-who">
                      <strong>{person?.name ?? "Unknown"}</strong>
                      <span className="hint">Paid for {item.name}</span>
                    </div>
                    <div className="ledger-what">{money.format(cost)}</div>
                    <div className="ledger-actions">
                      <span className="status pledged">To pay back</span>
                      {!locked && person && (
                        <button
                          type="button"
                          className="nav-button"
                          onClick={() => countAsContribution(item.id, person.id, item.name, cost)}
                        >
                          Count as their contribution
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <h2>Ledger</h2>
          {rollups.length === 0 && (
            <div className="card empty">
              <p>No contributions yet. Record pledges as families announce them, then mark them received.</p>
            </div>
          )}
          {rollups.map((r) => {
            const rows = contributions.filter(
              (c) => (contributorById.get(c.contributor_id)?.group_id ?? null) === r.groupId,
            );
            return (
              <div key={r.groupId ?? "none"} className="card item-group">
                <div className="group-head">
                  <h3>{r.groupName}</h3>
                  <span className="hint">
                    {money.format(r.received)} received
                    {r.pledged > 0 && ` · ${money.format(r.pledged)} pledged`}
                    {r.goods.length > 0 && ` · ${r.goods.length} goods`}
                  </span>
                </div>
                <ul className="ledger">
                  {rows.map((c) => (
                    <li key={c.id} className="ledger-row">
                      <div className="ledger-who">
                        <strong>{contributorById.get(c.contributor_id)?.name ?? "Unknown"}</strong>
                        <span className="hint">
                          {c.kind === "cash"
                            ? [
                                PAYMENT_METHODS.find((m) => m.value === c.method)?.label,
                                c.reference && `Ref ${c.reference}`,
                                c.note,
                              ]
                                .filter(Boolean)
                                .join(" · ")
                            : "Goods (not counted in the budget)"}
                        </span>
                      </div>
                      <div className="ledger-what">
                        {c.kind === "cash" ? money.format(Number(c.amount)) : describeGoods(c)}
                      </div>
                      <div className="ledger-actions">
                        <button
                          type="button"
                          className={c.status === "received" ? "status received" : "status pledged"}
                          disabled={locked}
                          onClick={() => toggleStatus(c)}
                          title={c.status === "received" ? "Click to mark as pledged" : "Click to mark as received"}
                        >
                          {c.status === "received" ? "✓ Received" : "Pledged"}
                        </button>
                        {!locked && (
                          <ConfirmButton
                            label="Delete"
                            confirmLabel="Yes, delete"
                            ariaLabel="Delete contribution"
                            onConfirm={() => remove(c)}
                          />
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      </div>
      <StepNav eventId={event.id} current="contributions" />
    </main>
  );
}

function AddContribution({
  eventId,
  contributors,
  groups,
  onAdded,
}: {
  eventId: string;
  contributors: Contributor[];
  groups: Group[];
  onAdded: (c: Contribution, person: Contributor, group: Group | null) => void;
}) {
  const [name, setName] = useState("");
  const [groupChoice, setGroupChoice] = useState("");
  const [newGroup, setNewGroup] = useState("");
  const [kind, setKind] = useState<ContributionKind>("cash");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [reference, setReference] = useState("");
  const [goodsType, setGoodsType] = useState(GOODS_TYPES[0]);
  const [goodsQty, setGoodsQty] = useState("1");
  const [status, setStatus] = useState<ContributionStatus>("received");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedNote, setSavedNote] = useState("");

  const existing = contributors.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());

  // Picking a known person fills in their group.
  function onNameChange(value: string) {
    setName(value);
    const match = contributors.find((c) => c.name.toLowerCase() === value.trim().toLowerCase());
    if (match) setGroupChoice(match.group_id ?? "");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSavedNote("");
    setBusy(true);
    try {
      // 1. Find or create the group.
      let group: Group | null = groups.find((g) => g.id === groupChoice) ?? null;
      if (groupChoice === NEW_GROUP) {
        const groupName = newGroup.trim();
        group = groups.find((g) => g.name.toLowerCase() === groupName.toLowerCase()) ?? null;
        if (!group) {
          const { data, error } = await supabase.from("groups").insert({ name: groupName }).select().single();
          if (error) throw error;
          group = data as Group;
        }
      }

      // 2. Find or create the person, keeping their group up to date.
      let person: Contributor;
      if (existing) {
        person = existing;
        if ((existing.group_id ?? null) !== (group?.id ?? null)) {
          const { data, error } = await supabase
            .from("contributors")
            .update({ group_id: group?.id ?? null })
            .eq("id", existing.id)
            .select()
            .single();
          if (error) throw error;
          person = data as Contributor;
        }
      } else {
        const { data, error } = await supabase
          .from("contributors")
          .insert({ name: name.trim(), group_id: group?.id ?? null })
          .select()
          .single();
        if (error) throw error;
        person = data as Contributor;
      }

      // 3. Record the contribution.
      const { data, error } = await supabase
        .from("contributions")
        .insert({
          event_id: eventId,
          contributor_id: person.id,
          kind,
          amount: kind === "cash" ? Number(amount) : null,
          method: kind === "cash" ? method : null,
          reference: kind === "cash" ? reference.trim() || null : null,
          goods_type: kind === "goods" ? goodsType : null,
          goods_qty: kind === "goods" ? Number(goodsQty) || null : null,
          status,
          note: note.trim() || null,
        })
        .select()
        .single();
      if (error) throw error;

      onAdded(data as Contribution, person, group);
      // Keep the group selected (now as an existing group) for the next family member.
      setGroupChoice(group?.id ?? "");
      setNewGroup("");
      setName("");
      setAmount("");
      setReference("");
      setNote("");
      setGoodsQty("1");
      setSavedNote(`✓ Saved. ${person.name} is now in the ledger and in Family history.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : (err as { message?: string }).message ?? "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card settings inputs" onSubmit={submit}>
      <h2>Record a contribution</h2>

      <label className="field">
        <span className="label">Who</span>
        <NameCombo
          required
          ariaLabel="Who"
          placeholder="Click to pick someone, or type a new name"
          value={name}
          onChange={onNameChange}
          options={contributors.map((c) => c.name)}
        />
        {existing ? (
          <span className="hint">Known contributor. Their past gifts show on the History page.</span>
        ) : (
          name.trim() && <span className="hint">New person. They&apos;ll be added when you save.</span>
        )}
      </label>

      <label className="field">
        <span className="label">Group</span>
        <select className="text-input" value={groupChoice} onChange={(e) => setGroupChoice(e.target.value)}>
          <option value="">No group</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
          <option value={NEW_GROUP}>+ New group…</option>
        </select>
        {groupChoice === NEW_GROUP && (
          <input
            className="text-input"
            required
            maxLength={80}
            placeholder="e.g. Mother's side, In-laws, a clan or village"
            value={newGroup}
            onChange={(e) => setNewGroup(e.target.value)}
          />
        )}
      </label>

      <div className="segmented" role="group" aria-label="Kind of contribution">
        <button type="button" className={kind === "cash" ? "chip active" : "chip"} onClick={() => setKind("cash")}>
          Money
        </button>
        <button type="button" className={kind === "goods" ? "chip active" : "chip"} onClick={() => setKind("goods")}>
          Goods or help
        </button>
      </div>

      {kind === "cash" ? (
        <>
          <label className="field">
            <span className="label">Amount ($)</span>
            <input
              className="text-input"
              type="number"
              min={0}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <div className="row-2">
            <label className="field">
              <span className="label">Paid by</span>
              <select className="text-input" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="label">Reference</span>
              <input
                className="text-input"
                maxLength={100}
                placeholder="Optional"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </label>
          </div>
        </>
      ) : (
        <div className="row-2">
          <label className="field">
            <span className="label">What</span>
            <select className="text-input" value={goodsType} onChange={(e) => setGoodsType(e.target.value)}>
              {GOODS_TYPES.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="label">How many</span>
            <input
              className="text-input"
              type="number"
              min={0}
              step="any"
              value={goodsQty}
              onChange={(e) => setGoodsQty(e.target.value)}
            />
          </label>
        </div>
      )}

      <label className="field">
        <span className="label">Note</span>
        <input
          className="text-input"
          maxLength={200}
          placeholder="Optional, e.g. brought by cousin from Guam"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>

      <div className="segmented" role="group" aria-label="Status">
        <button type="button" className={status === "received" ? "chip active" : "chip"} onClick={() => setStatus("received")}>
          Received
        </button>
        <button type="button" className={status === "pledged" ? "chip active" : "chip"} onClick={() => setStatus("pledged")}>
          Pledged (promised)
        </button>
      </div>

      {error && <p className="alert" role="alert">{error}</p>}
      <button type="submit" className="primary" disabled={busy}>
        {busy ? "Saving…" : "Save contribution"}
      </button>
      <p className="hint" aria-live="polite">
        {savedNote || "Each contribution is saved as soon as you click Save. You don't need to close the event."}
      </p>
    </form>
  );
}
