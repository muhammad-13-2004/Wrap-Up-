"use client";

/**
 * Last-resort error page, used only when the root layout itself fails.
 * It replaces the whole document, so it can't rely on globals.css or fonts:
 * styles are inline, using the WrapUp palette.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String((error as { digest?: string }).digest ?? "") : "";
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", background: "#fff4d6", color: "#171717", fontFamily: "system-ui, sans-serif" }}>
        <title>Something went wrong · WrapUp</title>
        <main style={{ maxWidth: 640, margin: "0 auto", padding: "15vh 16px" }}>
          <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: "#e8445a" }}>
            Something went wrong
          </p>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(2.4rem, 8vw, 4.5rem)", lineHeight: 1, margin: "16px 0" }}>
            The presses jammed.
          </h1>
          <p style={{ fontSize: 18, lineHeight: 1.6, color: "rgb(23 23 23 / 0.75)" }}>
            WrapUp couldn&apos;t start. Try again, and if it keeps happening, come back in a few minutes.
          </p>
          {digest && <p style={{ fontSize: 12, color: "#6f6b63" }}>Reference: {digest}</p>}
          <button
            type="button"
            onClick={() => retry()}
            style={{ marginTop: 24, height: 48, padding: "0 24px", border: 0, borderRadius: 999, background: "#171717", color: "#fffbef", fontWeight: 700, fontSize: 16, cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
