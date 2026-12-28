import test from "node:test";
import assert from "node:assert/strict";
import { requestedScent, selectProductVariant } from "../src/lib/noir-selection.js";

const scents = ["Green Apple", "Lemon", "Lychee", "Passion"].map((scent, index) => ({
  id: "v" + (index + 1), sku: "NOIR-DW50-" + (index + 1), scent, is_active: true,
  balances: { available: index }, price: 3 + index,
}));
const [apple, lemon, lychee, passion] = scents;

test("all four scent links select by SKU, independent of display order, name and stock", () => {
  for (const variant of scents) {
    const sku = requestedScent("?utm_source=page&scent=" + variant.sku);
    assert.equal(selectProductVariant([...scents].reverse(), sku), variant);
  }
  assert.equal(selectProductVariant(scents, apple.sku).balances.available, 0);
  assert.equal(selectProductVariant([{ ...lychee, sku: " noir-dw50-3 " }], requestedScent("?scent=noir-dw50-3")).id, lychee.id);
});

test("ordinary visits still prefer the first available variant, then the first sold out one", () => {
  assert.equal(selectProductVariant(scents, requestedScent("?utm_source=shop")), lemon);
  assert.equal(selectProductVariant([apple], requestedScent("")), apple);
  assert.equal(selectProductVariant(undefined, null), undefined);
});

test("missing, inactive, synthetic or ambiguous selections cannot silently switch to another scent", () => {
  for (const search of ["?scent=", "?scent=NOIR-DW50-8", "?scent=NOIR-DW50-1&scent=NOIR-DW50-3"]) {
    assert.equal(selectProductVariant(scents, requestedScent(search)), undefined);
  }
  assert.equal(selectProductVariant([lemon], lychee.sku), undefined);
  for (const variant of [{ ...apple, is_active: false }, { ...apple, id: null }]) {
    assert.equal(selectProductVariant([variant, lemon], apple.sku), undefined);
  }
  assert.equal(selectProductVariant([...scents, { ...lemon, id: "duplicate" }], lemon.sku), undefined);
});

test("manual choices win, but stock and prices follow current data and removed choices are blocked", () => {
  const choice = { id: passion.id, sku: passion.sku };
  const updated = { ...passion, balances: { available: 0 }, price: 4.25 };
  assert.equal(selectProductVariant([lemon, updated], lemon.sku, choice), updated);
  assert.equal(selectProductVariant([lemon], lemon.sku, choice), undefined);
  assert.equal(selectProductVariant([{ ...passion, sku: "REPLACED" }], lemon.sku, choice), undefined);
});
