# Review Rubric

Definitions, thresholds, and examples for `review-resume`. Read this alongside
`.claude/skills/tailor-resume/references/tailoring-rules.md`; that file wins on any
conflict.

## Severity

| Severity | Meaning | Examples |
|---|---|---|
| **Blocking** | Cannot deploy truthfully or cannot build | schema error, surviving `[VERIFY]`, altered employer/title/date, unknown employer, unreadable JSON, missing target |
| **Should-fix** | Deploys, but the claim or quality is doubtful | number with no master source, skill keyword absent from master, unknown project or certificate, stale PDF, duplicate bullet, bullet over 150 chars |
| **Nice-to-have** | Polish | summary over 700 chars, unusual folder name, skills group order, wording suggestions |

A `[VERIFY]` marker is always Blocking and always the candidate's call. The reviewer
never removes it.

## Provenance

The master is the only source of truth. For each resume field:

- **Employer / institution** — exact entity must exist in the master. Unknown → Blocking.
- **Certificate** — exact name should exist in the master. Unknown → Should-fix unless
  the claim looks fabricated, then Blocking.
- **Title / position / study type / area** — must match the master exactly. Titles are
  never altered, shortened, or promoted.
- **Dates** — must match the master exactly. `endDate` absent means present; do not
  require it to exist in both.
- **Metrics** — every number must appear in the master, or be derivable from facts the
  master states. Examples:
  - Master: "17.5% to 8.1%, a 54% relative reduction" → "54% relative WER reduction"
    is covered.
  - Master lists four detectors → "unified four detectors" is covered.
  - Master lists three detectors → "unified five detectors" is not covered.
- **Skills / keywords** — the exact term or an unambiguous expansion must appear in the
  master, including project highlights. "IaC" in the master covers "Infrastructure as
  Code"; "Kubernetes" in the JD but not the master does not.
- **Projects** — name or URL must match a master project. A renamed project needs the
  master to support the new name.

Rewriting that adds a fact is fabrication even if the sentence is plausible. Rewriting
that changes only vocabulary is allowed.

## ATS coverage

Only run when a JD is supplied. Build the table requirement by requirement, not by
counting keyword overlaps.

1. **Extract requirements.** Prefer lines under "Requirements", "Must have", "You
   have", or bullets containing "experience with", "proficient in", "years of",
   "degree". Ignore company blurb and benefits.
2. **Classify each requirement** as skill/tool, years, domain, degree, certificate, or
   soft skill.
3. **Find master evidence.** Quote the master field or highlight that proves it. No
   evidence → gap.
4. **Check the resume phrase.** ATS matching favors exact strings from the JD. Flag
   synonym-only matches as `partial`: "Infrastructure as Code" required, resume says
   only "IaC"; "CI/CD" required, resume says "continuous delivery".
5. **Status values:** `covered` (exact phrase present), `partial` (synonym or implied),
   `gap` (not in resume), `unsupported` (in resume but not in master — Blocking).

Missing requirements are never added to the resume. They go in "Gaps vs JD" with the
action: add to master only if true.

## Formatting calibration

Measured from the tailored resumes in this repo (2026-12), not invented:

| Signal | Observed range | Review threshold |
|---|---|---|
| Work/project highlight length | 110–136 chars | warn over 150, strong over 200 |
| `basics.summary` | 485–558 chars | warn under 250 or over 700 |
| Pages | 2 | warn over 2; page 2 should be well filled |
| Last-page word count | 20%+ of page 1 | warn under 20%; a 2-page PDF with a 69-word second page is a spillover |
| Work entries | 3 | no hard rule; JD relevance decides order |
| Highlights per resume | 11–17 | no hard rule |

One rendered line per bullet is the target. Character count is a proxy: the theme's
column width plus font size means roughly 140–150 characters before wrapping. Long
master bullets must be condensed, never pasted whole.

Ordering checks:

- The first work entry and the first skills group should be the ones the JD emphasizes.
- For a DevOps role, cloud/IaC/CI-CD/containers lead. For an AI role, GenAI/LLM/RAG/
  model training lead.
- Within a group, put the JD's exact terms first.

## Report rules

- One finding per line, with a JSON pointer such as `work[0].highlights[2]`.
- Quote the resume text and the master text side by side when they disagree.
- Rank Should-fix items by deploy risk, then recruiter impact, then polish.
- State what was not checked: no JD, no render, `pdfinfo` unavailable, pre-existing
  failures in other resume folders.
- Keep the report under one screen when there are fewer than eight findings.

## Common failure modes

- `[VERIFY]` survives because the user confirmed it verbally but never removed the
  marker. Validate still fails; the marker must go in the file.
- The summary was tightened into a claim the master does not support.
- A JD keyword was copied into `skills` as if it were experience.
- A hand-delivered PDF is older than the JSON it was generated from.
- The folder was named after the role, not the company, changing the deployed repo
  name.
- Commentary from the tailoring session ("Gaps vs this JD", "Note:") leaked into the
  JSON. Schema `additionalProperties: true` will not catch it.
