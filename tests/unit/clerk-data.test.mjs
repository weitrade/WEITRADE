import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";

test("application code never accesses Supabase Auth on token-backed clients", () => {
  const root = new URL("../../src/", import.meta.url);
  for (const file of readdirSync(root, { recursive: true })) {
    if (!/\.tsx?$/.test(file)) continue;
    const source = readFileSync(new URL(file.replaceAll("\\", "/"), root), "utf8");
    assert.doesNotMatch(source, /\bsupabase\s*\.\s*auth\b/, file);
  }
});

test("cart and message queries use the current Clerk subject and skip anonymous reads", async (t) => {
  const stub = "data:text/javascript," + encodeURIComponent(`
    export let userId = null;
    export const queries = [];
    export const auth = async () => ({ userId });
    export function signIn(id) { userId = id; }
    export async function getSignedProductImages(ids) {
      queries.push(["signed", ...ids]);
      return { item: [{ signedUrl: "local-test-image" }] };
    }
    export const createClient = async () => ({
      from(table) {
        queries.push(table);
        return {
          select() { return this; },
          is() { return this; },
          eq(column, value) {
            queries.push([column, value]);
            if (table === "cart_items") return { data: [
              { id: "1", quantity: 2, product_id: "item", product: { name: "Sample", price_rwf: 45, stock_quantity: 4 } },
              { id: "2", quantity: 1, product_id: "removed", product: null },
            ] };
            return this;
          },
          maybeSingle() {
            if (userId === "user_error") return { error: { message: "read failed" } };
            return { data: userId === "user_cart" ? { id: "cart" } : null };
          },
          neq(column, value) { queries.push([column, value]); return { count: 2 }; },
        };
      },
    });
  `);
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (["@clerk/nextjs/server", "@/lib/supabase/server", "@/lib/products/signed-urls"].includes(name)) {
        return { url: stub, shortCircuit: true };
      }
      return next(name, context);
    },
  });
  t.after(() => hooks.deregister());
  const { queries, signIn } = await import(stub);
  const { getCart } = await import("../../src/lib/data/cart.ts");
  const { getUnreadMessageCount } = await import("../../src/lib/data/messages.ts");
  assert.equal((await getCart()).data.itemCount, 0);
  assert.equal(await getUnreadMessageCount(), 0);
  assert.deepEqual(queries, []);
  for (const id of ["user_customerA", "user_customerB"]) {
    signIn(id);
    await getCart();
    assert.equal(await getUnreadMessageCount(), 2);
    assert.deepEqual(queries.splice(0), [
      "carts", ["user_id", id], "conversation_messages", ["sender_id", id],
    ]);
  }
  signIn("user_error");
  assert.ok((await getCart()).error);
  signIn("user_cart");
  const { data } = await getCart();
  assert.equal(data.subtotalRwf, 90);
  assert.equal(data.items[0].imageUrl, "local-test-image");
  assert.equal(data.items[1].productId, "removed");
  assert.equal(data.items[1].stockQuantity, 0);
});
