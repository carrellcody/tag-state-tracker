import Papa from "papaparse";

type OddsRow = Record<string, string>;
const normalize = (value: unknown) => String(value ?? "").replace(/\uFEFF/g, "").replace(/\u00A0/g, " ").trim();
const classNames: Record<string, string> = { A_R: "Adult_Res", A_NR: "Adult_NR" };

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

export function indexOdds28(rows: OddsRow[]): Map<string, number> {
  const index = new Map<string, number>();
  for (const row of rows) {
    const pointText = normalize(row.ppApplicant);
    const oddsText = normalize(row.Total_Odds);
    const points = Number(pointText);
    const odds = Number(oddsText);
    const hunterClass = normalize(row.Class);
    if (!normalize(row.Tag) || !Object.values(classNames).includes(hunterClass) ||
        !pointText || !Number.isInteger(points) || points < 0 || !oddsText ||
        !Number.isFinite(odds) || odds < 0 || odds > 1) continue;
    index.set(oddsKey(row.Tag, hunterClass, points), odds);
  }
  return index;
}

export function findOdds28(index: Map<string, number>, tag: unknown, hunterClass: string, points: number) {
  const mappedClass = classNames[hunterClass];
  return mappedClass ? index.get(oddsKey(tag, mappedClass, points)) : undefined;
}

export function formatOdds28(value: number | undefined): string {
  return value === undefined ? "—" : new Intl.NumberFormat("en-US", {
    style: "percent", maximumFractionDigits: 2,
  }).format(value);
}