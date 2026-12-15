#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"

const USAGE = "usage: node .claude/skills/review-resume/scripts/check.mjs <resumes/company>"

function emit(payload, code) {
  console.log(JSON.stringify(payload, null, 2))
  process.exit(code)
}

function findRoot(start) {
  let dir = path.resolve(start)
  while (true) {
    if (fs.existsSync(path.join(dir, "schema", "resume.schema.json"))) return dir
    const parent = path.dirname(dir)
    if (parent === dir) throw new Error("schema/resume.schema.json not found")
    dir = parent
  }
}

function readJson(file) {
  try {
    return { value: JSON.parse(fs.readFileSync(file, "utf8")) }
  } catch (error) {
    return { error }
  }
}

function normalize(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}

const STOP_WORDS = new Set([
  "and",
  "the",
  "with",
  "for",
  "from",
  "into",
  "over",
  "under",
  "via",
  "per",
  "using",
  "based",
])

function stem(word) {
  return word.length > 4 && word.endsWith("s") ? word.slice(0, -1) : word
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function containsTerm(corpus, term) {
  if (term.length > 3) return corpus.includes(term)
  const pattern = new RegExp(`(^|[^a-z0-9+#])${escapeRegExp(term)}(?=[^a-z0-9+#]|$)`)
  return pattern.test(corpus)
}

function keywordCovered(keyword, corpus, words) {
  const base = normalize(keyword).replace(/\s*\([^)]*\)\s*$/, "")
  if (!base) return true
  if (containsTerm(corpus, base)) return true
  const tokens = base
    .split(/[^a-z0-9+#./-]+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token))
  if (tokens.length === 0) return containsTerm(corpus, base)
  return tokens.every((token) => containsTerm(corpus, token) || words.has(stem(token)))
}

function snippet(value, limit = 120) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim()
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text
}

function collectVerify(value, at, out) {
  if (typeof value === "string") {
    if (value.includes("[VERIFY]")) out.push({ at: at || "(root)", text: snippet(value) })
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectVerify(item, `${at}[${index}]`, out))
    return
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      collectVerify(item, at ? `${at}.${key}` : key, out)
    }
  }
}

const SKIP_KEYS = new Set([
  "startDate",
  "endDate",
  "date",
  "releaseDate",
  "birthDate",
  "phone",
  "email",
  "url",
  "website",
  "username",
  "image",
  "postalCode",
])

function walkStrings(value, at, visit, skipKeys = SKIP_KEYS) {
  if (typeof value === "string") {
    visit(at, value)
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkStrings(item, `${at}[${index}]`, visit, skipKeys))
    return
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (skipKeys.has(key)) continue
      walkStrings(item, at ? `${at}.${key}` : key, visit, skipKeys)
    }
  }
}

let root
try {
  root = findRoot(process.cwd())
} catch (error) {
  emit({ ok: false, error: error.message, hint: "Run this from inside the resume-as-code repo." }, 2)
}

const argv = process.argv.slice(2)
if (argv.includes("--help") || argv.includes("-h")) {
  console.log(USAGE)
  process.exit(0)
}

const unknownFlag = argv.find((arg) => arg.startsWith("-"))
if (unknownFlag) emit({ ok: false, error: `Unknown option: ${unknownFlag}`, usage: USAGE }, 2)

