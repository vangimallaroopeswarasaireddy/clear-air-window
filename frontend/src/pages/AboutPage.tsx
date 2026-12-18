import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Cloud,
  Compass,
  Cpu,
  Database,
  GraduationCap,
  Layers,
  ShieldCheck,
  Target,
  Users,
} from "lucide-react";
import { PageHeader } from "../components/common/PageHeader";
import { ButtonLink } from "../components/common/Button";
import { SITE_LINKS } from "../lib/siteLinks";

const OBJECTIVES = [
  "Separate air-quality concentration estimates (µg/m³) from data confidence (0–100) so monitoring reliability is never hidden.",
  "Preserve source observation timestamps (observedAtUtc) separately from platform retrieval timestamps (ingestedAtUtc).",
  "Present raw concentrations alongside indicative India CPCB bands without mixing incompatible regulatory scales.",
  "Distinguish physical ground-station observations (OpenAQ v3) clearly from coarse ~45 km CAMS Global model forecasts (Open-Meteo).",
  "Frame every verdict in transparent, evidence-based language rather than making medical safety guarantees.",
] as const;

const TECH_STACK = [
  {
    icon: Layers,
    layer: "Frontend Application",
    details:
      "React, TypeScript (strict mode), Vite, Tailwind CSS, Recharts, and Leaflet / React-Leaflet, hosted on AWS Amplify Hosting.",
  },
  {
    icon: Cpu,
    layer: "API & Pure-Python Scoring Core",
    details:
      "FastAPI + Mangum on AWS Lambda (Python 3.12) behind Amazon API Gateway (HTTP API) with an offline-tested pure-Python scoring engine.",
  },
  {
    icon: Database,
    layer: "Scheduled Ingestion & Storage",
    details:
      "Amazon EventBridge Scheduler triggering a scheduled Lambda ingestor writing normalized OpenAQ v3 observations and Open-Meteo CAMS forecasts into Amazon DynamoDB.",
  },
  {
    icon: Cloud,
    layer: "Cloud Infrastructure & Security",
    details:
      "Infrastructure as Code via AWS SAM deployed in ap-southeast-2 (Sydney), SSM Parameter Store SecureString secrets, least-privilege IAM, and CloudWatch Logs.",
  },
] as const;

const TEAM_MEMBERS = [
  {
    initials: "VR",
    name: "Vangimalla Roopeswara Sai Reddy",
    program: "B.Tech Computer Science and Engineering Student",
    role: "AWS Cloud, Backend API & Release Lead",
    bio: "Interested in Software Development, Artificial Intelligence, Machine Learning, Full-Stack Development, and Cloud Technologies.",
    scope:
      "FastAPI /v1 API, AWS SAM infrastructure (ap-southeast-2), CI/CD workflows, OpenAPI contract, and releases.",
    githubHandle: "@vangimallaroopeswarasaireddy",
    githubUrl: "https://github.com/vangimallaroopeswarasaireddy",
  },
  {
    initials: "CP",
    name: "Chukka Phaneendra Kumar",
    program: "B.Tech Computer Science and Engineering Student",
    role: "Frontend Engineering & UI/UX",
    bio: "Interested in technology, software development, and exploring new opportunities.",
    scope:
      "React, TypeScript, Vite, Tailwind CSS, Recharts, Leaflet, and AWS Amplify Hosting (frontend/).",
    githubHandle: "@chukkaphaneendra",
    githubUrl: "https://github.com/chukkaphaneendra",
  },
  {
    initials: "DH",
    name: "Dimple Hasini Palla",
    program: "B.Tech Computer Science and Engineering Student",
    role: "Data Engineering & External Adapters",
    bio: "Passionate about learning, collaboration, and developing technical skills.",
    scope:
      "OpenAQ v3 and Open-Meteo CAMS adapters, scheduled ingestion pipeline, ground seeding, and data-source documentation.",
    githubHandle: "@dimplehasinipalla",
    githubUrl: "https://github.com/dimplehasinipalla",
  },
  {
    initials: "LS",
    name: "Lomada Sahithi",
    program: "B.Tech Computer Science and Engineering Student",
    role: "Algorithms, QA & Demo Production",
    bio: "Interested in technology, professional growth, and contributing to innovative initiatives.",
    scope:
      "Pure-Python confidence scoring & recommendation engine, 12-case test matrix, testing report, and demo documentation.",
    githubHandle: "@Lomada-Sahithi",
    githubUrl: "https://github.com/Lomada-Sahithi",
  },
] as const;

