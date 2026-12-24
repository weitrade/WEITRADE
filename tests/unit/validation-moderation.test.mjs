import assert from "node:assert/strict";
import test from "node:test";

import { SELLER_STATUSES, SHOP_STATUSES } from "../../src/types/domain.ts";
import {
  MODERATION_NOTE_MAX,
  MODERATION_REASON_MIN,
  SELLER_ACTIONS_BY_STATUS,
  SELLER_MODERATION_ACTIONS,
  SHOP_ACTIONS_BY_STATUS,
  SHOP_MODERATION_ACTIONS,
  validateModerationInput,
} from "../../src/lib/validation/moderation.ts";

test("moderation reason limits stay within the database note constraint", () => {
  assert.equal(MODERATION_REASON_MIN, 5);
  assert.equal(MODERATION_NOTE_MAX, 500);
});

test("shop moderation actions map to the intended statuses and reason rules", () => {
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(SHOP_MODERATION_ACTIONS).map(([key, action]) => [key, action.status]),
    ),
    {
      approve: "approved",
      activate: "active",
      request_changes: "changes_requested",
      reject: "rejected",
      suspend: "suspended",
      close: "closed",
    },
  );

  const needsReason = Object.entries(SHOP_MODERATION_ACTIONS)
    .filter(([, action]) => action.requiresNote)
    .map(([key]) => key)
    .sort();
  assert.deepEqual(needsReason, ["reject", "request_changes", "suspend"]);

  for (const [key, action] of Object.entries(SHOP_MODERATION_ACTIONS)) {
    assert.ok(action.label.length > 0, `${key} needs a label`);
    assert.ok(action.shortLabel.length > 0, `${key} needs a short label`);
    assert.ok(action.description.length > 0, `${key} needs a description`);
    assert.ok(action.successMessage.length > 0, `${key} needs a success message`);
    assert.ok(SHOP_STATUSES.includes(action.status));
    assert.ok(["primary", "secondary", "danger"].includes(action.tone));
  }
});

test("seller moderation actions map to the intended statuses and reason rules", () => {
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(SELLER_MODERATION_ACTIONS).map(([key, action]) => [key, action.status]),
    ),
    {
      approve: "approved",
      request_changes: "changes_requested",
      reject: "rejected",
      suspend: "suspended",
    },
  );

  assert.deepEqual(
    Object.entries(SELLER_MODERATION_ACTIONS)
      .filter(([, action]) => action.requiresNote)
      .map(([key]) => key)
      .sort(),
    ["reject", "request_changes", "suspend"],
  );

  for (const [key, action] of Object.entries(SELLER_MODERATION_ACTIONS)) {
    assert.ok(action.label.length > 0, `${key} needs a label`);
    assert.ok(action.shortLabel.length > 0, `${key} needs a short label`);
    assert.ok(action.description.length > 0, `${key} needs a description`);
    assert.ok(action.successMessage.length > 0, `${key} needs a success message`);
    assert.ok(SELLER_STATUSES.includes(action.status));
  }
});

test("context-aware action tables cover every status with valid actions", () => {
  const expectedShop = {
    draft: [],
    pending_review: ["approve", "request_changes", "reject"],
    approved: ["activate", "request_changes", "suspend", "close"],
    active: ["suspend", "close"],
    changes_requested: ["approve", "reject"],
    rejected: ["approve"],
    suspended: ["activate", "approve", "close"],
    closed: ["approve"],
  };

  assert.deepEqual(Object.keys(SHOP_ACTIONS_BY_STATUS).sort(), [...SHOP_STATUSES].sort());
  assert.deepEqual(SHOP_ACTIONS_BY_STATUS, expectedShop);

  for (const actions of Object.values(SHOP_ACTIONS_BY_STATUS)) {
    assert.equal(new Set(actions).size, actions.length, "no duplicate actions");
    for (const action of actions) {
      assert.ok(action in SHOP_MODERATION_ACTIONS);
    }
  }

  const expectedSeller = {
    draft: [],
    pending: ["approve", "request_changes", "reject"],
    approved: ["suspend"],
    suspended: ["approve"],
    rejected: ["approve"],
    changes_requested: ["approve", "reject"],
  };

  assert.deepEqual(Object.keys(SELLER_ACTIONS_BY_STATUS).sort(), [...SELLER_STATUSES].sort());
  assert.deepEqual(SELLER_ACTIONS_BY_STATUS, expectedSeller);

  for (const actions of Object.values(SELLER_ACTIONS_BY_STATUS)) {
    assert.equal(new Set(actions).size, actions.length, "no duplicate actions");
    for (const action of actions) {
      assert.ok(action in SELLER_MODERATION_ACTIONS);
    }
  }
});

