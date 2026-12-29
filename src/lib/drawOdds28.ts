import Papa from "papaparse";

export type OddsRow = Record<string, string>;
const normalize = (value: unknown) => String(value ?? "").replace(/\uFEFF/g, "").replace(/\u00A0/g, " ").trim();
const classNames: Record<string, string> = { A_R: "Adult_Res", A_NR: "Adult_NR" };

export interface Odds28Index {
  byPoints: Map<string, number>;
  maxPointsByTagClass: Map<string, number>;
  rowsByTagClass: Map<string, OddsRow[]>;
}

export function parseOdds28(csv: string): OddsRow[] {
  const parsed = Papa.parse<OddsRow>(csv, {
    header: true,
    skipEmptyLines: true,
    transformHeader: normalize,
  });
  const required = ["Tag", "Class", "ppApplicant", "Total_Odds"];
  if (!required.every(column => parsed.meta.fields?.includes(column))) {
    throw new Error("The odds CSV must contain Tag, Class, ppApplicant, and Total_Odds columns.");
  }
  if (parsed.errors.length) throw new Error("The odds CSV could not be read. Please check its formatting.");
  return parsed.data;
}

function oddsKey(tag: unknown, hunterClass: string, points: number) {
  return JSON.stringify([normalize(tag).toUpperCase(), hunterClass, points]);
}

function tagClassKey(tag: unknown, hunterClass: string) {
  return JSON.stringify([normalize(tag).toUpperCase(), hunterClass]);
}

export function indexOdds28(rows: OddsRow[]): Odds28Index {
  const index: Odds28Index = {
    byPoints: new Map<string, number>(),
    maxPointsByTagClass: new Map<string, number>(),
    rowsByTagClass: new Map<string, OddsRow[]>(),
  };
  for (const row of rows) {
    const pointText = normalize(row.ppApplicant);
    const oddsText = normalize(row.Total_Odds);
    const points = Number(pointText);
    const odds = Number(oddsText);
    const hunterClass = normalize(row.Class);
    if (!normalize(row.Tag) || !Object.values(classNames).includes(hunterClass) ||
        !pointText || !Number.isInteger(points) || points < 0 || !oddsText ||
        !Number.isFinite(odds) || odds < 0 || odds > 1) continue;
    index.byPoints.set(oddsKey(row.Tag, hunterClass, points), odds);
    const groupKey = tagClassKey(row.Tag, hunterClass);
    index.maxPointsByTagClass.set(groupKey, Math.max(index.maxPointsByTagClass.get(groupKey) ?? -1, points));
    const groupRows = index.rowsByTagClass.get(groupKey) ?? [];
    groupRows.push(row);
    index.rowsByTagClass.set(groupKey, groupRows);
  }
  for (const groupRows of index.rowsByTagClass.values()) {
    groupRows.sort((a, b) => Number(a.ppApplicant) - Number(b.ppApplicant));
  }
  return index;
}

export function findOdds28(index: Odds28Index, tag: unknown, hunterClass: string, points: number) {
  const mappedClass = classNames[hunterClass];
  if (!mappedClass || !Number.isInteger(points) || points < 0) return undefined;
  const exact = index.byPoints.get(oddsKey(tag, mappedClass, points));
  if (exact !== undefined) return exact;
  const maxPoints = index.maxPointsByTagClass.get(tagClassKey(tag, mappedClass));
  return maxPoints !== undefined && points > maxPoints ? 1 : undefined;
}

export function getOdds28Rows(index: Odds28Index, tag: unknown, hunterClass: string): OddsRow[] {
  const mappedClass = classNames[hunterClass];
  return mappedClass ? index.rowsByTagClass.get(tagClassKey(tag, mappedClass)) ?? [] : [];
}

export function formatOdds28(value: number | undefined): string {
  return value === undefined ? "—" : new Intl.NumberFormat("en-US", {
    style: "percent", maximumFractionDigits: 2,
  }).format(value);
}

export function formatOdds28Value(value: unknown): string {
  const text = normalize(value);
  if (!text) return "—";
  const parsed = Number(text);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? formatOdds28(parsed) : "—";
}

/** Historical comparison for the 2028 page; never changes the source row. */
export function historicalChance28(row: OddsRow, residentRow: OddsRow | undefined, points: number): string {
  const dolText = normalize(row.Drawn_out_level).replace(/\s+/g, " ").toLowerCase();
  const useResident = row.Class === "A_NR" && (dolText === "no apps" || dolText === "none drawn") &&
    residentRow?.Class === "A_R" && normalize(residentRow.Tag) === normalize(row.Tag);
  const source = useResident ? residentRow : row;
  const dol = normalize(source.Drawn_out_level).replace(/\s+/g, " ");
  if (dol === "Leftover" || dol.startsWith("Choice")) return "100%";
  const level = parseFloat(dol || "0");
  if (Number.isNaN(level)) return row.Chance_with_First_choice || "";
  if (points > level) return "100%";
  if (points < level) return "0%";
  return source.Chance_at_DOL || "";
}
