"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase, type EventStatus } from "@/lib/supabase";
import { useEventData } from "@/lib/use-event-data";
import { costByCategory, describeGoods, itemCost, reimbursementsDue, rollupByGroup, summarize } from "@/lib/calc";
import { money, PAYMENT_METHODS } from "@/lib/labels";
import EventHeader from "../event-header";
import StepNav from "../step-nav";
import ConfirmButton from "@/app/confirm-button";

export default function SummaryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, setData, error } = useEventData(id);
  const [actionError, setActionError] = useState("");

  if (error) return <main className="page"><p className="alert" role="alert">{error}</p></main>;
  if (!data) return <main className="page"><p className="hint">Loading…</p></main>;

  const { event, items, contributions, contributors, groups } = data;
  const summary = summarize(event, items, contributions);
  const categories = costByCategory(items, event);
  const rollups = rollupByGroup(contributions, contributors, groups);
  const reimbursements = reimbursementsDue(items, event, contributors);
  const customary = items.filter((i) => i.is_customary_payment);
  const personById = new Map(contributors.map((c) => [c.id, c]));
  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const record = [...contributions].sort((a, b) =>
    (personById.get(a.contributor_id)?.name ?? "").localeCompare(personById.get(b.contributor_id)?.name ?? ""),
  );

  async function setStatus(status: EventStatus) {
    const { error } = await supabase.from("events").update({ status }).eq("id", event.id);
    if (error) return setActionError(error.message);
    setData((d) => d && { ...d, event: { ...d.event, status } });
  }

  async function deleteEvent() {
    const { error } = await supabase.from("events").delete().eq("id", event.id);
    if (error) return setActionError(error.message);
    router.push("/");
  }

  return (
    <main className="page">
      <EventHeader event={event} summary={summary} />
      {actionError && <p className="alert" role="alert">{actionError}</p>}

      <div className="summary-actions no-print">
        <button type="button" className="primary" onClick={() => window.print()}>
          Print record
        </button>
        {event.status === "planning" ? (
          <button type="button" className="nav-button" onClick={() => setStatus("closed")}>
            Close event
          </button>
        ) : (
          <button type="button" className="nav-button" onClick={() => setStatus("planning")}>
            Reopen event
          </button>
        )}
        <ConfirmButton
          className="icon-button danger"
          label="Delete event"
          confirmLabel="Yes, delete event, budget and contributions"
          onConfirm={deleteEvent}
        />
      </div>

      <div className="summary-grid">
        <section className="card">
          <h2>Budget</h2>
          <dl className="breakdown">
            {categories.map((c) => (
              <div key={c.category}>
                <dt>{c.category}</dt>
                <dd>{money.format(c.cost)}</dd>
              </div>
            ))}
            <div>
              <dt>Buffer ({Number(event.contingency_pct)}%)</dt>
              <dd>{money.format(summary.contingency)}</dd>
            </div>
            <div className="total">
              <dt>Total cost</dt>
              <dd>{money.format(summary.total)}</dd>
            </div>
            <div>
              <dt>Money received</dt>
              <dd>{money.format(summary.received)}</dd>
            </div>
            {summary.pledged > 0 && (
              <div>
                <dt>Still pledged</dt>
                <dd>{money.format(summary.pledged)}</dd>
              </div>
            )}
            <div className="total">
              <dt>{summary.shortfall > 0 ? "Shortfall" : "Surplus"}</dt>
              <dd className={summary.shortfall > 0 ? "short" : "ok"}>{money.format(Math.abs(summary.shortfall))}</dd>
            </div>
          </dl>
        </section>

        <section className="card">
          <h2>Pay back</h2>
          {reimbursements.length === 0 ? (
            <p className="hint">Nobody to pay back. On the Budget tab, fill in &quot;Paid out of pocket by&quot; for costs a relative paid themselves.</p>
          ) : (
            <dl className="breakdown">
              {reimbursements.map((r) => (
                <div key={r.contributorId}>
                  <dt>
                    {r.name}
                    <span className="hint block">{r.items.join(", ")}</span>
                  </dt>
                  <dd>{money.format(r.amount)}</dd>
                </div>
              ))}
            </dl>
          )}

          {customary.length > 0 && (
            <>
              <h2 className="spaced">Customary payments</h2>
              <dl className="breakdown">
                {customary.map((c) => (
                  <div key={c.id}>
                    <dt>
                      {c.name}
                      <span className="hint block">
                        {c.pay_from || c.pay_to
                          ? `${c.pay_from || "Not set"} → ${c.pay_to || "Not set"}`
                          : "Add who pays whom on the Budget tab"}
                      </span>
                    </dt>
                    <dd>{money.format(itemCost(c, event))}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </section>

        <section className="card">
          <h2>By group</h2>
          {rollups.length === 0 ? (
            <p className="hint">No contributions yet.</p>
          ) : (
            <dl className="breakdown">
              {rollups.map((r) => (
                <div key={r.groupId ?? "none"}>
                  <dt>
                    {r.groupName}
                    {r.goods.length > 0 && <span className="hint block">{r.goods.join(", ")}</span>}
                  </dt>
                  <dd>{money.format(r.received + r.pledged)}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </div>

      <section className="card record">
        <h2>Contribution record</h2>
        <p className="hint">Keep this for the family&apos;s records. Goods are listed but not counted in the totals.</p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Group</th>
                <th>Gave</th>
                <th>How</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {record.map((c) => {
                const person = personById.get(c.contributor_id);
                return (
                  <tr key={c.id}>
                    <td>{person?.name ?? "Unknown"}</td>
                    <td>{person?.group_id ? groupName.get(person.group_id) : ""}</td>
                    <td className="num">{c.kind === "cash" ? money.format(Number(c.amount)) : describeGoods(c)}</td>
                    <td>
                      {c.kind === "cash" ? PAYMENT_METHODS.find((m) => m.value === c.method)?.label ?? c.note ?? "" : "Goods"}
                      {c.reference ? ` (${c.reference})` : ""}
                    </td>
                    <td>{c.status === "received" ? "Received" : "Pledged"}</td>
                  </tr>
                );
              })}
              {record.length === 0 && (
                <tr>
                  <td colSpan={5} className="hint">
                    No contributions recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <StepNav eventId={event.id} current="summary" />
    </main>
  );
}