test("validateModerationInput rejects missing or unknown actions", () => {
  for (const action of ["", "delete", "make_admin", "APPROVE", "toString"]) {
    const result = validateModerationInput(action, "Some reason here", SHOP_MODERATION_ACTIONS);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /choose a moderation action/i);
  }
});

test("approval, activation and closing allow an optional note", () => {
  for (const action of ["approve", "activate", "close"]) {
    const withoutNote = validateModerationInput(action, "   ", SHOP_MODERATION_ACTIONS);
    assert.deepEqual(withoutNote, { ok: true, action, note: null });

    const withNote = validateModerationInput(
      action,
      "  Storefront checked against the marketplace guidelines.  ",
      SHOP_MODERATION_ACTIONS,
    );
    assert.deepEqual(withNote, {
      ok: true,
      action,
      note: "Storefront checked against the marketplace guidelines.",
    });
  }

  const sellerApprove = validateModerationAction("approve", "", SELLER_MODERATION_ACTIONS);
  assert.deepEqual(sellerApprove, { ok: true, action: "approve", note: null });
});

function validateModerationAction(action, note, table) {
  return validateModerationInput(action, note, table);
}

test("shop decisions requiring a reason reject blank or short notes", () => {
  for (const action of ["request_changes", "reject", "suspend"]) {
    for (const note of ["", "   ", "a", "abcd", "  abcd  "]) {
      const result = validateModerationInput(action, note, SHOP_MODERATION_ACTIONS);
      assert.equal(result.ok, false, `${action} with ${JSON.stringify(note)} must fail`);
      if (!result.ok) {
        assert.match(result.error, /at least 5 characters/i);
      }
    }

    const atMinimum = validateModerationInput(action, "abcde", SHOP_MODERATION_ACTIONS);
    assert.deepEqual(atMinimum, { ok: true, action, note: "abcde" });

    const detailed = validateModerationInput(
      action,
      "  Please add your shop opening hours and a working phone number.  ",
      SHOP_MODERATION_ACTIONS,
    );
    assert.equal(detailed.ok, true);
    if (detailed.ok) {
      assert.equal(
        detailed.note,
        "Please add your shop opening hours and a working phone number.",
      );
    }
  }
});

test("seller rejection, change request and suspension require a reason", () => {
  for (const action of ["request_changes", "reject", "suspend"]) {
    const missing = validateModerationInput(action, "   ", SELLER_MODERATION_ACTIONS);
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.match(missing.error, /at least 5 characters/i);

    const short = validateModerationInput(action, "nope", SELLER_MODERATION_ACTIONS);
    assert.equal(short.ok, false);

    const valid = validateModerationInput(
      action,
      "  Business contact details could not be verified.  ",
      SELLER_MODERATION_ACTIONS,
    );
    assert.deepEqual(valid, {
      ok: true,
      action,
      note: "Business contact details could not be verified.",
    });
  }
});

test("notes longer than the limit are rejected", () => {
  const atLimit = "a".repeat(MODERATION_NOTE_MAX);
  const overLimit = "a".repeat(MODERATION_NOTE_MAX + 1);

  const ok = validateModerationInput("request_changes", atLimit, SHOP_MODERATION_ACTIONS);
  assert.equal(ok.ok, true);

  for (const action of ["approve", "reject", "request_changes"]) {
    const tooLong = validateModerationInput(action, overLimit, SHOP_MODERATION_ACTIONS);
    assert.equal(tooLong.ok, false);
    if (!tooLong.ok) {
      assert.match(tooLong.error, /500 characters or fewer/i);
    }
  }
});

test("moderation note length is checked after trimming", () => {
  const padded = `   ${"a".repeat(MODERATION_NOTE_MAX)}   `;
  const result = validateModerationInput("reject", padded, SHOP_MODERATION_ACTIONS);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.note.length, MODERATION_NOTE_MAX);
  }
});
