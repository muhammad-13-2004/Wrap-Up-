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
import { getFrontPageStories, getLatestHeadlines, pickFrontPage } from "@/lib/news/queries";
import { getInterestCatalog } from "@/lib/preferences/queries";

async function categoryNames(): Promise<Record<string, string>> {
  try {
    return Object.fromEntries((await getInterestCatalog()).map((t) => [t.slug, t.name]));
  } catch {
    return {}; // Catalogue not set up: stories fall back to a generic label.
  }
}

export default async function LandingPage() {
  // All cached ("use cache"); refreshed when ingestion / processing runs add data.
  const [headlines, stories, names] = await Promise.all([getLatestHeadlines(), getFrontPageStories(), categoryNames()]);
  const frontPage = pickFrontPage(headlines);

  return (
    <>
      <DatelineBar />
      <SiteHeader />
      <main>
        <Hero />
        <CategoryMarquee />
        <HowItWorks />
        <ExploreCategories />
        <EditionPreview frontPage={frontPage} stories={stories} categoryNames={names} />
        <ValueProps />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
