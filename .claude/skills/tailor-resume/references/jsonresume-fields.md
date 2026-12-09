# Resume Fields Reference (engineering theme)

Resume documents follow the JSON Resume shape, validated by
`schema/resume.schema.json`. This repo's theme is a local fork of
`jsonresume-theme-engineering` in `themes/engineering/` (see its README). It
accepts both legacy and modern field names — prefer the names already used in
`resumes/sample/resume.json` for consistency.

## Sections the theme renders

Anything not listed here (e.g. `interests[]`, `references[]`, `basics.label`)
is accepted by the schema but does NOT appear on the page.

- `basics`: `name` (required), `email`, `phone`, `website`, `summary`,
  `location { city, countryCode }`, `profiles[].url` (shown in the contact
  line).
- `work[]`: `company`, `position`, `location`, `startDate`, `endDate`,
  `highlights[]`. Use legacy `company`: the modern `name` validates but is not
  shown as the employer. `summary` and `website`/`url` are not shown.
- `volunteer[]`: `organization`, `position`, `location`, `startDate`,
  `endDate`, `summary`, `highlights[]`.
- `education[]`: `institution`, `studyType`, `city`, `startDate`, `endDate`,
  `score`, `courses[]` (`area`, `gpa`, `specialization` are not shown).
- `skills[]`: `name`, `keywords[]` (`level` is not shown).
- `awards[]`: `title`, `summary` (`date` and `awarder` are accepted but not
  shown).
- `projects[]`: `name`, `entity`, `description`, `url`, `startDate`,
  `endDate`, `highlights[]`, `keywords[]` (shown as a "Tech:" line).
- `certificates[]`: `name`, `issuer`, `date`, `url` (rendered as
  "Certifications").
- `languages[]`: `language`, `fluency`.

## Dates

Strings in `YYYY`, `YYYY-MM`, or `YYYY-MM-DD`. Omit `endDate` for current roles.
A year-only date prints as just the year. A project with only a `startDate`
shows that single date (work entries without `endDate` show "— Present"). A
project with only an `endDate` shows just its completion date: use this when
the start month is unknown, rather than inventing a `startDate`.

## HTML in text fields

`summary` and `highlights` strings may contain inline HTML — the theme renders
it. The sample uses `<strong>`, `<em>`, and `<a href="...">`. Use sparingly for
emphasis and links; never to fabricate structure.

## Validate before finishing

Always run `npm run validate` after writing a resume document.
