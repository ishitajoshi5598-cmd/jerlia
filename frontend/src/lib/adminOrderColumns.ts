export const ORDER_COLUMNS = [
  { key: "order", heading: "Order" },
  { key: "date", heading: "Date" },
  { key: "customer", heading: "Customer" },
  { key: "fulfilBy", heading: "Fulfil by" },
  { key: "items", heading: "Items" },
  { key: "total", heading: "Total" },
  { key: "payment", heading: "Payment" },
  { key: "fulfilment", heading: "Fulfilment" },
  { key: "deliveryStatus", heading: "Delivery status" },
  { key: "deliveryMethod", heading: "Delivery method" },
] as const;

export type OrderColumnKey = (typeof ORDER_COLUMNS)[number]["key"];
export const ALL_ORDER_COLUMNS: OrderColumnKey[] = ORDER_COLUMNS.map((column) => column.key);

const STORAGE_KEY = "jerlia-admin-order-columns";

export function readStoredOrderColumns(): OrderColumnKey[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return ALL_ORDER_COLUMNS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return ALL_ORDER_COLUMNS;
    return ALL_ORDER_COLUMNS.filter((key) => parsed.includes(key));
  } catch {
    return ALL_ORDER_COLUMNS;
  }
}

export function storeOrderColumns(columns: OrderColumnKey[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(columns));
  } catch {
    // Storage may be unavailable.
  }
}
