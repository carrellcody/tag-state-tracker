export type DrawSpecies = "antelope" | "deer" | "elk";

// Keep species-specific sources together; projected odds and details share one UI.
export const DRAW_SPECIES = {
  antelope: {
    label: "Pronghorn", baseFile: "Fullant26Final.csv", oddsFile: "Ant_28_Odds.csv",
    subtableFile: "AntDraw25Subtable.csv", codePagesFile: "ant26code_pages.csv",
    profilePoints: "antelope_preference_points", ratioLabel: "DAU Buck:Doe ratio", ratioField: "Buck/Doe Ratio",
    pdfUrl: "https://cpw.widen.net/s/vtght5qc8p/postdrawrecapreport_prong-26_05212026_1006",
  },
  deer: {
    label: "Deer", baseFile: "FullDeer26Final.csv", oddsFile: "Deer_28_Odds.csv",
    subtableFile: "DeerDraw25Subtable.csv", codePagesFile: "deer26code_pages.csv",
    profilePoints: "deer_preference_points", ratioLabel: "DAU Buck:Doe ratio", ratioField: "Buck/Doe Ratio",
    pdfUrl: "https://cpw.widen.net/s/5j2x8x6fdd/postdrawrecapreport_deer-26_05112026_1505",
  },
  elk: {
    label: "Elk", baseFile: "Fullelk26Final.csv", oddsFile: "Elk_28_Odds.csv",
    subtableFile: "ElkDraw25Subtable.csv", codePagesFile: "elk26code_pages.csv",
    profilePoints: "elk_preference_points", ratioLabel: "DAU Bull:Cow ratio", ratioField: "Bull/Cow ratio",
    pdfUrl: "https://cpw.widen.net/s/jzvr7hzzl8/postdrawrecapreport_elk-26_05142026_1426",
  },
} as const;