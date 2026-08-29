import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 text-center text-foreground">
      <span className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-violet-accent font-display text-2xl font-bold text-white shadow-lg shadow-primary/25">
        α
      </span>
      <p className="numeric text-xs font-semibold uppercase tracking-[0.24em] text-primary">
        Signal lost · HTTP 404
      </p>
      <h1 className="font-display mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
        This route returned a null hypothesis
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
        The page you are looking for was rejected at the 5% significance level.
        It may have been moved, delisted, or never existed in the tracked panel.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-transform hover:scale-[1.02] active:scale-[0.98]"
      >
        Back to Overview
      </Link>
    </div>
  );
}
