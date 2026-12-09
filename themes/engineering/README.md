# Engineering theme (local fork)

This is the theme `npm run export-html` renders every resume with. It is a copy
of [jsonresume-theme-engineering](https://github.com/skoenig/jsonresume-theme-engineering)
0.3.1 by Sören König (MIT license), wired in through `package.json` as
`"jsonresume-theme-engineering": "file:themes/engineering"`, so the build
scripts still pass `--theme jsonresume-theme-engineering` unchanged.

## Changes from upstream 0.3.1

- New sections: **Projects** (`projects[]`), **Certifications**
  (`certificates[]`) and **Languages** (`languages[]`).
- The contact line also shows `basics.profiles[].url` (e.g. GitHub, LinkedIn).
- Year-only dates such as `"2026"` print as `2026`, not `Jan 2026`.
- A project with only a `startDate` shows that single date rather than
  "— Present"; a project with only an `endDate` shows just its completion
  date (e.g. `Dec 2026`).

Everything else (layout, CSS, existing sections) is unchanged. Each new section
renders only when its array is non-empty, so resumes without those fields look
exactly as before.

`render.test.js` covers the new sections and runs with `npm test`.
