// The record, parsed and checked at build time. Anything here that throws fails
// `astro build`, so a broken record or private data can't reach a page (spec §10, ADR 0007).
import { z } from "zod";
import raw from "../../portfolio.json";
import { parseBrag, slug, type BragFile } from "./brag";

const Backs = z.object({ story: z.string(), org: z.string(), label: z.string() });

const Project = z.looseObject({
  name: z.string(),
  one_liner: z.string(),
  status: z.enum(["live", "deployed", "measured", "released", "building", "planned", "next"]).optional(),
  backs: z.array(Backs).default([]),
  url: z.string().default(""),
  repo: z.string().default(""),
  depth: z.number().int().min(0).max(4),
  skills: z.array(z.string()).default([]),
  evidence: z.array(z.string()).default([]),
  case_study: z.string().optional(),
});

// Several artifacts told as one project on /resume/. The kit's scripts don't read this.
const ResumeEntry = z.object({
  name: z.string(),
  members: z.array(z.object({ project: z.string(), label: z.string(), url: z.string().optional() })).min(2),
  bullets: z.array(z.string()).min(1),
  skills: z.array(z.string()).min(1),
});

const Record = z.looseObject({
  profile: z.looseObject({
    name: z.string(),
    preferred_name: z.string().optional(),
    headline: z.string(),
    target_role: z.string(),
    summary: z.string(),
    location: z.string(),
    email: z.string().optional(),
    availability: z.string().optional(),
  }),
  links: z.looseObject({
    site: z.string().optional(),
    github: z.string(),
    linkedin: z.string(),
  }),
  experience: z.array(
    z.looseObject({
      title: z.string(),
      org: z.string(),
      start: z.string(),
      end: z.string(),
      highlights: z.array(z.string()).default([]),
    }),
  ),
  artifacts: z.array(Project).default([]),
  in_flight: z.array(Project).default([]),
  side_projects: z.array(Project).default([]),
  resume_entries: z.array(ResumeEntry).default([]),
  education_line: z.string().optional(),
});

export type Project = z.infer<typeof Project>;

// Raw text of the mirrored files, read at build time.
const bragText = import.meta.glob<string>("../../brag/entries/*.md", { query: "?raw", import: "default", eager: true });
const storyText = import.meta.glob<string>("../../case-studies/*.md", { query: "?raw", import: "default", eager: true });

const base = (path: string) => path.split("/").pop() ?? path;
const PHONE = /\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/;

