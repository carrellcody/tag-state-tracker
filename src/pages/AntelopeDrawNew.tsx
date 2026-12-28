import { AntelopeDrawTableNew } from "@/components/tables/AntelopeDrawTableNew";
import { SEOHead } from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export default function AntelopeDrawNew() {
  return (
    <div className="container mx-auto pt-2 pb-10 h-auto lg:h-[calc(100vh-8rem)]">
      <SEOHead
        title="Colorado Pronghorn Draw Odds 2026 | TalloTags"
        description="Colorado pronghorn draw odds and preference point statistics for 2026 with enhanced harvest and land data."
        canonicalPath="/antelope-draw"
      />
      <div className="mb-2 px-1">
        <Button asChild className="mb-2 whitespace-normal h-auto text-center">
          <Link to="/antelope-draw28">See 2026 draw with 2028 draw rules!</Link>
        </Button>
        <h1 className="text-3xl font-bold mb-1">Colorado Pronghorn Draw Odds</h1>
        <p className="text-muted-foreground text-sm">
          Hunt codes, dates, and valid units pulled from 2026 Big Game Brochure. Draw odds from 2026, and harvest stats from 2025.
        </p>
      </div>
      <AntelopeDrawTableNew />
    </div>
  );
}