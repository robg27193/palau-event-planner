import type {
  Contribution,
  Contributor,
  Group,
  LineItem,
  PlannedEvent,
  Unit,
} from "./supabase";

// All the app's math lives here, as plain functions with no database calls,
// so it's easy to check by hand.

type EventSize = Pick<PlannedEvent, "guest_count" | "days">;

// How many times the unit price applies for one unit of this item.
export function unitMultiplier(unit: Unit, event: EventSize): number {
  const guests = Number(event.guest_count) || 0;
  const days = Number(event.days) || 0;
  switch (unit) {
    case "per_guest":
      return guests;
    case "per_day":
      return days;
    case "per_guest_per_day":
      return guests * days;
    default:
      return 1;
  }
}

export function itemCost(item: Pick<LineItem, "qty" | "unit_price" | "unit">, event: EventSize): number {
  return (Number(item.qty) || 0) * (Number(item.unit_price) || 0) * unitMultiplier(item.unit, event);
}

function cents(n: number): number {
  return Math.round(n * 100) / 100;
}

export type BudgetSummary = {
  subtotal: number;
  contingency: number;
  total: number;
  received: number;
  pledged: number;
  shortfall: number; // positive = still needed, negative = surplus
  goodsCount: number;
};

export function summarize(
  event: Pick<PlannedEvent, "guest_count" | "days" | "contingency_pct">,
  items: Pick<LineItem, "qty" | "unit_price" | "unit">[],
  contributions: Pick<Contribution, "kind" | "amount" | "status">[],
): BudgetSummary {
  const subtotal = items.reduce((sum, i) => sum + itemCost(i, event), 0);
  const contingency = subtotal * ((Number(event.contingency_pct) || 0) / 100);
  const total = subtotal + contingency;

  let received = 0;
  let pledged = 0;
  let goodsCount = 0;
  for (const c of contributions) {
    if (c.kind === "goods") {
      goodsCount += 1;
      continue;
    }
    const amount = Number(c.amount) || 0;
    if (c.status === "received") received += amount;
    else pledged += amount;
  }

  return {
    subtotal: cents(subtotal),
    contingency: cents(contingency),
    total: cents(total),
    received: cents(received),
    pledged: cents(pledged),
    shortfall: cents(total - received),
    goodsCount,
  };
}

// Totals for each category, largest first.
export function costByCategory(items: LineItem[], event: EventSize) {
  const map = new Map<string, number>();
  for (const i of items) {
    map.set(i.category, (map.get(i.category) ?? 0) + itemCost(i, event));
  }
  return [...map.entries()]
    .map(([category, cost]) => ({ category, cost: cents(cost) }))
    .sort((a, b) => b.cost - a.cost);
}

export type GroupRollup = {
  groupId: string | null;
  groupName: string;
  received: number;
  pledged: number;
  goods: string[];
};

// Cash and goods totals for each family group.
export function rollupByGroup(
  contributions: Contribution[],
  contributors: Contributor[],
  groups: Group[],
): GroupRollup[] {
  const contributorById = new Map(contributors.map((c) => [c.id, c]));
  const groupById = new Map(groups.map((g) => [g.id, g]));
  const rollups = new Map<string, GroupRollup>();

  for (const c of contributions) {
    const groupId = contributorById.get(c.contributor_id)?.group_id ?? null;
    const key = groupId ?? "none";
    let r = rollups.get(key);
    if (!r) {
      r = {
        groupId,
        groupName: groupId ? groupById.get(groupId)?.name ?? "Unknown group" : "No group",
        received: 0,
        pledged: 0,
        goods: [],
      };
      rollups.set(key, r);
    }
    if (c.kind === "goods") {
      r.goods.push(describeGoods(c));
    } else if (c.status === "received") {
      r.received += Number(c.amount) || 0;
    } else {
      r.pledged += Number(c.amount) || 0;
    }
  }

  return [...rollups.values()].sort((a, b) => b.received + b.pledged - (a.received + a.pledged));
}

export function describeGoods(c: Pick<Contribution, "goods_type" | "goods_qty" | "note">): string {
  const qty = c.goods_qty ? `${Number(c.goods_qty)} × ` : "";
  const type = c.goods_type || "Goods";
  return c.note ? `${qty}${type} (${c.note})` : `${qty}${type}`;
}

export type Reimbursement = {
  contributorId: string;
  name: string;
  amount: number;
  items: string[];
};

// Relatives who paid a line item out of pocket and should be paid back.
export function reimbursementsDue(
  items: LineItem[],
  event: EventSize,
  contributors: Contributor[],
): Reimbursement[] {
  const nameById = new Map(contributors.map((c) => [c.id, c.name]));
  const due = new Map<string, Reimbursement>();
  for (const i of items) {
    if (!i.paid_by_contributor_id) continue;
    const id = i.paid_by_contributor_id;
    let r = due.get(id);
    if (!r) {
      r = { contributorId: id, name: nameById.get(id) ?? "Unknown", amount: 0, items: [] };
      due.set(id, r);
    }
    r.amount = cents(r.amount + itemCost(i, event));
    r.items.push(i.name);
  }
  return [...due.values()].sort((a, b) => b.amount - a.amount);
}
