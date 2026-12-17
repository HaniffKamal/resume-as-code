---
name: review-resume
description: Review a tailored resume before publishing — schema and [VERIFY] honesty gate, provenance of every claim against profile/master.json, ATS keyword coverage against a job description, and formatting/length checks. Use when the user asks to review, check, QA, or asks "is this ready to push" for a resume in resumes/<company>/.
argument-hint: "<resumes/company> [jd path]"
---

# Review Resume

Read-only pre-publish QA for one tailored resume. Report findings and ranked fixes.
Apply nothing until the user explicitly asks after seeing the report.

## Required reading

- `.claude/skills/tailor-resume/references/tailoring-rules.md` — the canonical honesty
  and selection rules. Judge against them; never restate or soften them.
- `references/review-rubric.md` — severity rules, calibrated thresholds, and check
  definitions.

## Steps

1. **Resolve the target.**
   - Use `$ARGUMENTS[0]` when given. Accept `resumes/<company>`, `<company>`, or a path
     to `resume.json`.
   - Otherwise list directories under `resumes/` that contain `resume.json` and ask
     which one.
   - The deployed repo will be `<company>-resume`; the folder name is part of the
     publish contract.

2. **Run the machine gates.**

   ```bash
   npm run validate
   node .claude/skills/review-resume/scripts/check.mjs resumes/<company>
   ```

   - `npm run validate` is CI parity, but it validates every resume. If failures belong
     to another directory, record them as pre-existing and keep reviewing the target.
   - `check.mjs` exits 1 only when it finds blocking issues. Its JSON reports
     `findings` by severity (`blocking`, `warning`), counts under `summary`, and
     artifact info.
   - If it reports `deps-not-installed`, run `npm ci` and retry.

3. **Audit provenance by hand.** The script catches exact mismatches; you still judge
   meaning:
   - Every employer, title, date, institution, certificate, and metric must trace to
     `profile/master.json`.
   - Rephrasing is allowed only when the underlying fact is unchanged. "Reduced p99
     latency" is illegal unless the master already states a latency result.
   - A number missing from the master may be derived (e.g. a count of services the
     master lists). Demand the source. If none exists, it is blocking.
   - A skill keyword must appear somewhere in the master, including project highlights;
     otherwise it is unverified.
   - Never remove a `[VERIFY]` marker yourself. Only the candidate can confirm the
     claim. It stays blocking until they remove it or the line goes.

4. **Review content and ordering.**
   - `basics.summary` matches the target role and contains no claim absent from the
     master.
   - Work entries lead with the most JD-relevant role. Keep the MIMOS/Himex/Panasonic
     descriptions original; prefer reordering skills and emphasis over rewriting
     history.
   - Skills groups lead with the role's discipline (DevOps role → cloud, IaC, CI/CD
     first). Within groups, JD keywords lead.
   - Bullets: one rendered line each, 110–150 characters, outcome/metric/tool first,
     no first person, no multi-clause run-ons, no duplicates.
   - No commentary, TODOs, or "Gaps vs JD" text inside the JSON. Gaps belong in the
     report.

5. **Score ATS coverage.** Requires a JD; take it from `$ARGUMENTS[1]`, a path the user
   gives, or pasted text. If there is no JD, skip this step and say so explicitly.
   - Extract hard requirements: must-have skills and tools, years of experience,
     domain, degree or certification.
   - For each, find master evidence and check whether the resume contains the JD's
     exact phrase where ATS matching matters (e.g. "Infrastructure as Code", not only
     "IaC").
   - Output the coverage table from the rubric. Missing requirements go in
     "Gaps vs JD" — never into the resume.

6. **Check publish readiness.**
   - `config.json` exists and its `visibility` is intentional. Deploy defaults to
     public when the file is missing.
   - If PDFs or HTML exist, compare mtimes with `resume.json`; older artifacts are
     stale. CI regenerates `resume.pdf`, but a hand-delivered custom-named PDF can go
     stale.
   - If `pdfinfo` is available:

     ```bash
     pdfinfo <pdf> | grep '^Pages:'
     ```

     Two pages is fine when page two is well filled; more than two is a should-fix.
   - If `pdftotext` is available, compare the last page with page one:

     ```bash
     pages=$(pdfinfo <pdf> | awk '/^Pages:/{print $2}')
     pdftotext -f 1 -l 1 <pdf> - | wc -w
     pdftotext -f "$pages" -l "$pages" <pdf> - | wc -w
     ```

     A last page under roughly 20% of page one is a near-empty spillover. Recommend
     trimming to one page or adding real master content — never filler.
   - Do not render unless the user asks — these overwrite generated files:

     ```bash
     FILE_PATH=resumes/<company> npm run export-html
     FILE_PATH=resumes/<company> npm run export-pdf
     ```

7. **Report.** Use the format below. Do not edit the resume.

## Report format

```markdown
## Verdict: BLOCKED — resumes/<company>

### Blocking
1. `work[0].position` — "Senior Platform Engineer" vs master "Platform Engineer".
   Titles are never altered (`tailoring-rules.md`). Fix the title, or correct the
   master if it is the master that is wrong.

### Should-fix
1. `skills[2].keywords[4]` — "Kubernetes" appears nowhere in the master. Source it
   or remove it.

### Nice-to-have
- `projects[1].highlights[3]` is 182 chars and will wrap to two lines.

### ATS coverage
| JD requirement | Master evidence | Resume phrase | Status |
|---|---|---|---|
| Terraform | project highlights | "Terraform" | covered |
| Kubernetes | none | — | gap |

### Gaps vs JD
- Kubernetes: not in the master. Add it to `profile/master.json` only if true.

### Not checked
- No JD supplied, so ATS coverage was skipped.
- PDF not rendered; page count taken from the existing artifact.
```

Verdicts:

- **BLOCKED** — any blocking finding.
- **READY WITH FIXES** — no blockers, warnings worth fixing.
- **READY** — no blockers and no meaningful warnings.

Every finding needs a JSON pointer and concrete evidence. When there are findings, end
with a ranked "Want me to apply 1–3?" — the review itself changes nothing. If the
verdict is READY with nothing to fix, say so and stop.

## Decision rules

- `[VERIFY]` is a candidate decision, not a reviewer decision.
- A missing number is a question, not a verdict; ask for its source before calling it
  fabrication.
- Do not flag the two-page format itself, missing trailing periods, or JSON-Resume field
  names. Do flag a near-empty last page.
- Another tailored resume is never evidence. `profile/master.json` is the only source.
- Style-only preferences are Nice-to-have; provenance and honesty issues are Blocking.

## Done when

- Both commands ran, or the report states why they could not.
- Every blocking item names the pointer and the master value it contradicts.
- The ATS table exists when a JD was supplied; its absence is stated otherwise.
- No files were modified by the review, except dependencies if `npm ci` was needed.
