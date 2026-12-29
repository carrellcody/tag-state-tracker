import { describe, expect, it } from "vitest";
import { parseOdds28, indexOdds28, findOdds28, formatOdds28, formatOdds28Value, getOdds28Rows, historicalChance28 } from "./drawOdds28";

const rows = parseOdds28(`Tag,Class,ppApplicant,Total_Odds,PP_Odds,Bonus_Odds
AE006W1R,Adult_Res,2,0.375,0.2,0.1
AE006W1R,Adult_NR,2,0.125,0.1,0.05
AE006W1R,Adult_Res,3,0.9,0.7,0.15
AM010O1R,Adult_Res,2,1,0.8,0.2
AE006W1R,Adult_Res,0,0,0,0`);
const index = indexOdds28(rows);

describe("2028 page historical chance fallback", () => {
  const resident = { Tag: "AF079P5R", Class: "A_R", Drawn_out_level: "0 Pref \r\nPoints", Chance_at_DOL: "100.0%" };
  it.each(["No apps", "None Drawn", " None \r\n Drawn ", "NO APPS"])("uses the matching resident DOL for %s", value => {
    const row = { Tag: "AF079P5R", Class: "A_NR", Drawn_out_level: value, Chance_with_First_choice: "NA", Chance_at_DOL: "NA" };
    expect(historicalChance28(row, resident, 1)).toBe("100%");
    expect(historicalChance28(row, resident, 0)).toBe("100.0%");
    expect(historicalChance28(row, { ...resident, Drawn_out_level: "2 Pref Points" }, 1)).toBe("0%");
  });
  it("keeps valid non-resident DOL and tie odds", () => {
    expect(historicalChance28({ Tag: resident.Tag, Class: "A_NR", Drawn_out_level: "3", Chance_at_DOL: "25%" }, resident, 3)).toBe("25%");
  });
  it("never borrows from another tag or for a resident or youth row", () => {
    const row = { Tag: resident.Tag, Class: "A_NR", Drawn_out_level: "None Drawn", Chance_with_First_choice: "NA" };
    expect(historicalChance28(row, { ...resident, Tag: "OTHER" }, 1)).toBe("NA");
    expect(historicalChance28(row, undefined, 1)).toBe("NA");
    expect(historicalChance28({ ...row, Class: "Y_NR" }, resident, 1)).toBe("NA");
    expect(historicalChance28({ ...row, Class: "A_R" }, resident, 1)).toBe("NA");
  });
});

describe("2028 odds matching", () => {
  it("matches the hunt code rather than another tag", () => {
    expect(findOdds28(index, "AM010O1R", "A_R", 2)).toBe(1);
    expect(findOdds28(index, "UNKNOWN", "A_R", 2)).toBeUndefined();
  });
  it("maps Resident Adult to Adult_Res", () => {
    expect(findOdds28(index, "AE006W1R", "A_R", 2)).toBe(0.375);
  });
  it("maps Non-Resident Adult to Adult_NR without mixing residency classes", () => {
    expect(findOdds28(index, "AE006W1R", "A_NR", 2)).toBe(0.125);
    expect(findOdds28(index, "AM010O1R", "A_NR", 2)).toBeUndefined();
  });
  it("requires the exact ppApplicant points, including zero", () => {
    expect(findOdds28(index, "AE006W1R", "A_R", 3)).toBe(0.9);
    expect(findOdds28(index, "AE006W1R", "A_R", 1)).toBeUndefined();
    expect(findOdds28(index, "AE006W1R", "A_R", 0)).toBe(0);
  });
  it("returns 100% only when points exceed the highest value for the same tag and class", () => {
    expect(findOdds28(index, "AE006W1R", "A_R", 4)).toBe(1);
    expect(findOdds28(index, "AE006W1R", "A_R", 3)).toBe(0.9);
    expect(findOdds28(index, "AE006W1R", "A_NR", 4)).toBe(1);
    expect(findOdds28(index, "AM010O1R", "A_NR", 99)).toBeUndefined();
  });
  it("returns the tag and class detail rows sorted by preference points", () => {
    expect(getOdds28Rows(index, "AE006W1R", "A_R").map(row => row.ppApplicant)).toEqual(["0", "2", "3"]);
    expect(getOdds28Rows(index, "AE006W1R", "A_NR")).toHaveLength(1);
    expect(getOdds28Rows(index, "UNKNOWN", "A_R")).toEqual([]);
  });
  it("does not substitute adult odds for youth or landowners", () => {
    expect(findOdds28(index, "AE006W1R", "Y_R", 2)).toBeUndefined();
    expect(findOdds28(index, "AE006W1R", "L_U", 2)).toBeUndefined();
  });
  it("formats decimals as percentages and distinguishes missing odds from zero", () => {
    expect(formatOdds28(0.375)).toBe("37.5%");
    expect(formatOdds28(0)).toBe("0%");
    expect(formatOdds28(1)).toBe("100%");
    expect(formatOdds28(undefined)).toBe("—");
    expect(formatOdds28Value("0.2")).toBe("20%");
    expect(formatOdds28Value("")).toBe("—");
  });
  it("normalizes headers, whitespace, and hunt code casing", () => {
    const parsed = parseOdds28('\uFEFFTag , Class, ppApplicant, Total_Odds\u00A0\n ae006w1r , Adult_Res , 2.0 , 0.375 ');
    expect(findOdds28(indexOdds28(parsed), " AE006W1R ", "A_R", 2)).toBe(0.375);
  });
  it("rejects missing columns and does not interpret empty/invalid values as zero", () => {
    expect(() => parseOdds28("Tag,Class\nA,Adult_Res")).toThrow("ppApplicant");
    const invalid = parseOdds28(`Tag,Class,ppApplicant,Total_Odds
A,Adult_Res,2,
B,Adult_Res,,0.5
C,Adult_Res,2,no
D,Adult_Res,2,50`);
    expect(indexOdds28(invalid).byPoints.size).toBe(0);
  });
});
