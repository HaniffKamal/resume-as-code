# Taste

## Resume workflow

- Wants tailored resumes delivered as a PDF in the repo's `resumes/` directory (e.g. `/home/isp/nep/personal/resume-as-code/resumes`), not committed/added as a file elsewhere in the repo. Confidence: 0.8

## Tooling

- Wants agent skills authored in the Claude Code layout (`.claude/skills/<name>/`) so they show up as `/`-invocable commands, rather than living only in tool-specific dirs like `.commandcode/skills/`. Confidence: 0.6

## Resume content & formatting

- Prefers one bullet per line in resume experience sections (no multi-line wrapped bullets); is fine with a 2-page resume as long as the second page is well filled (not a near-empty spillover). Confidence: 0.75
- Does not want existing work-experience entries (e.g. MIMOS) rewritten or overclaimed; prefers keeping them original and instead reordering/emphasizing relevant skills (e.g. DevOps items first when applying to DevOps roles). Confidence: 0.7
