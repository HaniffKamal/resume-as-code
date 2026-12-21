# Taste
- Wants tailored resumes delivered as a PDF in the repo's `resumes/` directory (e.g. `/home/isp/nep/personal/resume-as-code/resumes`), not committed/added as a file elsewhere in the repo. Confidence: 0.8
- Wants agent skills authored in the Claude Code layout (`.claude/skills/<name>/`) so they show up as `/`-invocable commands, rather than living only in tool-specific dirs like `.commandcode/skills/`. Confidence: 0.6
- Never let a tailored resume claim experience, skills, or keywords that are not in the master resume or that the user does not actually have (e.g. Generative AI work); when a JD asks for something he hasn't done, drop it rather than stretching the wording. Confidence: 0.9
- Resume bullets should avoid overly granular specifics — posting age ("17 hours"), library version numbers, exact before→after numbers like "17.5 to 8.1"; state improvements as a percentage instead ("~10% improvement"). Confidence: 0.75
- Keeps resume skill sections technical-only; happy to delete soft skills (Communication, Technical Documentation, Cross-Functional Teamwork) to free space for more technical bullets. Confidence: 0.7
- Prefers one bullet per line in resume experience sections (no multi-line wrapped bullets); is fine with a 2-page resume as long as the second page is well filled (not a near-empty spillover). Confidence: 0.75
- Does not want existing work-experience entries (e.g. MIMOS) rewritten or overclaimed; prefers keeping them original and instead reordering/emphasizing relevant skills (e.g. DevOps items first when applying to DevOps roles). Confidence: 0.7
