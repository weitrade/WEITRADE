import test from "node:test";
import assert from "node:assert/strict";
import { enUS } from "@clerk/localizations";
import { translator } from "../../src/i18n/translate.ts";
import { catalog } from "../../src/i18n/catalog.ts";
import { phrases } from "../../src/i18n/phrases.ts";
import { swKE } from "../../src/i18n/clerk-sw.ts";
import { regionLabels } from "../../src/i18n/regions.ts";

test("French and Swahili translations retain application placeholders", () => {
  const tokens = (s) => (s.match(/\{\d+\}/g) || []).sort();
  for (const [key, pair] of Object.entries({ ...catalog, ...phrases })) {
    assert.equal(pair.length, 2, key);
    for (const value of pair) {
      assert.ok(value.trim(), key);
      assert.deepEqual(tokens(value), tokens(key), key);
    }
  }
  assert.equal(Object.keys(regionLabels).length, 249);
});
test("Swahili authentication retains Clerk interpolation fields", () => {
  const tokens = (s) => (s.match(/\{\{.*?\}\}/g) || []).sort();
  function check(en, sw, path) {
    if (typeof sw === "string") {
      assert.deepEqual(tokens(sw), tokens(en), path);
      return;
    }
    for (const [key, value] of Object.entries(sw ?? {}))
      check(en[key], value, path + "." + key);
  }
  check(enUS, swKE, "Clerk");
});
test("dashboard, form validation and fallback preserve dynamic data", () => {
  const fr = translator("fr"),
    sw = translator("sw");
  assert.equal(fr("Dashboard"), "Tableau de bord");
  assert.equal(sw("Personal info"), "Taarifa binafsi");
  assert.match(
    fr("Business name must be at least 2 characters."),
    /au moins 2 caractères/,
  );
  assert.match(
    sw("Business name must be at least 2 characters."),
    /angalau herufi 2/,
  );
  assert.equal(sw.format(" {0} unread", ["42"]), " Hazijasomwa: 42");
  assert.equal(translator("en")("Dashboard"), "Dashboard");
  assert.equal(translator("unknown")("Dashboard"), "Dashboard");
  assert.equal(sw("Arbitrary Store 12"), "Arbitrary Store 12");
});
test("notifications translate order events and preserve private message previews", () => {
  assert.equal(
    translator("sw").notification(
      "order_status",
      "Order WT-55 is now shipped.",
    ),
    "Agizo WT-55 · limesafirishwa.",
  );
  assert.equal(
    translator("fr").notification(
      "order_created",
      "Order WT-55 has been placed.",
    ),
    "Commande WT-55 passée.",
  );
  assert.equal(
    translator("fr").notification("new_message", "Pending"),
    "Pending",
  );
});
