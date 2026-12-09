const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { render } = require("./index.js")

const base = { basics: { name: "Ada Lovelace" } }

test("renders projects with entity, description, url, highlights and keywords", () => {
  const html = render({
    ...base,
    projects: [
      {
        name: "Analytical Engine Notes",
        entity: "Royal Society",
        description: "Self-project. <em>Annotated</em> translation.",
        url: "https://example.com/notes",
        startDate: "1842-10",
        endDate: "1843-07",
        highlights: ["Wrote the first published <strong>algorithm</strong>."],
        keywords: ["Bernoulli numbers", "Punched cards"],
      },
    ],
  })
  assert.match(html, /<h2>Projects<\/h2>/)
  assert.match(html, /Analytical Engine Notes/)
  assert.match(html, /Royal Society/)
  assert.match(html, /Self-project\. <em>Annotated<\/em> translation\./)
  assert.match(html, /<a href="https:\/\/example\.com\/notes">example\.com\/notes<\/a>/)
  assert.match(html, /<li>Wrote the first published <strong>algorithm<\/strong>\.<\/li>/)
  assert.match(html, /Bernoulli numbers, Punched cards/)
  assert.match(html, /Oct 1842 — Jul 1843/)
})

test("a project with only a year-only startDate shows that year, not 'Jan' or 'Present'", () => {
  const html = render({ ...base, projects: [{ name: "P", startDate: "2026" }] })
  const projects = html.slice(html.indexOf('<section id="projects">'))
  assert.match(projects, /<div class="date">\s*2026\s*<\/div>/)
  assert.doesNotMatch(projects, /Jan 2026|Present/)
})

test("a project with only an endDate shows just that completion date", () => {
  const html = render({ ...base, projects: [{ name: "P", endDate: "2026-12" }] })
  const projects = html.slice(html.indexOf('<section id="projects">'))
  assert.match(projects, /<div class="date">\s*Dec 2026\s*<\/div>/)
  assert.doesNotMatch(projects, /Present|—/)
})

test("renders certificates with issuer and month-year date", () => {
  const html = render({
    ...base,
    certificates: [
      { name: "Cert A", issuer: "Issuer A", date: "2025-12" },
      { name: "Cert B", date: "2025-08", url: "https://example.com/b" },
    ],
  })
  assert.match(html, /<h2>Certifications<\/h2>/)
  assert.match(html, /<strong>Cert A<\/strong>, Issuer A \(Dec 2025\)/)
  assert.match(html, /<strong><a href="https:\/\/example\.com\/b">Cert B<\/a><\/strong> \(Aug 2025\)/)
})

test("renders languages and profile links", () => {
  const html = render({
    basics: {
      name: "Ada Lovelace",
      profiles: [{ network: "GitHub", username: "ada", url: "https://github.com/ada" }],
    },
    languages: [
      { language: "English", fluency: "Native" },
      { language: "French" },
    ],
  })
  assert.match(html, /<h2>Languages<\/h2>/)
  assert.match(html, /<strong>English<\/strong> \(Native\), <strong>French<\/strong>/)
  assert.match(html, /<a href="https:\/\/github\.com\/ada">github\.com\/ada<\/a>/)
})

test("justifies the summary on wide screens and print only, without auto-hyphenation", () => {
  const html = render(base)
  assert.match(html, /@media screen and \(min-width: 600px\), print \{\s*#basics \.summary p \{\s*text-align: justify;/)
  assert.doesNotMatch(html, /hyphens:\s*auto/)
})

test("omits the new sections when their arrays are missing or empty", () => {
  const html = render({ ...base, projects: [], certificates: [] })
  assert.doesNotMatch(html, /<h2>(Projects|Certifications|Languages)<\/h2>/)
})

test("the sample resume still renders its existing sections", () => {
  const samplePath = path.join(__dirname, "..", "..", "resumes", "sample", "resume.json")
  const html = render(JSON.parse(fs.readFileSync(samplePath, "utf8")))
  for (const heading of ["Skills", "Work Experience", "Education", "Awards & Recognitions"]) {
    assert.ok(html.includes(`<h2>${heading}</h2>`), `missing ${heading}`)
  }
})