function resolveTarget(arg) {
  if (!arg) {
    const resumesDir = path.join(root, "resumes")
    const candidates = fs.existsSync(resumesDir)
      ? fs
          .readdirSync(resumesDir, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => `resumes/${entry.name}`)
          .filter((rel) => fs.existsSync(path.join(root, rel, "resume.json")))
      : []
    if (candidates.length === 1) return candidates[0]
    emit(
      {
        ok: false,
        error: "Target required.",
        candidates,
        usage: USAGE,
      },
      2,
    )
  }

  let rel = arg.replace(/\\/g, "/").replace(/\/+$/, "")
  if (rel.endsWith("/resume.json")) rel = rel.slice(0, -"/resume.json".length)
  if (path.isAbsolute(rel)) rel = path.relative(root, rel)
  rel = path.normalize(rel).replace(/\\/g, "/").replace(/^\.\//, "")

  if (!rel.startsWith("resumes/")) {
    const company = path.basename(rel)
    if (fs.existsSync(path.join(root, "resumes", company, "resume.json"))) {
      rel = `resumes/${company}`
    }
  }

  if (!fs.existsSync(path.join(root, rel, "resume.json"))) {
    emit({ ok: false, error: `No resume.json found in ${rel}.`, usage: USAGE }, 2)
  }
  return rel
}

const target = resolveTarget(argv.find((arg) => !arg.startsWith("-")))
const targetDir = path.join(root, target)
const findings = []

function add(severity, code, at, message, evidence) {
  findings.push({ severity, code, at, message, ...(evidence === undefined ? {} : { evidence }) })
}

const resumeRead = readJson(path.join(targetDir, "resume.json"))
if (resumeRead.error) {
  add("blocking", "invalid-json", "resume.json", `Cannot parse JSON: ${resumeRead.error.message}`)
  emit(
    {
      target,
      ok: false,
      summary: { blocking: findings.length, warning: 0 },
      findings,
    },
    1,
  )
}
const resume = resumeRead.value

let core
try {
  core = await import(pathToFileURL(path.join(root, "scripts", "lib", "validate-core.mjs")).href)
} catch (error) {
  add(
    "blocking",
    "deps-not-installed",
    "(repo)",
    "Cannot load scripts/lib/validate-core.mjs. Run `npm ci`; this skill expects the resume-as-code repo layout.",
    snippet(error.message),
  )
}

if (core) {
  const schemaRead = readJson(path.join(root, "schema", "resume.schema.json"))
  if (schemaRead.error) {
    add("blocking", "schema-unreadable", "schema/resume.schema.json", schemaRead.error.message)
  } else {
    try {
      const validate = core.createValidator(schemaRead.value)
      const result = core.validateDocument(validate, resume)
      for (const message of result.errors) add("blocking", "schema-error", "(root)", message)
    } catch (error) {
      add("blocking", "schema-unreadable", "schema/resume.schema.json", error.message)
    }
  }
}

const verifyHits = []
collectVerify(resume, "", verifyHits)
for (const hit of verifyHits) {
  add(
    "blocking",
    "verify-marker",
    hit.at,
    "Unresolved [VERIFY] marker. The candidate must confirm the claim and remove the marker, or delete the line.",
    hit.text,
  )
}

const masterRead = readJson(path.join(root, "profile", "master.json"))
const master = masterRead.value
const masterIsObject = Boolean(master) && typeof master === "object" && !Array.isArray(master)
if (masterRead.error) {
  add(
    "blocking",
    "missing-master",
    "profile/master.json",
    `Cannot read the master profile: ${masterRead.error.message}`,
  )
} else if (!masterIsObject) {
  add(
    "blocking",
    "invalid-master",
    "profile/master.json",
    "The master profile must be a JSON object.",
  )
}

if (masterIsObject) {
  const masterStrings = []
  walkStrings(master, "", (_at, value) => masterStrings.push(value), new Set())
  const masterCorpus = masterStrings.map(normalize).join("\n")
  const masterWords = new Set()
  for (const value of masterStrings) {
    for (const word of normalize(value).split(/[^a-z0-9+#./-]+/)) {
      if (word) masterWords.add(stem(word))
    }
  }
  const masterNumbers = new Set()
  for (const value of masterStrings) {
    for (const match of value.matchAll(/\d+(?:[.,]\d+)*/g)) {
      masterNumbers.add(match[0].replace(/,/g, ""))
    }
  }

  const masterWork = Array.isArray(master.work) ? master.work : []
  for (const [index, entry] of (resume.work ?? []).entries()) {
    const key = normalize(entry.company ?? entry.name)
    const match = masterWork.find((item) => normalize(item.company ?? item.name) === key)
    if (!match) {
      add(
        "blocking",
        "unknown-employer",
        `work[${index}].company`,
        "Employer is not in profile/master.json.",
        snippet(entry.company ?? entry.name),
      )
      continue
    }
    if (normalize(entry.position) !== normalize(match.position)) {
      add(
        "blocking",
        "title-mismatch",
        `work[${index}].position`,
        "Job title differs from the master. Titles are never altered.",
        { resume: entry.position ?? null, master: match.position ?? null },
      )
    }
    if (normalize(entry.startDate) !== normalize(match.startDate)) {
      add(
        "blocking",
        "start-date-mismatch",
        `work[${index}].startDate`,
        "Start date differs from the master.",
        { resume: entry.startDate ?? null, master: match.startDate ?? null },
      )
    }
    if (normalize(entry.endDate) !== normalize(match.endDate)) {
      add(
        "blocking",
        "end-date-mismatch",
        `work[${index}].endDate`,
        "End date differs from the master. Omit endDate only for the current role.",
        { resume: entry.endDate ?? null, master: match.endDate ?? null },
      )
    }
  }

  const masterEducation = Array.isArray(master.education) ? master.education : []
  for (const [index, entry] of (resume.education ?? []).entries()) {
    const candidates = masterEducation.filter(
      (item) => normalize(item.institution) === normalize(entry.institution),
    )
    if (candidates.length === 0) {
      add(
        "blocking",
        "unknown-institution",
        `education[${index}].institution`,
        "Institution is not in profile/master.json.",
        snippet(entry.institution),
      )
      continue
    }
    const match =
      candidates.find(
        (item) =>
          (entry.studyType && normalize(item.studyType) === normalize(entry.studyType)) ||
          (entry.area && normalize(item.area) === normalize(entry.area)) ||
          (entry.endDate && normalize(item.endDate) === normalize(entry.endDate)),
      ) ?? candidates[0]
    for (const field of ["area", "studyType", "endDate"]) {
      if (entry[field] && match[field] && normalize(entry[field]) !== normalize(match[field])) {
        add(
          "warning",
          "education-mismatch",
          `education[${index}].${field}`,
          `Education ${field} differs from the master.`,
          { resume: entry[field], master: match[field] },
        )
      }
    }
  }

  const masterCertificates = new Set(
    (master.certificates ?? []).map((item) => normalize(item.name)),
  )
  for (const [index, certificate] of (resume.certificates ?? []).entries()) {
    if (!masterCertificates.has(normalize(certificate.name))) {
      add(
        "warning",
        "certificate-not-in-master",
        `certificates[${index}].name`,
        "Certificate is not in the master. Verify it is real and spelled as issued.",
        snippet(certificate.name),
      )
    }
  }

  const masterProjects = Array.isArray(master.projects) ? master.projects : []
  for (const [index, project] of (resume.projects ?? []).entries()) {
    const match = masterProjects.find(
      (item) =>
        normalize(item.name) === normalize(project.name) ||
        (project.url && normalize(item.url) === normalize(project.url)),
    )
    if (!match) {
      add(
        "warning",
        "project-not-in-master",
        `projects[${index}].name`,
        "Project is not in the master by name or URL. Verify it is real.",
        snippet(project.name),
      )
    }
  }

  for (const [groupIndex, group] of (resume.skills ?? []).entries()) {
    for (const [keywordIndex, keyword] of (group.keywords ?? []).entries()) {
      if (!keywordCovered(keyword, masterCorpus, masterWords)) {
        add(
          "warning",
          "skill-not-in-master",
          `skills[${groupIndex}].keywords[${keywordIndex}]`,
          "Skill keyword does not appear anywhere in the master. Source it or remove it.",
          snippet(keyword),
        )
      }
    }
  }

  const seenNumbers = new Set()
  walkStrings(resume, "", (at, value) => {
    for (const match of value.matchAll(/\d+(?:[.,]\d+)*/g)) {
      const token = match[0].replace(/,/g, "")
      if (masterNumbers.has(token)) continue
      const key = `${at}|${token}`
      if (seenNumbers.has(key)) continue
      seenNumbers.add(key)
      add(
        "warning",
        "number-not-in-master",
        at,
        `Number ${match[0]} does not appear in the master. Find its source or remove it.`,
        snippet(value),
      )
    }
  })
}

const summary = resume.basics?.summary ?? ""
if (summary.length && summary.length < 250) {
  add(
    "warning",
    "short-summary",
    "basics.summary",
    "Summary is shorter than the calibrated 485–558 character range.",
    summary.length,
  )
}
if (summary.length > 700) {
  add(
    "warning",
    "long-summary",
    "basics.summary",
    "Summary is long enough to crowd the first page.",
    summary.length,
  )
}

const highlightSeen = new Map()
let highlightCount = 0
for (const section of ["work", "projects"]) {
  for (const [entryIndex, entry] of (resume[section] ?? []).entries()) {
    for (const [highlightIndex, highlight] of (entry.highlights ?? []).entries()) {
      highlightCount += 1
      const at = `${section}[${entryIndex}].highlights[${highlightIndex}]`
      if (highlight.length > 150) {
        add(
          "warning",
          "long-highlight",
          at,
          `Highlight is ${highlight.length} characters; the calibrated range is 110–136 and long bullets wrap.`,
          snippet(highlight),
        )
      }
      const key = normalize(highlight)
      if (highlightSeen.has(key)) {
        add(
          "warning",
          "duplicate-highlight",
          at,
          `Duplicate of ${highlightSeen.get(key)}.`,
          snippet(highlight),
        )
      } else {
        highlightSeen.set(key, at)
      }
    }
  }
}

const configPath = path.join(targetDir, "config.json")
let visibility = null
if (!fs.existsSync(configPath)) {
  add(
    "warning",
    "missing-config",
    "config.json",
    "config.json is missing; deploy defaults to a public repository.",
  )
} else {
  const configRead = readJson(configPath)
  if (configRead.error) {
    add("blocking", "invalid-config", "config.json", `Cannot parse JSON: ${configRead.error.message}`)
  } else {
    visibility = configRead.value?.visibility ?? null
    if (visibility !== "public" && visibility !== "private") {
      add(
        "warning",
        "invalid-visibility",
        "config.json",
        'visibility should be "public" or "private".',
        visibility,
      )
    }
  }
}

const company = path.basename(target)
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(company)) {
  add(
    "warning",
    "folder-name",
    target,
    "Folder name is not kebab-case; it becomes the deployed repository name.",
    company,
  )
}

const resumeMtime = fs.statSync(path.join(targetDir, "resume.json")).mtimeMs
const artifacts = fs
  .readdirSync(targetDir, { withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(pdf|html)$/i.test(entry.name))
  .map((entry) => {
    const stat = fs.statSync(path.join(targetDir, entry.name))
    return { name: entry.name, bytes: stat.size, stale: stat.mtimeMs < resumeMtime }
  })
for (const artifact of artifacts.filter((item) => item.stale)) {
  add(
    "warning",
    "stale-artifact",
    artifact.name,
    "Generated artifact is older than resume.json. Regenerate before sharing or publishing.",
  )
}

const severityRank = { blocking: 0, warning: 1 }
findings.sort(
  (a, b) =>
    severityRank[a.severity] - severityRank[b.severity] ||
    a.code.localeCompare(b.code) ||
    a.at.localeCompare(b.at),
)

const blocking = findings.filter((item) => item.severity === "blocking")
const warnings = findings.filter((item) => item.severity === "warning")

emit(
  {
    target,
    ok: blocking.length === 0,
    summary: {
      blocking: blocking.length,
      warning: warnings.length,
      work: (resume.work ?? []).length,
      projects: (resume.projects ?? []).length,
      skillGroups: (resume.skills ?? []).length,
      highlights: highlightCount,
      summaryLength: summary.length,
      visibility,
    },
    findings,
    info: {
      artifacts,
      hasMaster: masterIsObject,
    },
  },
  blocking.length ? 1 : 0,
)