function phoneKeys(value: unknown, path = "portfolio.json"): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => phoneKeys(v, `${path}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => [
      ...(/phone/i.test(k) ? [`${path}.${k}`] : []),
      ...phoneKeys(v, `${path}.${k}`),
    ]);
  }
  return [];
}

function load() {
  const parsed = Record.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`portfolio.json doesn't match its schema:\n${z.prettifyError(parsed.error)}`);
  }
  const record = parsed.data;
  const problems: string[] = [];

  // Privacy (ADR 0005, spec §10): no phone number anywhere in the record.
  for (const key of phoneKeys(raw)) problems.push(`${key}: no phone numbers in the record (ADR 0005)`);
  const texts: [string, string][] = [
    ["portfolio.json", JSON.stringify(raw)],
    ...Object.entries(bragText),
    ...Object.entries(storyText),
  ];
  for (const [path, text] of texts) {
    if (PHONE.test(text)) problems.push(`${base(path)}: looks like it contains a phone number`);
  }

  // Only curated brag entries are mirrored (raw pulls stay in brag/inbox, which is git-ignored).
  const brag: BragFile[] = Object.entries(bragText).map(([path, text]) => parseBrag(base(path), text));
  for (const b of brag) {
    if (b.status !== "curated") problems.push(`brag/entries/${b.file}: status is "${b.status || "missing"}", expected "curated"`);
  }

  // Every highlight ref resolves to a ### heading (file#slug), as the kit expects.
  const anchors = new Set(brag.flatMap((b) => b.items.map((i) => `${b.file}#${i.anchor}`)));
  for (const job of record.experience) {
    for (const ref of job.highlights) {
      if (!anchors.has(base(ref))) problems.push(`${job.title} at ${job.org}: highlight "${ref}" has no matching brag heading`);
    }
  }

  // Projects (ADR 0006): live work in artifacts, everything else in in_flight; backs point at real stories.
  const stories = new Set(Object.keys(storyText).map((p) => base(p).replace(/\.md$/, "")));
  for (const a of record.artifacts) {
    if (!a.status || !["live", "deployed", "measured"].includes(a.status) || a.depth < 2) {
      problems.push(`artifacts: ${a.name} must be live, deployed or measured at depth 2 or more (ADR 0006, ADR 0012)`);
    }
  }
  for (const p of record.in_flight) {
    if (!p.status || ["live", "deployed", "measured"].includes(p.status) || p.depth > 1) problems.push(`in_flight: ${p.name} must be released, building, planned or next, at depth 0 or 1 (ADR 0006, ADR 0010)`);
  }
  // Side projects (ADR 0009) are for their own sake: they back no story, and "live" means deployed.
  for (const p of record.side_projects) {
    if (!p.status || (p.status === "live" ? p.depth < 2 : p.depth > 1)) {
      problems.push(`side_projects: ${p.name} needs a status: "live" at depth 2 or more, otherwise depth 0 or 1 (ADR 0009)`);
    }
    if (p.backs.length) problems.push(`side_projects: ${p.name} backs a story, so it belongs in artifacts or in_flight (ADR 0009)`);
  }
  for (const p of [...record.artifacts, ...record.in_flight]) {
    for (const b of p.backs) {
      if (!stories.has(b.story)) problems.push(`${p.name}: backs "${b.story}", but there's no case-studies/${b.story}.md`);
    }
  }

  // A grouped résumé entry only names live work, each once, and claims only skills that work has.
  const grouped = new Set<string>();
  for (const e of record.resume_entries) {
    const members = e.members.flatMap(({ project }) => {
      const found = record.artifacts.find((a) => a.name === project);
      if (!found) problems.push(`resume_entries: ${e.name} names "${project}", which isn't in artifacts`);
      if (grouped.has(project)) problems.push(`resume_entries: "${project}" is in more than one place`);
      grouped.add(project);
      return found ? [found] : [];
    });
    for (const s of e.skills) {
      if (!members.some((m) => m.skills.includes(s))) problems.push(`resume_entries: ${e.name} lists "${s}", which none of its projects has`);
    }
  }

  for (const a of [...record.artifacts, ...record.side_projects]) {
    const file = a.case_study ? base(a.case_study).replace(/\.md$/, "") : "";
    if (file && !stories.has(file)) problems.push(`${a.name}'s case_study "${a.case_study}" doesn't exist`);
  }

  if (problems.length) throw new Error(`The record has problems:\n- ${problems.join("\n- ")}`);
  return { record, brag };
}

export const { record, brag } = load();

/** "Dan Wirz" from preferred_name and the last part of the full name. */
export const displayName = record.profile.preferred_name
  ? `${record.profile.preferred_name} ${record.profile.name.split(" ").pop()}`
  : record.profile.name;

// --- Projects and stories, for the pages (spec §5) ---

// To add a status (last: ADR 0012): the zod enum near the top of this file, here, STATUS_LABEL below, the
// badge class in src/components/ProjectCard.astro and the blurb in src/pages/work/[slug].astro.
const STATUS_ORDER = { live: 0, deployed: 1, measured: 2, released: 3, building: 4, planned: 5, next: 6 } as const;
export const STATUS_LABEL = { live: "Live", deployed: "Deployed", measured: "Built and measured", released: "Released", building: "Building", planned: "Planned", next: "Next" } as const;
export type Status = keyof typeof STATUS_LABEL;

export const projectSlug = (name: string) => slug(name);
export const statusOf = (p: Project): Status => p.status ?? "planned";
/** What a project's url is called. A project still being built has no demo to promise (cartkit's is recordings). */
export const urlLabel = (p: Project) => (statusOf(p) === "building" ? "Website" : "Live demo");

/** Live projects first, then deployed, measured, released, building, planned, next; lineup order within each. */
const byStatus = (list: Project[]): Project[] =>
  list
    .map((p, i) => ({ p, i }))
    .sort((a, b) => STATUS_ORDER[statusOf(a.p)] - STATUS_ORDER[statusOf(b.p)] || a.i - b.i)
    .map(({ p }) => p);

/** The work: the projects behind the career story. Home, /work/, /recruiters/ and llms.txt show these. */
export const projects = byStatus([...record.artifacts, ...record.in_flight]);

/** Side projects, shown only on /workbench/ (ADR 0009). */
export const sideProjects = byStatus(record.side_projects);

/** Every project with its own /work/<slug>/ page. */
export const allProjects = [...projects, ...sideProjects];

/** Case-study file names (without .md) that are project deep dives, not employer stories. */
export const projectStories = new Set(
  allProjects.flatMap((p) => (p.case_study ? [base(p.case_study).replace(/\.md$/, "")] : [])),
);

/** Projects whose "backs" names this employer story. */
export const backedBy = (story: string) => projects.filter((p) => p.backs.some((b) => b.story === story));

