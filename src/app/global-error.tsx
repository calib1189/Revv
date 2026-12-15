"use client";

/** The last line of defence: the root layout itself failed, so neither
 * globals.css nor the theme is loaded. Inline styles that echo ErrorState
 * (title, one line, a solid Try Again) in the dark theme, so even this
 * screen looks like the app rather than a browser error page. */
export default function GlobalError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          display: "flex",
          minHeight: "100dvh",
          margin: 0,
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "1.5rem",
          textAlign: "center",
          background: "#0a0a0b",
          color: "#f4f4f5",
          fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, sans-serif",
          WebkitFontSmoothing: "antialiased",
        }}
      >
        <h1 style={{ margin: 0, fontSize: "1.375rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
          Something went wrong
        </h1>
        <p style={{ margin: "0.375rem 0 0", maxWidth: "20rem", fontSize: "0.9375rem", lineHeight: 1.6, color: "#a1a1aa" }}>
          SORZA couldn&apos;t load. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={retry}
          style={{
            marginTop: "1.5rem",
            height: "2.75rem",
            borderRadius: "9999px",
            padding: "0 1.5rem",
            fontSize: "0.9375rem",
            fontWeight: 600,
            fontFamily: "inherit",
            background: "#ff4433",
            color: "#0a0a0b",
            border: "none",
            cursor: "pointer",
          }}
        >
          Try Again
        </button>
      </body>
    </html>
  );
}
