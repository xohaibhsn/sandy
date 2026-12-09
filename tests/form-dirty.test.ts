import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { installTsResolveHook } from "./orders-test-support.mjs";

installTsResolveHook();

const { isFormDirty, snapshotForm } = await import("../lib/formDirty.ts");

describe("formDirty", () => {
  it("no false dirty on open snapshot", () => {
    const form = { name: "A", active: 1 as number, tags: ["x"], nested: { a: 1 } };
    const snap = snapshotForm(form);
    assert.equal(isFormDirty(snap, form), false);
  });

  it("dirty on change and clean after matching save snapshot", () => {
    const snap = snapshotForm({ title: "T", status: "draft" });
    const edited = { title: "T2", status: "draft" };
    assert.equal(isFormDirty(snap, edited), true);
    const afterSave = snapshotForm(edited);
    assert.equal(isFormDirty(afterSave, edited), false);
  });

  it("treats boolean-ish active flags consistently", () => {
    assert.equal(isFormDirty({ active: 1 }, { active: true }), false);
    assert.equal(isFormDirty({ active: 0 }, { active: false }), false);
    assert.equal(isFormDirty({ active: 1 }, { active: 0 }), true);
  });
});
