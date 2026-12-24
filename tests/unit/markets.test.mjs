import test from "node:test";
import assert from "node:assert/strict";
import {
  countries,
  currencies,
  minor,
  major,
  money,
  totals,
} from "../../src/lib/markets.ts";
test("shop prices round trip without floating point rounding", () => {
  for (const code of currencies)
    for (const n of [1, 125, 1000000000])
      assert.equal(minor(major(n, code), code), n);
  assert.equal(new Set(countries).size, 249);
  assert.equal(minor("10.05", "USD"), 1005);
  assert.equal(minor("1.005", "KWD"), 1005);
  assert.equal(money(1234), "RWF 1,234");
  for (const invalid of ["-1", "1.001", "1e2", "0x20", "", "1,000"])
    assert.equal(minor(invalid, "EUR"), null);
  assert.equal(minor("10.5", "JPY"), null);
});
test("cart aggregates only like currencies", () =>
  assert.equal(
    totals(
      [
        { currency: "USD", n: 50 },
        { currency: "JPY", n: 500 },
        { currency: "USD", n: 15 },
      ],
      (i) => i.n,
    ),
    "USD 0.65 · JPY 500",
  ));

import { convertedMinor } from "../../src/lib/markets.ts";
import { quote } from "../../src/lib/shipping.ts";
test("estimates convert minor units before rounding and reject unavailable rates", () => {
  const rows = [
    { currency: "USD", value: 1055 },
    { currency: "JPY", value: 150 },
  ];
  assert.equal(
    convertedMinor(rows, "EUR", { USD: 1, JPY: 150, EUR: 0.8 }),
    924,
  );
  assert.equal(
    convertedMinor(rows, "KWD", { USD: 1, JPY: 150, KWD: 0.3 }),
    3465,
  );
  assert.equal(convertedMinor(rows, "EUR", { USD: 1, EUR: 0.8 }), null);
});
test("flat shipping distinguishes quotes, zero and blocked destinations", () => {
  const shop = {
    country: "RW",
    domestic_fee: 0,
    international_fee: null,
    international_enabled: false,
    subtotal: 200,
  };
  assert.equal(quote(shop, "RW").fee, 0);
  assert.equal(quote(shop, "KE").allowed, false);
  assert.equal(quote({ ...shop, international_enabled: true }, "KE").fee, null);
  assert.equal(
    quote({ ...shop, international_fee: 40, international_enabled: true }, "KE")
      .total,
    240,
  );
});
