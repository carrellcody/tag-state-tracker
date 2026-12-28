import { describe, expect, it } from "vitest";
import { parseOdds28, indexOdds28, findOdds28, formatOdds28 } from "./drawOdds28";

const rows = parseOdds28(`Tag,Class,ppApplicant,Total_Odds
AE006W1R,Adult_Res,2,0.375
AE006W1R,Adult_NR,2,0.125
AE006W1R,Adult_Res,3,0.9
AM010O1R,Adult_Res,2,1
AE006W1R,Adult_Res,0,0`);
const index = indexOdds28(rows);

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
  it("does not substitute adult odds for youth or landowners", () => {
    expect(findOdds28(index, "AE006W1R", "Y_R", 2)).toBeUndefined();
    expect(findOdds28(index, "AE006W1R", "L_U", 2)).toBeUndefined();
  });
  it("formats decimals as percentages and distinguishes missing odds from zero", () => {
    expect(formatOdds28(0.375)).toBe("37.5%");
    expect(formatOdds28(0)).toBe("0%");
    expect(formatOdds28(1)).toBe("100%");
    expect(formatOdds28(undefined)).toBe("—");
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
    expect(indexOdds28(invalid).size).toBe(0);
  });
});