export function AboutPage() {
  return (
    <div className="space-y-12">
      <PageHeader
        eyebrow="About Us · Amrita Vishwa Vidyapeetham"
        title="Four CSE Students Building Transparent Environmental Intelligence"
        description="We are a team of four passionate Computer Science and Engineering students from Amrita Vishwa Vidyapeetham, pursuing our B.Tech degrees (2024–2028). We bring together creativity, technical knowledge, teamwork, and a shared passion for technology to transform innovative ideas into meaningful digital solutions through collaboration, continuous learning, and practical experience."
        actions={
          <ButtonLink to="/dashboard" variant="primary" size="md">
            <span>Explore Dashboard</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
        }
      />

      {/* Our Mission & Our Vision */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <article className="space-y-3 rounded-xl border border-stone-border bg-surface p-6 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-sage-200 bg-sage-50 text-forest-800">
              <Target className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-bold text-ink-900">
              Our Mission
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-ink-600">
            To collaborate, innovate, and develop practical technology solutions
            while continuously improving our knowledge and technical abilities.
          </p>
        </article>

        <article className="space-y-3 rounded-xl border border-stone-border bg-surface p-6 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-border bg-sky-tint text-sky-accent">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-bold text-ink-900">
              Our Vision
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-ink-600">
            To grow as skilled technology professionals, contribute to the
            digital world, and create meaningful impact through innovation and
            teamwork.
          </p>
        </article>
      </section>

      {/* Our Team */}
      <section className="space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-forest-700">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Our Team · Team RUDRA-HV5CR8
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900">
              Meet the Builders Behind Clear Air Window
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-sage-50 px-3 py-1 text-xs font-semibold text-forest-900 self-start sm:self-auto">
            <GraduationCap className="h-3.5 w-3.5 text-forest-700" aria-hidden="true" />
            B.Tech CSE (2024–2028)
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {TEAM_MEMBERS.map((member) => (
            <article
              key={member.name}
              className="flex flex-col justify-between space-y-4 rounded-xl border border-stone-border bg-surface p-6 shadow-[0_1px_2px_rgba(20,58,47,0.04)]"
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-forest-900 font-display text-sm font-bold tracking-wide text-white">
                    {member.initials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold text-ink-900">
                      {member.name}
                    </h3>
                    <p className="text-xs font-medium text-ink-500">
                      {member.program}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-forest-700">
                      {member.role}
                    </p>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-ink-700">
                  {member.bio}
                </p>
              </div>

              <div className="space-y-3 border-t border-stone-border pt-3 text-xs leading-relaxed text-ink-600">
                <p>
                  <span className="font-semibold text-ink-900">
                    Project Focus:{" "}
                  </span>
                  {member.scope}
                </p>
                <a
                  href={member.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${member.name} on GitHub (${member.githubHandle})`}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-stone-border bg-canvas/80 px-3 py-1.5 font-mono text-[11px] font-medium text-forest-800 transition-colors hover:border-forest-700 hover:bg-sage-50 hover:text-forest-950"
                >
                  <span className="truncate">GitHub · {member.githubHandle}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Problem & Approach */}
      <section className="grid grid-cols-1 gap-6 border-t border-stone-border pt-10 lg:grid-cols-2">
        <article className="space-y-3 rounded-xl border border-stone-border bg-surface p-6 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-forest-700">
            The Problem We Address
          </p>
          <h2 className="font-display text-xl font-bold text-ink-900">
            Why a Single AQI Number Can Mislead Outdoor Planners
          </h2>
          <p className="text-sm leading-relaxed text-ink-600">
            During winter smog, a campus cricket captain choosing between
            practice grounds often sees drastically unequal monitoring coverage:
            one ground sits close to a fresh reference monitor, while another
            depends on a distant station that last reported hours earlier.
          </p>
          <p className="text-sm leading-relaxed text-ink-600">
            Consumer air-quality apps commonly collapse heterogeneous station
            networks into a single badge without highlighting spatial distance,
            observation age, or missing pollutants. Naive “lowest number wins”
            comparisons reward stale or distant sensors.
          </p>
        </article>

        <article className="space-y-3 rounded-xl border border-stone-border bg-surface p-6 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-sky-accent">
            Our Approach
          </p>
          <h2 className="font-display text-xl font-bold text-ink-900">
            Decoupling Air Quality From Evidence Confidence
          </h2>
          <p className="text-sm leading-relaxed text-ink-600">
            Clear Air Window evaluates every campus ground on two independent
            axes: distance- and recency-weighted particulate concentration
            (µg/m³) and an interpretable heuristic Data Confidence Score
            (0–100).
          </p>
          <p className="text-sm leading-relaxed text-ink-600">
            A nearby, fresh station reporting elevated PM2.5 receives High
            confidence because the measurement is trustworthy; a distant,
            hours-old station reporting lower PM2.5 receives Low confidence and
            hard-cap guardrails so uncertainty stays visible.
          </p>
        </article>
      </section>

      {/* Platform Objectives */}
      <section className="space-y-4 rounded-xl border border-stone-border bg-surface p-6 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-forest-800" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-ink-900">
            Platform Objectives &amp; Integrity Principles
          </h2>
        </div>
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {OBJECTIVES.map((obj) => (
            <li
              key={obj}
              className="rounded-lg border border-stone-border bg-canvas/70 px-4 py-3 text-sm leading-relaxed text-ink-700"
            >
              {obj}
            </li>
          ))}
        </ul>
        <div className="pt-1">
          <Link
            to="/methodology"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800 hover:underline"
          >
            Inspect exact formulas and hard-cap guardrails
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Technology Overview */}
      <section className="space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-forest-700">
            Architecture
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900">
            Technology Overview
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {TECH_STACK.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.layer}
                className="space-y-2 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-sage-200 bg-sage-50 text-forest-800">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-base font-bold text-ink-900">
                    {item.layer}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-ink-600">
                  {item.details}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Team Motto & Repository Closing Banner */}
      <section className="rounded-2xl border border-forest-800 bg-forest-900 px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-sage-200">
              Team RUDRA-HV5CR8 · Amrita Vishwa Vidyapeetham · B.Tech CSE (2024–2028)
            </p>
            <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
              Together, We Learn. Together, We Innovate. Together, We Grow.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-forest-950 transition hover:bg-sage-100"
            >
              <span>Explore Dashboard</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href={SITE_LINKS.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-sage-200/40 bg-forest-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-700"
            >
              <span>GitHub Repository</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
