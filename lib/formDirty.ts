/** Stable deep-compare for form dirty tracking (no false dirty on open). */

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/**
 * Compare two form snapshots. Treats null/undefined/"" as equal for scalars
 * where both sides are empty-ish; arrays compared by length + elements;
 * objects by sorted keys. Numbers vs numeric strings that coerce equal are equal.
 */
export function isFormDirty(baseline: unknown, current: unknown): boolean {
  return !deepEqual(baseline, current);
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;

  if (a == null && b == null) return true;

  if (typeof a === "number" || typeof b === "number") {
    const na = Number(a);
    const nb = Number(b);
    if (Number.isFinite(na) && Number.isFinite(nb) && na === nb) return true;
  }

  if (typeof a === "boolean" || typeof b === "boolean") {
    const ba = a === true || a === 1 || a === "1";
    const bb = b === true || b === 1 || b === "1";
    if ((typeof a === "boolean" || typeof a === "number" || typeof a === "string") &&
        (typeof b === "boolean" || typeof b === "number" || typeof b === "string")) {
      if (ba === bb && (a === true || a === false || a === 0 || a === 1 || a === "0" || a === "1" ||
          b === true || b === false || b === 0 || b === 1 || b === "0" || b === "1")) {
        // only treat boolean-ish pairs this way when both look boolean-ish
        if (
          [true, false, 0, 1, "0", "1"].includes(a as never) &&
          [true, false, 0, 1, "0", "1"].includes(b as never)
        ) {
          return ba === bb;
        }
      }
    }
  }

  if (typeof a === "string" || typeof b === "string") {
    if (String(a ?? "") === String(b ?? "")) return true;
  }

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }

  if (isPlainObject(a) || isPlainObject(b)) {
    if (!isPlainObject(a) || !isPlainObject(b)) return false;
    const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)])).sort();
    for (const k of keys) {
      if (!deepEqual(a[k], b[k])) return false;
    }
    return true;
  }

  return false;
}

/** Snapshot a form state (JSON clone) for baseline at open / after save. */
export function snapshotForm<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
