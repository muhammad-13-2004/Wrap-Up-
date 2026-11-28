"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import { Loader2, LogOut } from "lucide-react";
import { ArrowBadge, buttonStyles } from "@/components/ui/button";
import { FormAlert, TextInput } from "@/components/ui/field";
import { InstallApp } from "@/components/pwa/pwa-parts";
import { LogoutButton } from "@/components/pwa/logout-button";
import { updatePreferences } from "@/lib/preferences/actions";
import type { InterestNode, UserPreferences } from "@/lib/preferences/types";
import { cn } from "@/lib/utils";
import { InterestPicker } from "./interest-picker";
import { CoveragePicker, LanguagePicker, ReadingPicker } from "./pickers";

type Draft = {
  fullName: string;
  interests: string[];
  coverage: UserPreferences["coverage"];
  region: string | null;
  language: UserPreferences["language"];
  readingDepth: UserPreferences["readingDepth"];
  editionTime: string;
};

const SECTIONS = [
  { id: "interests", label: "Interests" },
  { id: "coverage", label: "Coverage" },
  { id: "language", label: "Language" },
  { id: "reading", label: "Reading style" },
  { id: "account", label: "Account" },
] as const;

const noopSubscribe = () => () => {};

function sameDraft(a: Draft, b: Draft) {
  return (
    a.fullName.trim() === b.fullName.trim() &&
    a.coverage === b.coverage &&
    a.region === b.region &&
    a.language === b.language &&
    a.readingDepth === b.readingDepth &&
    a.editionTime === b.editionTime &&
    [...a.interests].sort().join() === [...b.interests].sort().join()
  );
}

function Section({ id, title, lead, children }: { id: string; title: string; lead: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t-2 border-ink pt-8 pb-12">
      <h2 id={`${id}-title`} className="display text-[clamp(2rem,4.5vw,3rem)]">
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-ink/70">{lead}</p>
      <div className="mt-8">{children}</div>
    </section>
  );
}

export function PreferencesForm({
  catalog,
  initial,
  fullName,
  email,
}: {
  catalog: InterestNode[];
  initial: UserPreferences;
  fullName: string | null;
  email: string | null;
}) {
  const router = useRouter();
  const nameId = useId();
  const start = useMemo<Draft>(
    () => ({
      fullName: fullName ?? "",
      interests: initial.interests,
      coverage: initial.coverage,
      region: initial.region,
      language: initial.language,
      readingDepth: initial.readingDepth,
      editionTime: initial.editionTime,
    }),
    [fullName, initial],
  );
  const [saved, setSaved] = useState<Draft>(start);
  const [draft, setDraft] = useState<Draft>(start);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const timezone = useSyncExternalStore(
    noopSubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || initial.timezone,
    () => initial.timezone,
  );

  // The "Saved" confirmation hides itself; errors stay until the next edit.
  useEffect(() => {
    if (notice?.tone !== "success") return;
    const id = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(id);
  }, [notice]);

  const dirty = !sameDraft(draft, saved);
  const topicCount = catalog.filter((t) => draft.interests.includes(t.slug)).length;
  const nameError = draft.fullName.trim().length < 2 ? "Enter your name." : null;
  const canSave = dirty && topicCount > 0 && !nameError && !pending;

  const update = (patch: Partial<Draft>) => {
    setNotice(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const save = async () => {
    if (!canSave) return;
    setPending(true);
    setNotice(null);
    const result = await updatePreferences({ ...draft, timezone });
    setPending(false);
    if (!result.ok) {
      setNotice({ tone: "error", text: result.error });
      return;
    }
    setSaved(draft);
    setNotice({ tone: "success", text: "Saved. Your next editions will use these settings." });
    router.refresh();
  };

  return (
    <div className="grid gap-10 pb-40 lg:grid-cols-[13rem_1fr] lg:gap-14">
      <nav aria-label="Preference sections" className="hidden lg:block">
        <ul className="sticky top-8 space-y-1">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="block rounded-full px-4 py-2 text-sm font-bold text-ink/70 transition-colors hover:bg-ink/6 hover:text-ink"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0">
        <Section id="interests" title="Interests" lead="Topics become sections of your newspaper. Subtopics fine-tune what leads each section.">
          <InterestPicker catalog={catalog} value={draft.interests} onChange={(interests) => update({ interests })} />
        </Section>

        <Section id="coverage" title="Coverage" lead="Where your news comes from.">
          <CoveragePicker coverage={draft.coverage} region={draft.region} onChange={(v) => update(v)} />
        </Section>

        <Section id="language" title="Language" lead="The language your edition and summaries appear in.">
          <LanguagePicker value={draft.language} onChange={(language) => update({ language })} />
        </Section>

        <Section id="reading" title="Reading style" lead="How much detail each story gets, and when your edition should be ready.">
          <ReadingPicker
            readingDepth={draft.readingDepth}
            editionTime={draft.editionTime}
            timezone={timezone}
            onChange={(v) => update(v)}
          />
        </Section>

        <Section id="account" title="Account" lead="Your name appears in your edition's greeting.">
          <div className="max-w-md space-y-5">
            <div className="space-y-2">
              <label htmlFor={nameId} className="block text-sm font-bold">
                Your name
              </label>
              <TextInput
                id={nameId}
                value={draft.fullName}
                autoComplete="name"
                maxLength={80}
                aria-invalid={Boolean(nameError)}
                onChange={(e) => update({ fullName: e.target.value })}
              />
              {nameError && <p className="text-sm font-semibold text-alert">{nameError}</p>}
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold">Email</p>
              <p className="break-all text-ink/75">{email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <LogoutButton className={cn(buttonStyles({ variant: "outline", size: "md" }), "gap-2")}>
                <LogOut className="size-4" /> Log out
              </LogoutButton>
              <InstallApp />
            </div>
            <p className="text-xs leading-relaxed text-muted">
              Logging out also removes the pages kept on this device for offline reading.
            </p>
          </div>
        </Section>
      </div>

      {/* Save bar */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-paper/95 backdrop-blur-md transition-[translate] duration-500 ease-[var(--ease-editorial)]",
          dirty || notice ? "translate-y-0" : "translate-y-full",
        )}
        inert={!(dirty || notice)}
      >
        <div className="wrap flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:py-4">
          <div className="min-w-0 sm:flex-1" aria-live="polite">
            {notice ? (
              <FormAlert tone={notice.tone}>{notice.text}</FormAlert>
            ) : topicCount === 0 ? (
              <p className="text-sm font-semibold text-alert">Pick at least one interest to save.</p>
            ) : (
              <p className="text-sm font-semibold">You have unsaved changes.</p>
            )}
          </div>
          {dirty && (
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  setDraft(saved);
                  setNotice(null);
                }}
                disabled={pending}
                className={buttonStyles({ variant: "ghost", size: "md" })}
              >
                Discard
              </button>
              <button
                type="button"
                onClick={save}
                disabled={!canSave}
                aria-busy={pending}
                className={buttonStyles({ size: "md", withBadge: true })}
              >
                Save changes
                {pending ? (
                  <span className="grid size-9 place-items-center rounded-full bg-coral text-ink">
                    <Loader2 className="size-4 animate-spin" />
                  </span>
                ) : (
                  <ArrowBadge />
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
