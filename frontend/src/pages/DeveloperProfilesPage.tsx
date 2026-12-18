import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Code2,
  GitBranch,
  GraduationCap,
  Users,
} from "lucide-react";
import { PageHeader } from "../components/common/PageHeader";
import { ButtonLink } from "../components/common/Button";
import { SITE_LINKS } from "../lib/siteLinks";

const DEVELOPERS = [
  {
    number: "01",
    initials: "VR",
    name: "Vangimalla Roopeswara Sai Reddy",
    role: "AWS Cloud, Backend API & Release Lead",
    focus:
      "Software Development, Artificial Intelligence, Machine Learning, Full-Stack Development, and Cloud Technologies.",
    handle: "@vangimallaroopeswarasaireddy",
    githubUrl: "https://github.com/vangimallaroopeswarasaireddy",
  },
  {
    number: "02",
    initials: "CP",
    name: "Chukka Phaneendra Kumar",
    role: "Frontend Engineering & UI/UX",
    focus:
      "Technology, software development, modern web interfaces, and exploring new opportunities.",
    handle: "@chukkaphaneendra",
    githubUrl: "https://github.com/chukkaphaneendra",
  },
  {
    number: "03",
    initials: "DH",
    name: "Dimple Hasini Palla",
    role: "Data Engineering & External Adapters",
    focus:
      "Data pipelines, environmental API adapters, continuous learning, collaboration, and technical skill growth.",
    handle: "@dimplehasinipalla",
    githubUrl: "https://github.com/dimplehasinipalla",
  },
  {
    number: "04",
    initials: "LS",
    name: "Lomada Sahithi",
    role: "Algorithms, QA & Demo Production",
    focus:
      "Scoring algorithms, quality assurance, technology, professional growth, and innovative initiatives.",
    handle: "@Lomada-Sahithi",
    githubUrl: "https://github.com/Lomada-Sahithi",
  },
] as const;

export function DeveloperProfilesPage() {
  return (
    <div className="space-y-12">
      <PageHeader
        eyebrow="Connect With Our Team"
        title="Developer Profiles"
        description="Meet the developers behind our platform. Connect with our team and explore our open-source projects and contributions on GitHub."
        actions={
          <a
            href={SITE_LINKS.githubRepo}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-forest-800 bg-forest-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-forest-900"
          >
            <GitBranch className="h-4 w-4" aria-hidden="true" />
            <span>Project Repository</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        }
      />

      {/* Team Context Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-border bg-surface px-5 py-4 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
        <div className="flex items-center gap-2.5 text-sm font-medium text-ink-700">
          <GraduationCap
            className="h-4 w-4 shrink-0 text-forest-800"
            aria-hidden="true"
          />
          <span>
            Amrita Vishwa Vidyapeetham · B.Tech Computer Science and Engineering
            (2024–2028)
          </span>
        </div>
        <Link
          to="/about"
          className="inline-flex items-center gap-1 text-xs font-semibold text-forest-800 hover:underline"
        >
          <span>Read our full story on About Us</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* 4 Developer Profile Cards */}
      <section aria-label="Developer GitHub Profiles" className="space-y-5">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-forest-800" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-ink-900">
            Core Contributors ({DEVELOPERS.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {DEVELOPERS.map((dev) => (
            <article
              key={dev.githubUrl}
              className="flex flex-col justify-between space-y-5 rounded-xl border border-stone-border bg-surface p-6 shadow-[0_1px_2px_rgba(20,58,47,0.04)] transition-colors hover:border-sage-600/60"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-forest-900 font-display text-sm font-bold tracking-wide text-white">
                      {dev.initials}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-ink-900">
                        {dev.name}
                      </h3>
                      <p className="mt-0.5 text-xs font-semibold text-forest-700">
                        {dev.role}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-ink-500">
                    {dev.number}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-ink-600">
                  {dev.focus}
                </p>
              </div>

              <div className="space-y-2.5 border-t border-stone-border pt-4">
                <p className="truncate font-mono text-[11px] text-ink-500">
                  {dev.githubUrl}
                </p>
                <a
                  href={dev.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${dev.name}'s GitHub profile (${dev.handle})`}
                  className="inline-flex min-h-[40px] max-w-full items-center gap-2 rounded-lg border border-stone-strong bg-canvas/80 px-3.5 py-2 text-xs font-semibold text-forest-900 transition-colors hover:border-forest-800 hover:bg-sage-50"
                >
                  <Code2 className="h-3.5 w-3.5 shrink-0 text-forest-700" aria-hidden="true" />
                  <span className="truncate">View GitHub · {dev.handle}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Closing Banner */}
      <section className="rounded-2xl border border-forest-800 bg-forest-900 px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-sage-200">
              Clear Air Window · Team RUDRA-HV5CR8
            </p>
            <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
              Built with collaboration, creativity, and innovation.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ButtonLink to="/dashboard" variant="secondary" size="md">
              <span>Explore Dashboard</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </ButtonLink>
            <a
              href={SITE_LINKS.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-sage-200/40 bg-forest-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-forest-700"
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