/** A case study's title: its first "# " line. */
export const caseStudyTitle = (body: string | undefined) => /^#\s+(.+)$/m.exec(body ?? "")?.[1].trim() ?? "";

/** Skills the live projects prove (ADR 0006: planned work never counts). */
export const liveSkills: string[] = [...new Set(record.artifacts.flatMap((a) => a.skills))];

/** Which employer each story is about, for /about/ and /experience/. Reviewed by hand. */
export const STORY_ORG: { [story: string]: string } = {
  "billing-reconciliation-workspace": "Kyros",
  "insurance-eligibility-automation": "Kyros",
  "monolith-modernization": "Kyros",
  "hyp-zero-to-launch": "HYP",
  "real-time-bidding-stripe-holds": "HYP",
  "instagram-handle-verification": "HYP",
  "platform-consultant": "Propeller Health",
  "walgreens-fhir-integration": "Propeller Health",
  "express-scripts-mail-enrollment": "Propeller Health",
};

/** Employer stories about one org, in the order above. */
export const storiesFor = (org: string) => Object.keys(STORY_ORG).filter((s) => STORY_ORG[s] === org);

// --- Lineup (no record fields: derived from backs and resume_entries) ---

/** Projects named by a grouped résumé entry (the Holdfast family). */
const familyNames = new Set(record.resume_entries.flatMap((e) => e.members.map((m) => m.project)));
/** The name of that entry, for the group's label on the pages. */
export const familyLabel = record.resume_entries[0]?.name ?? "";

const rank = (order: string[]) => (p: Project) => {
  const i = order.indexOf(p.name);
  return i === -1 ? order.length : i;
};
const inOrder = (list: Project[], order: string[]) => {
  const r = rank(order);
  return list.map((p, i) => ({ p, i })).sort((a, b) => r(a.p) - r(b.p) || a.i - b.i).map(({ p }) => p);
};

const isNextStatus = (p: Project) => ["planned", "next"].includes(statusOf(p));
/** Lineup order for the top group; a project not named here goes after these, in status order. */
const FEATURED_ORDER = ["Holdfast", "holdfast-ex", "bid-storm", "FHIR over MCP", "Respiratory view", "Coverage Check", "Token Keeper"];
const SHARED_ORDER = ["late-sync", "synthetic-cohort", "parts-bin"];

/** Home and /work/ lead with these: projects that back an employer story or belong to a résumé family. */
export const featured = inOrder(
  projects.filter((p) => !isNextStatus(p) && (p.backs.length > 0 || familyNames.has(p.name))),
  FEATURED_ORDER,
);
/** The résumé family's members, in lineup order, and everything else in the top group. */
export const featuredFamily = featured.filter((p) => familyNames.has(p.name));
export const featuredRest = featured.filter((p) => !familyNames.has(p.name));
/** Work that backs no story itself: shared by the projects above (shown on /work/ only). */
export const sharedWork = inOrder(
  projects.filter((p) => !isNextStatus(p) && !featured.includes(p)),
  SHARED_ORDER,
);

/** /workbench/ order: Crapless, moonclock, cartkit, then the pool group, then chicago-euchre; the rest keep status order after. */
const WORKBENCH_ORDER = ["Crapless", "moonclock", "cartkit", "rack-clock", "pool-match", "bracket-engine", "rack-tournaments", "chicago-euchre"];
const POOL = ["rack-clock", "pool-match", "bracket-engine", "rack-tournaments"];
const orderedSide = inOrder(sideProjects, WORKBENCH_ORDER);
export const workbenchBefore = orderedSide.filter((p) => WORKBENCH_ORDER.includes(p.name) && WORKBENCH_ORDER.indexOf(p.name) < WORKBENCH_ORDER.indexOf(POOL[0]));
export const workbenchPool = orderedSide.filter((p) => POOL.includes(p.name));
export const workbenchAfter = orderedSide.filter((p) => !workbenchBefore.includes(p) && !workbenchPool.includes(p));

/** A short tagline for a <title>: the one-liner up to its first colon, semicolon or full stop, at most 60 characters (cut at a comma if there is one past 25, else a word), no dangling article. */
export function tagline(oneLiner: string): string {
  let t = oneLiner.split(/[:;.]/)[0].trim();
  if (t.length > 60) {
    const head = t.slice(0, 60);
    const comma = head.lastIndexOf(",");
    t = comma >= 25 ? head.slice(0, comma) : head.replace(/\s+\S*$/, "");
  }
  return t.replace(/,$/, "").replace(/\s+(a|an|the|of|to|with|against|that|where|for|and|in|on|by|from|into)$/i, "");
}
