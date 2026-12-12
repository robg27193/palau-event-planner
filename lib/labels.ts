import type { EventType, PaymentMethod, Unit } from "./supabase";

// Human-readable names for the codes stored in the database.

export const EVENT_TYPES: { value: EventType; label: string; blurb: string }[] = [
  { value: "funeral", label: "Funeral", blurb: "Multi-day gathering with large family contributions." },
  { value: "first_birth", label: "First-birth ceremony", blurb: "Ngasech: celebrating a mother's first child." },
  { value: "ocheraol", label: "Ocheraol", blurb: "Traditional money-raising, e.g. for a new house." },
  { value: "general", label: "Other event", blurb: "Birthday, graduation, church event, or anything else." },
];

export function eventTypeLabel(type: EventType): string {
  return EVENT_TYPES.find((t) => t.value === type)?.label ?? type;
}

export const UNITS: { value: Unit; label: string }[] = [
  { value: "flat", label: "each" },
  { value: "per_guest", label: "per guest" },
  { value: "per_day", label: "per day" },
  { value: "per_guest_per_day", label: "per guest, per day" },
];

export function unitLabel(unit: Unit): string {
  return UNITS.find((u) => u.value === unit)?.label ?? unit;
}

export const CATEGORIES = [
  "Food",
  "Drinks",
  "Rentals",
  "Entertainment",
  "Services",
  "Customary payment",
  "Other",
];

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "check", label: "Check" },
  { value: "bank", label: "Bank transfer" },
  { value: "mobile", label: "Mobile payment" },
];

export const GOODS_TYPES = [
  "Pig",
  "Fish",
  "Taro",
  "Tapioca",
  "Rice (bags)",
  "Drinks (cases)",
  "Prepared food",
  "Labor / helpers",
  "Other",
];

export const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export const moneyRound = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatDate(iso: string | null): string {
  if (!iso) return "No date set";
  // Dates are stored as YYYY-MM-DD; parse as local time so the day doesn't shift.
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { dateStyle: "medium" });
}
