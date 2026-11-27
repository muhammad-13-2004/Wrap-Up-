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
import { getLatestHeadlines, pickFrontPage } from "@/lib/news/queries";

export default async function LandingPage() {
  // Cached ("use cache" + tag "articles"); refreshed after ingestion runs.
  const frontPage = pickFrontPage(await getLatestHeadlines());

  return (
    <>
      <DatelineBar />
      <SiteHeader />
      <main>
        <Hero />
        <CategoryMarquee />
        <HowItWorks />
        <ExploreCategories />
        <EditionPreview frontPage={frontPage} />
        <ValueProps />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
