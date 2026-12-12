import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigured = Boolean(url && key);

// Browser-side client. The publishable key is safe to ship to the browser:
// row level security on every table limits each organizer to their own rows.
export const supabase = createClient(
  url ?? "http://localhost:54321",
  key ?? "missing-key",
);

// ---------- Row types (one per database table) ----------

export type EventType = "funeral" | "first_birth" | "ocheraol" | "general";
export type EventStatus = "planning" | "closed";
export type Unit = "flat" | "per_guest" | "per_day" | "per_guest_per_day";

export type PlannedEvent = {
  id: string;
  created_at: string;
  type: EventType;
  title: string;
  event_date: string | null;
  host_family: string | null;
  guest_count: number;
  days: number;
  contingency_pct: number;
  status: EventStatus;
};

export type LineItem = {
  id: string;
  event_id: string;
  category: string;
  name: string;
  vendor_id: string | null;
  qty: number;
  unit_price: number;
  unit: Unit;
  paid_by_contributor_id: string | null;
  is_customary_payment: boolean;
  pay_from: string | null;
  pay_to: string | null;
  created_at: string;
};

export type Vendor = {
  id: string;
  user_id: string | null;
  name: string;
  category: string;
  unit_price: number;
  unit: Unit;
  contact: string | null;
  is_sample: boolean;
};

export type Group = {
  id: string;
  name: string;
};

export type Contributor = {
  id: string;
  name: string;
  group_id: string | null;
};

export type ContributionKind = "cash" | "goods";
export type ContributionStatus = "pledged" | "received";
export type PaymentMethod = "cash" | "check" | "bank" | "mobile";

export type Contribution = {
  id: string;
  event_id: string;
  contributor_id: string;
  kind: ContributionKind;
  amount: number | null;
  goods_type: string | null;
  goods_qty: number | null;
  note: string | null;
  status: ContributionStatus;
  method: PaymentMethod | null;
  reference: string | null;
  created_at: string;
};
