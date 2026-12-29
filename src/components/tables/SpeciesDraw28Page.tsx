import { Link } from "react-router-dom";
import { AntelopeDrawTableNew } from "./AntelopeDrawTableNew";
import { SEOHead } from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { getTierFromProductId } from "@/utils/subscriptionTiers";
import { DRAW_SPECIES } from "@/lib/drawSpecies";

export function SpeciesDraw28Page({ species }: { species: "deer" | "elk" }) {
  const config = DRAW_SPECIES[species];
  const { user, subscriptionStatus, loading } = useAuth();
  const hasAccess = getTierFromProductId(subscriptionStatus?.product_id || null) === "pro";
  const title = `Colorado ${config.label} Draw Odds 2028`;
  return <div className={`container mx-auto pt-2 pb-10 ${hasAccess ? "h-auto lg:h-[calc(100vh-8rem)]" : "min-h-[60vh]"}`}>
    <SEOHead title={`${title} | TalloTags`} description={`Explore 2028 ${species} odds matched to your preference points and adult residency class, alongside existing draw and harvest statistics.`} canonicalPath={`/${species}-draw28`} />
    {loading ? <div className="p-8 text-center">Loading...</div> : !hasAccess ?
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <h1 className="text-3xl font-bold mb-3">{title}</h1>
        <p className="text-muted-foreground mb-6 max-w-md">Access to {config.label} draw statistics requires a Pro membership.</p>
        <Button asChild size="lg"><Link to={user ? "/subscription" : "/auth"}>Sign up for access! - 30 day free trial, cancel anytime</Link></Button>
      </div> : <>
        <div className="mb-2 px-1">
          <h1 className="text-3xl font-bold mb-1">{title}</h1>
          <p className="text-muted-foreground text-sm">Hunt codes, dates, and valid units pulled from 2026 Big Game Brochure. Draw odds from 2026, and harvest stats from 2025. 2028 odds from {config.oddsFile}, matched to your preference points and Hunter Class.</p>
        </div>
        <AntelopeDrawTableNew key={species} odds28 species={species} />
      </>}
  </div>;
}