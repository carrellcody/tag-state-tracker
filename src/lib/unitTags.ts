import Papa from "papaparse";

export const TAG_SPECIES = ["Elk", "Deer", "Pronghorn"] as const;
export type TagSpecies = typeof TAG_SPECIES[number];
export type UnitTagsRow = { Unit: string } & Partial<Record<TagSpecies, string>>;

export function normalizeTagUnit(unit: string): string {
  return String(unit ?? "").trim().replace(/^0+(?=\d)/, "").toUpperCase();
}

export function parseUnitTagsCsv(csv: string): UnitTagsRow[] {
  const result = Papa.parse<UnitTagsRow>(csv, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.replace(/^\uFEFF/, "").replace(/\u00a0/g, " ").trim(),
  });
  if (result.errors.length || !["Unit", ...TAG_SPECIES].every((field) => result.meta.fields?.includes(field))) {
    throw new Error("The tag file must contain Unit, Elk, Deer, and Pronghorn columns and valid CSV rows.");
  }
  return result.data;
}

export function tagsForUnit(rows: UnitTagsRow[], unit: string): Record<TagSpecies, string[]> {
  const matching = rows.filter((row) => normalizeTagUnit(row.Unit) === normalizeTagUnit(unit));
  const tags = { Elk: [], Deer: [], Pronghorn: [] } as Record<TagSpecies, string[]>;
  for (const species of TAG_SPECIES) {
    tags[species] = matching.flatMap((row) => String(row[species] ?? "").split(",").map((tag) => tag.trim()).filter(Boolean));
  }
  return tags;
}