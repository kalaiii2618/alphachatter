# AlphaChatter V1 — Release Checklist

Date: 2026-08-05 · Goal: public V1.0 launch, documented and verifiable.

Check each box only when the item is genuinely done (not "should be").
Completed items from the release-prep phase are marked ✅.

---

## GitHub

- [ ] Backend folder has a git repo (`git init` at the chosen repo root)
- [ ] ✅ `.env` is untracked/gitignored in backend (`git check-ignore .env`)
- [ ] ✅ No secrets in tracked content (`git grep` clean on committed files)
- [ ] Dashboard working tree committed (12 modified + ~25 untracked files)
- [ ] Repo note/description + topics/tags set (see `docs/github_launch.md` §1–2)
- [ ] Social preview image added (1280×640, `public/` or root)
- [ ] Repo Highlights configured (§4 of github_launch.md)
- [ ] Screenshots attached to the release body
- [ ] `LICENSE` file chosen and placed at repo root

## README

- [ ] ✅ Master README (`alphachatter-dashboard/README.md`) is accurate
- [ ] ✅ Backend README (`alphachatter/README.md`) links to master
- [ ] ✅ All README links resolve in the published repo layout (§6 github_launch.md)
- [ ] ✅ Screenshot filenames match the `screenshots/` folder
- [ ] ✅ No TODOs or placeholder "default app" text remains

## Screenshots

- [ ] ✅ 9 screenshots exist (`screenshots/01-overview.png` … `09-settings.png`)
- [ ] ✅ Each maps to a real, current page (re-take after any UI change)
- [ ] ✅ Overview shot doubles as social-preview candidate

## Demo

- [ ] ✅ `docs/demo_script.md` written (5–7 min walkthrough)
- [ ] Rehearsed once on the live system with timings
- [ ] ✅ Fallback screens available (per the script's fallback section)

## Portfolio

- [ ] ✅ `docs/portfolio.md` (project overview)
- [ ] ✅ `docs/case_study.md` (detailed story)
- [ ] ✅ `docs/resume_project.md` (ATS bullets) — verified for em-dashes/typos
- [ ] ✅ Console/showcase copy extracted where platform requires short text

## LinkedIn

- [ ] ✅ `docs/linkedin_launch.md` post (250–400 words, structured)
- [ ] Post scheduled in the feed (description in §Posting tips)
- [ ] Screenshot attached, hashtags in first comment w/ repo link

## License

- [ ] 📑 Decide final license (current: **Proprietary** © 2026 Kalaiselvan).
      Switch to MIT/Apache-2.0 if public-competition needed — pick ONE.
- [ ] License file added to repo root
- [ ] License line removed/changed in README + RELEASE_NOTES if swapped

## Tags

- [ ] ✅ Topics list prepared (`docs/github_launch.md` §2)
- [ ] Release tag `v1.0.0` created (semver; annotate, e.g. `git tag -a v1.0.0 -m "..."`)
- [ ] Release body = `RELEASE_NOTES_v1.0.md`

## Version

- [ ] `RELEASE_NOTES_v1.0.md` header version matches actual (`1.0.0-rc.2`)
- [ ] Decide `1.0.0` (final) vs `rc.2`: bump version string in README if
      changing to final
- [ ] `CHANGELOG.md` last entry matches this release

## Deployment

- [ ] ✅ Backend: `pip install -r requirements.txt` succeeds in a venv
- [ ] ✅ Backend: `python -m app.db.init_db` idempotent
- [ ] ✅ Backend: uvicorn starts, `/coins` responds
- [ ] ✅ Dashboard: `npm ci && npm run build && npm start` — 12/12 routes
- [ ] ✅ 5 scheduled tasks registered
- [ ] ✅ health `http://localhost:8000/system/health` PASS (Analysis may be
      ERROR until 50 h/coin — expected)
- [ ] ✅ pg_dump daily backup scheduled
- [ ] ✅ Deployment docs in sync with the machine config

---

## Launch sequence (recommended order)

1. Finalize license → update README/RELEASE_NOTES headers accordingly
2. `git add` + commit backend and dashboard (isolated/dedicated commits)
3. Create repo (or repos) + set description/topics/highlights + preview image
4. Push main
5. Create `v1.0.0` tag + release body from `RELEASE_NOTES_v1.0.md` + screenshots
6. Post LinkedIn (per `docs/linkedin_launch.md`)
7. Rehearse + record demo (per `docs/demo_script.md`)
8. Cross-post teaser on X/Twitter