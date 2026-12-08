export type AdminCategoryRow = {
  id?: number | string;
  name: string;
  active?: number | boolean | string;
};

export type ProductCategoryOption = {
  value: string;
  label: string;
};

function isActive(row: AdminCategoryRow): boolean {
  return Number(row.active) !== 0;
}

/**
 * Options for the admin product Category <select>.
 * The current category is always an option so the control never renders blank.
 */
export function buildProductCategoryOptions(
  categories: AdminCategoryRow[] | null | undefined,
  currentName: string
): ProductCategoryOption[] {
  const current = String(currentName || "").trim();
  const list = Array.isArray(categories) ? categories : [];
  const active = list.filter(isActive);
  const found = list.find((c) => c.name === current);

  const opts: ProductCategoryOption[] = [];
  if (!current) {
    opts.push({ value: "", label: "Select a category" });
  } else if (found && !isActive(found)) {
    opts.push({ value: current, label: `${current} (inactive)` });
  } else if (!found) {
    opts.push({ value: current, label: `${current} (not found)` });
  }

  for (const row of active) {
    opts.push({ value: row.name, label: row.name });
  }
  return opts;
}
