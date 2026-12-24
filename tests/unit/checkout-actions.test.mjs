import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

test("checkout validates first, keeps the retry key, and redirects only on success", async (t) => {
  const fixture =
    "data:text/javascript," +
    encodeURIComponent(`
    export const calls = [], paths = [];
    export const revalidatePath = path => paths.push(path);
    export const redirect = path => { throw new Error("redirect " + path); };
    export const createClient = async () => ({
      rpc(name, args) {
        calls.push([name, args]);
        return calls.length === 1
          ? { error: { message: "internal database detail" } }
          : { data: [{ id: "order-one" }, { id: "order-two" }] };
      }
    });
  `);
  const hook = registerHooks({
    resolve(name, context, next) {
      if (
        ["next/navigation", "next/cache", "@/lib/supabase/server"].includes(
          name,
        )
      ) {
        return { url: fixture, shortCircuit: true };
      }
      return next(name, context);
    },
  });
  t.after(() => hook.deregister());
  const { checkoutAction } = await import("../../src/lib/orders/actions.ts");
  const { calls, paths } = await import(fixture);
  const form = new FormData();
  const key = crypto.randomUUID();
  form.set("idempotencyKey", key);
  form.set("contactName", "  Test Buyer  ");
  form.set("contactEmail", "test@example.invalid");
  form.set("deliveryAddress", "     ");
  form.set("total", "1");
  assert.match(await checkoutAction(form), /address/);
  assert.equal(calls.length, 0);
  form.set("deliveryAddress", "Sample street");
  form.set("deliveryCountry", "ZZ");
  assert.match(await checkoutAction(form), /address/);
  assert.equal(calls.length, 0);
  form.delete("deliveryCountry");
  const message = await checkoutAction(form);
  assert.match(message, /check your orders/i);
  assert.doesNotMatch(message, /internal database detail/);
  assert.deepEqual(paths, []);
  await assert.rejects(
    checkoutAction(form),
    /redirect \/customer\/orders\/order-one/,
  );
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], calls[1]);
  assert.deepEqual(calls[1], [
    "checkout",
    {
      p_idempotency_key: key,
      p_contact_name: "Test Buyer",
      p_contact_email: "test@example.invalid",
      p_contact_phone: null,
      p_delivery_address: "Sample street",
      p_delivery_notes: null,
    },
  ]);
  assert.deepEqual(paths, ["/cart", "/checkout", "/customer/orders"]);
  form.set("deliveryCountry", "KE");
  form.set("idempotencyKey", crypto.randomUUID());
  await assert.rejects(checkoutAction(form), /redirect/);
  assert.equal(calls[2][1].p_delivery_address, "[KE] Sample street");
  form.set("quotes", "invalid");
  assert.match(await checkoutAction(form), /shipping rates/);
  assert.equal(calls.length, 3);
  const quotes = {
    [crypto.randomUUID()]: [1055, 425],
    [crypto.randomUUID()]: [200, null],
  };
  form.set("quotes", JSON.stringify(quotes));
  const path = "/customer/orders/confirmation/" + form.get("idempotencyKey");
  await assert.rejects(
    checkoutAction(form),
    (e) => e.message === "redirect " + path,
  );
  assert.equal(calls[3][0], "checkout_quoted");
  assert.deepEqual(calls[3][1].p_quotes, quotes);
});
