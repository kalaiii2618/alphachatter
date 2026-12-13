# AlphaChatter Dashboard — V1.0.0-rc.2 Changelog

Date: 2026-08-05 · Scope: frontend only. Backend untouched, no API changes, no new functionality.

> Note: The referenced QA report (H1–H4, M1–M3, M6) was not provided. The fixes below
> come from an independent audit of the dashboard and therefore map to no external report IDs.

## Fixed issues

- **Coin p-value mislabeled as a percentage** — the Granger card multiplied the p-value by 100
  ("5%" for 0.05) while Overview/Analysis/Reports showed the raw value. Now rendered consistently
  as a raw 4-digit decimal.
- **Coin price precision loss** — low-priced coins (e.g. DOGE ~$0.12) were rounded to 2 decimals
  (`formatNumber`), losing meaningful precision. Now uses the shared `formatPrice` (4 decimals < $1000).
- **Coin page error masking** — non-404 report/report-history API failures rendered the misleading
  "waiting for data" empty state. Non-404 errors now surface an `ErrorCard` with retry; the 404
  "report not yet generated" case still shows the intended insufficient-data state.
- **Duplicate dialog title roles** — the report preview dialog rendered two hidden
  `DialogHeader`/`DialogTitle` at the page root (duplicate/incorrect a11y title). Removed; the
  preview content already provides the single proper title.
- **Dead "Auto-refresh" control** — the Settings switch had no effect on anything. Removed rather
  than wired up, since enabling polling would be new functionality.
- **Duplicated coin filter** — the Analysis page had two selectors bound to the same state. Removed
  the redundant `CoinSelector`; the "All coins" select retains full functionality.
- **Overview "Signal" column mislabeled** — showed a PASS/WARNING health badge instead of the actual
  backend `signal_strength`. Now displays the real value, consistent with the Reports page.
- **Unsafe date handling** — Overview re-implemented date formatting locally with no invalid-date
  guard. Replaced with shared, NaN-guarded `formatDateTime`/`formatRelativeTime` utilities.
- **Null-field crash guards** — `duration_ms.toFixed()` (System Health), `generated_at.slice()`
  (coin export), and `generated_at → ISO stamp` (data-quality export) now guard against null fields.

## Modified files

- `app/(dashboard)/page.tsx`
- `app/(dashboard)/coin/[symbol]/page.tsx`
- `app/(dashboard)/analysis/page.tsx`
- `app/(dashboard)/reports/page.tsx`
- `app/(dashboard)/settings/page.tsx`
- `app/(dashboard)/system/health/page.tsx`
- `app/(dashboard)/system/data-quality/page.tsx`

## Verification

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Clean |
| `npm run lint` | 0 errors, 0 warnings |
| `npm run build` (Turbopack) | Compiled, 12/12 static pages |
| Route smoke test (`next start`) | 13 × 200, `/bogus` → 404, `/coin/XYZ` → 404 |

## Remaining findings (not fixed)

- Backend currently holds **0 analysis rows**, so all insufficient-data states are the live
  expected state, not an error.
- No app-wide periodic polling exists by design (data refreshes on navigation via 15s stale time);
  building true auto-refresh would be new functionality.
- Unused-but-harmless exports remain: `ScoreChart`, `ClusterBarChart`, `ProfessionalEmptyState`,
  `TableSkeleton`, and `navigation.ts` nav arrays (sidebar hardcodes its links).
- Original QA report contents were never supplied; if you have them, the audit can be re-mapped to
  the H1–H4 / M1–M3 / M6 IDs for sign-off.