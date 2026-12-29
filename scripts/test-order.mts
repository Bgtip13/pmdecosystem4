import assert from "node:assert/strict";
import * as E from "../src/lib/order/engine.ts";

const sale = (id: string, productId: string, day: number, qty: number, price: number): E.Sale =>
  ({ id, customerId: "hippo", productId, date: `2026-12-${day}`, qty, amount: qty * price, unit: "PCS" });
const sales = [sale("h1","bolt",19,1,13000), sale("h2","vet",19,1,25000), sale("h3","wsk",19,1,18000),
  sale("s1","bolt",21,6,13000), sale("s2","vet",21,2,25000), sale("s3","bolt",22,4,14000)];
const items = ([["bolt",10],["vet",5],["wsk",12]] as const).map(([p, qty]): E.Item => {
  const base = { id: p, customerId: "hippo", productId: p, orderDate: "2026-12-20", createdAt: "1", qty, unit: "PCS" };
  return { ...base, price: E.priceAt(sales, base).price };
});
const r = E.reconcile(items, [...sales, ...sales]); // sinkron ganda
const get = (id: string) => r.results.find((x) => x.id === id)!;
assert.deepEqual(["bolt","vet","wsk"].map((i) => get(i).status), ["FULFILLED","PARTIAL","WAITING"]);
assert.equal(E.lostSales(r.results).total, 291000);
assert.equal(r.allocations.length, 3);

// FIFO: 12 pcs -> 10 ke order lama, 2 ke order berikutnya
const a = { ...items[0], id: "a" }, b = { ...items[0], id: "b", orderDate: "2026-12-21", qty: 5 };
assert.deepEqual(E.reconcile([b, a], [sale("x","bolt",22,12,1)]).results.map((x) => x.fulfilled), [10, 2]);
// harga ganda di tanggal sama: baris paling bawah
assert.equal(E.priceAt([{ ...sale("q","bolt",19,1,2), seq: 2 }, { ...sale("p","bolt",19,1,1), seq: 1 }], items[0]).price, 2);
// satuan tidak diketahui tidak direkonsiliasi
assert.equal(E.reconcile([a], [{ ...sales[3], unit: null }]).results[0].status, "UNIT_REVIEW");
assert.equal(E.priceAt([sale("o","bolt",18,1,1), { ...sale("n","bolt",19,1,2), unit: null }], items[0]).status, "UNIT_REVIEW");
assert.equal(E.toUnit("Kaleng"), "CAN");
// jual lebih banyak dari order: order ikut naik; transaksi tanggal lain tidak ditambahkan
const lebih = E.reconcile([a], [sale("m","bolt",21,12,1), sale("n2","bolt",22,5,1)]).results[0];
assert.deepEqual([lebih.qty, lebih.fulfilled, lebih.qtyAwal, lebih.status], [12, 12, 10, "FULFILLED"]);
const p = E.parseMessage("Order Hippo Petcare Kartasura: Bolt ikan 10; Mr Vet 5; Whiskas tuna 12; Pasir kucing lavender 4 sak.");
assert.deepEqual(p.map((x) => x.qty), [10, 5, 12, 4]);
assert.equal(p[3].unit, "SAK");
console.log("Semua tes order lolos");
