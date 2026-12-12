import type { EventType, Unit } from "./supabase";

// Starting line items for each event type. Prices are SAMPLE estimates in USD,
// meant to be corrected by the organizer with real quotes.

export type TemplateItem = {
  category: string;
  name: string;
  qty: number;
  unit: Unit;
  unit_price: number;
  is_customary_payment?: boolean;
};

const basics: TemplateItem[] = [
  { category: "Food", name: "Meals (plate lunches)", qty: 1, unit: "per_guest_per_day", unit_price: 10 },
  { category: "Drinks", name: "Water and soft drinks", qty: 1, unit: "per_guest_per_day", unit_price: 2.5 },
  { category: "Rentals", name: "Chairs", qty: 1, unit: "per_guest_per_day", unit_price: 1 },
  { category: "Rentals", name: "Tables", qty: 20, unit: "per_day", unit_price: 8 },
  { category: "Rentals", name: "Tents", qty: 3, unit: "per_day", unit_price: 75 },
];

export const TEMPLATES: Record<EventType, TemplateItem[]> = {
  funeral: [
    ...basics,
    { category: "Food", name: "Pig", qty: 2, unit: "flat", unit_price: 400 },
    { category: "Food", name: "Rice (50 lb bags)", qty: 8, unit: "flat", unit_price: 35 },
    { category: "Drinks", name: "Ice", qty: 10, unit: "per_day", unit_price: 5 },
    { category: "Rentals", name: "Generator and sound", qty: 1, unit: "per_day", unit_price: 150 },
    { category: "Services", name: "Church service offering", qty: 1, unit: "flat", unit_price: 200 },
    { category: "Services", name: "Burial and grave preparation", qty: 1, unit: "flat", unit_price: 500 },
    { category: "Customary payment", name: "Customary payment", qty: 1, unit: "flat", unit_price: 1000, is_customary_payment: true },
  ],
  first_birth: [
    ...basics,
    { category: "Food", name: "Pig", qty: 1, unit: "flat", unit_price: 400 },
    { category: "Food", name: "Taro and tapioca", qty: 1, unit: "flat", unit_price: 250 },
    { category: "Rentals", name: "Decorations", qty: 1, unit: "flat", unit_price: 300 },
    { category: "Entertainment", name: "Band or DJ", qty: 1, unit: "per_day", unit_price: 400 },
    { category: "Customary payment", name: "Customary payment", qty: 1, unit: "flat", unit_price: 1500, is_customary_payment: true },
  ],
  ocheraol: [
    ...basics,
    { category: "Food", name: "Pig", qty: 1, unit: "flat", unit_price: 400 },
    { category: "Entertainment", name: "MC and sound system", qty: 1, unit: "flat", unit_price: 300 },
    { category: "Customary payment", name: "Customary payment", qty: 1, unit: "flat", unit_price: 500, is_customary_payment: true },
  ],
  general: [...basics],
};
