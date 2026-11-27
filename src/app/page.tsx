import { CategoryMarquee } from "@/components/landing/category-marquee";
import { EditionPreview } from "@/components/landing/edition-preview";
import { ExploreCategories } from "@/components/landing/explore-categories";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { ValueProps } from "@/components/landing/value-props";
import { DatelineBar } from "@/components/site/dateline-bar";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export default function LandingPage() {
  return (
    <>
      <DatelineBar />
      <SiteHeader />
      <main>
        <Hero />
        <CategoryMarquee />
        <HowItWorks />
        <ExploreCategories />
        <EditionPreview />
        <ValueProps />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
