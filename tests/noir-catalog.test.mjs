import assert from "node:assert/strict";
import { test } from "node:test";
import { buildNoirCatalog, NOIR_SKUS } from "../src/lib/noir-catalog.js";

const [apple, lemon, lychee, passion] = NOIR_SKUS;
const variant = (sku, fields = {}) => ({
  id: `variant-${sku}`, is_active: true, sku, available: 5, price: "4.00", ...fields,
});
const regular = (_, v) => ({ final: Number(v.price) });
const usd = (amount) => `$${amount.toFixed(2)}`;

test("matches all four scents by active SKU, independent of product, language, order and aggregate stock", () => {
  const products = [
    { id: "alpha", status: "active", stock: 100, variants: [
      variant(" noir-dw50-4 ", { available: 0 }),
      variant(apple, { price: 2 }),
      variant(lychee, { is_active: false }),
      variant("NOIR-DW50-10"),
    ] },
    { id: "beta", name: "ទឹកលាងចាន", variants: [
      variant(lychee, { available: -1 }), variant(lemon, { available: 9 }),
    ] },
  ];
  const catalog = buildNoirCatalog(products, regular, usd);
  assert.deepEqual(catalog, {
    "NOIR-DW50-1": { href: "/product/alpha?scent=NOIR-DW50-1", available: true, priceText: "$2.00" },
    "NOIR-DW50-2": { href: "/product/beta?scent=NOIR-DW50-2", available: true, priceText: "$4.00" },
    "NOIR-DW50-3": { href: "/product/beta?scent=NOIR-DW50-3", available: false, priceText: "$4.00" },
    "NOIR-DW50-4": { href: "/product/alpha?scent=NOIR-DW50-4", available: false, priceText: "$4.00" },
  });
});

test("delegates live promotions, account eligibility and local currency to the store", () => {
  const v = variant(lemon, { discount_price: 3 });
  const product = { id: "x", category_id: "special", variants: [v] };
  const sale = (p, selected) => {
    assert.equal(p, product);
    assert.equal(selected, v);
    return { final: 2.25 };
  };
  const khr = (n) => `${n * 4000} ៛`;
  const member = (_, selected) => ({ final: selected.discount_price });
  assert.equal(buildNoirCatalog([product], sale, khr)[lemon].priceText, "9000 ៛");
  assert.equal(buildNoirCatalog([product], member, usd)[lemon].priceText, "$3.00");
});

test("loading, archived, inactive, invalid and ambiguous records link to the shop with no fabricated stock or price", () => {
  const pending = buildNoirCatalog(undefined, regular, usd);
  assert.equal(Object.keys(pending).length, 4);
  for (const item of Object.values(pending)) assert.deepEqual(item, { href: "/shop" });

  const products = [
    { id: "a", variants: [variant(apple), variant(lychee, { is_active: false }), variant(lemon, { id: null })] },
    { id: "b", variants: [variant(apple.toLowerCase())] },
    { id: "c", status: "archived", variants: [variant(lychee)] },
    { id: "../checkout", variants: [variant(passion)] },
    { id: "d", sku: lemon, stock: 20, product_variants: [variant(lemon)] },
  ];
  assert.deepEqual(buildNoirCatalog(products, regular, usd), pending);
});

test("distinguishes a legitimate zero price from an unknown or malformed price", () => {
  const products = [{ id: "p", variants: [
    variant(apple, { price: 0 }), variant(lemon, { price: null }),
    variant(lychee, { price: " " }), variant(passion, { price: "bad" }),
  ] }];
  const catalog = buildNoirCatalog(products, regular, usd);
  assert.equal(catalog[apple].priceText, "$0.00");
  for (const sku of [lemon, lychee, passion]) assert.equal(catalog[sku].priceText, undefined);
});

test("shows the regular price struck through only when the price paid is lower", () => {
  const v = variant(lemon, { price: "4.00" });
  const product = { id: "x", variants: [v] };
  const sale = () => ({ final: 2.8 });
  assert.equal(buildNoirCatalog([product], sale, usd)[lemon].wasText, "$4.00");
  assert.equal(buildNoirCatalog([product], regular, usd)[lemon].wasText, undefined);
  assert.equal(buildNoirCatalog([product], () => ({ final: 5 }), usd)[lemon].wasText, undefined);
});
