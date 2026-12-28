import { AntelopeDrawTableNew } from "@/components/tables/AntelopeDrawTableNew";
import { SEOHead } from "@/components/SEOHead";

export default function AntelopeDraw28() {
  return (
    <div className="container mx-auto pt-2 pb-10 h-auto lg:h-[calc(100vh-8rem)]">
      <SEOHead
        title="Colorado Pronghorn Draw Odds 2028 | TalloTags"
        description="Explore 2028 pronghorn odds matched to your preference points and adult residency class, alongside existing draw and harvest statistics."
        canonicalPath="/antelope-draw28"
      />
      <div className="mb-2 px-1">
        <h1 className="text-3xl font-bold mb-1">Colorado Pronghorn Draw Odds 2028</h1>
        <p className="text-muted-foreground text-sm">
          Hunt codes, dates, and valid units pulled from 2026 Big Game Brochure. Draw odds from 2026, and harvest stats from 2025. 2028 odds from Ant_28_Odds.csv, matched to your preference points and Hunter Class.
        </p>
      </div>
      <AntelopeDrawTableNew odds28 />
    </div>
  );
}