import { AppHeaderSkeleton } from "@/components/app/app-header";

/** Masthead for Discover / Search / Saved: kicker, big title, one line of context. */
export function PageMasthead({ kicker, title, children }: { kicker: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="border-b-[3px] border-double border-ink">
      <div className="wrap pb-8 pt-8 sm:pt-12">
        <p className="kicker text-coral-deep">{kicker}</p>
        <h1 className="display mt-3 text-[clamp(2.6rem,7.5vw,5.8rem)]">{title}</h1>
        {children && <div className="mt-4 max-w-2xl text-lg leading-relaxed text-ink/75">{children}</div>}
      </div>
    </header>
  );
}

/** Honest empty state: a tilted yellow note, like the newspaper's. */
export function EmptyNote({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div role="status" className="max-w-xl -rotate-1 rounded-2xl bg-yellow p-6 sm:p-8">
      <p className="kicker">{kicker}</p>
      <p className="display mt-3 text-[clamp(1.7rem,4vw,2rem)] leading-[0.98]">{title}</p>
      {children && <div className="mt-3 leading-relaxed text-ink/80">{children}</div>}
    </div>
  );
}

export function GridSkeleton({ withFilters = true }: { withFilters?: boolean }) {
  return (
    <>
      <AppHeaderSkeleton />
      <div className="wrap py-12" aria-busy>
        <span className="block h-3 w-24 animate-pulse rounded-full bg-ink/10" />
        <span className="mt-5 block h-16 w-2/3 animate-pulse rounded-2xl bg-ink/10" />
        {withFilters && (
          <div className="mt-10 flex flex-wrap gap-2">
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} className="h-9 w-24 animate-pulse rounded-full bg-ink/8" />
            ))}
          </div>
        )}
        <div className="mt-10 grid gap-8 border-t-2 border-ink/20 pt-8 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="space-y-3">
              <span className="block aspect-[16/9] animate-pulse rounded-xl bg-ink/8" />
              <span className="block h-4 w-24 animate-pulse rounded-full bg-ink/10" />
              <span className="block h-6 w-full animate-pulse rounded-lg bg-ink/10" />
              <span className="block h-12 w-full animate-pulse rounded-lg bg-ink/6" />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
