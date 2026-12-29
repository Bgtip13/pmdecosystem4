import assert from "node:assert/strict";
import { compute } from "../src/lib/order/compute.ts";

const sale = (id: string, date: string, qty: number, unit: string | null, amount: number) => ({ id, active: true, customer_id: "t", product_id: "p", transaction_date: date, quantity: qty, original_unit: unit, sales_amount: amount, source_row_identifier: `x|${id}|1` });
// satuan sama, belum ada satuan dasar, terjual di hari yang sama dengan order
const s = compute([{ id: "p", base_unit: null, mixed_unit: false }], [], [sale("c", "2026-12-21", 6, "PCS", 60000)],
  [{ id: "o", customer_id: "t", order_date: "2026-12-21", created_at: "1", status: "WAITING" }],
  [{ id: "i", order_id: "o", product_id: "p", ordered_qty: 6, original_unit: "PCS", normalized_qty: null, unit_price_snapshot: null }]);
assert.equal(s.results[0].status, "FULFILLED");
console.log("Tes satuan sama lolos");
