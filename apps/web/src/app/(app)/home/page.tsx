import { PointerArea } from "@/components/motion/pointer-area";
import { FileText, PlayCircle, Sigma } from "lucide-react";
import type { Metadata } from "next";
import { IntentLink as Link } from "@/components/intent-link";
import { SubjectCard } from "@/components/catalog/subject-card";
import {
  BannerOrnaments,
  BannerSnow,
  CANDY_CANE,
  ChristmasCountdown,
  FESTIVE_RED,
  SnowDrift,
} from "@/components/festive/christmas";
import { PricingWelcome } from "@/components/billing/pricing-welcome";
import { GiveawayGift } from "@/components/festive/giveaway-gift";
import { GiveawayWinner } from "@/components/festive/giveaway-winner";
import { Planner, PlannerLocked, PlannerUnavailable } from "@/components/planner/planner";
import { requireOnboardedViewer } from "@/lib/auth";
import { getBilling } from "@/lib/billing/queries";
import {
  getContinueWatching,
  getCurrentSyllabusVersion,
  getFreeModules,
  getSubjectsForSemester,
} from "@/lib/catalog";
import { formatTimestamp } from "@modulr/shared";
import { pluralize } from "@/lib/format";
import { canUsePlanner } from "@/lib/planner/access";
import { getPlannerData } from "@/lib/planner/queries";
import { branchHasPyqs } from "@/lib/pyqs";
import { subjectStyles } from "@/lib/subject-style";
import { isChristmasTheme } from "@/lib/theme";
import { GIVEAWAY, GIVEAWAY_WINNER, giveawayOpen, showGiveawayWinner } from "@/lib/giveaway";
import { hasGiveawayEntry } from "@/lib/giveaway-queries";

/** Stickers floating on the right of the welcome banner. */
const BANNER_STICKERS = [
  {
    icon: PlayCircle,
    at: "top-8 right-28 -rotate-6 bg-sunflower text-ink",
    depth: 18,
    delay: "0s",
  },
  {
    icon: FileText,
    at: "top-28 right-4 rotate-6 bg-white text-cobalt",
    depth: -28,
    delay: "-1.3s",
  },
  { icon: Sigma, at: "bottom-8 right-36 rotate-3 bg-pink text-ink", depth: 36, delay: "-2.6s" },
] as const;

export const metadata: Metadata = { title: "My subjects", robots: { index: false } };

export default async function HomePage() {
  const { profile, userId, email } = await requireOnboardedViewer("/home");
  // Students only see the semester they chose; they can change it from their account.
  const semester = profile.semester;

  // Everything that doesn't depend on the syllabus starts at once instead of one after another.
  const [
    { syllabus, subjects },
    continueWatching,
    freeModules,
    { hasSubscriptionAccess },
    festive,
    giveawayEntered,
  ] = await Promise.all([
    getCurrentSyllabusVersion(profile.branch_id).then(async (syllabus) => ({
      syllabus,
      subjects: syllabus ? await getSubjectsForSemester(syllabus.id, semester) : [],
    })),
    getContinueWatching(userId),
    getFreeModules(),
    getBilling(userId),
    isChristmasTheme(),
    // The giveaway is an extra: if it can't load, the dashboard still shows.
    giveawayOpen() ? hasGiveawayEntry(userId).catch(() => false) : false,
  ]);
  // Only paying students see the giveaway (and only they can enter it).
  const showGiveaway = giveawayOpen() && hasSubscriptionAccess;
  // The planner is part of the plan: subscribers, admins and students with free access.
  // It is an extra, so if it can't load the subjects still show.
  const plannerAllowed = canUsePlanner({
    role: profile.role,
    compAccessUntil: profile.comp_access_until,
    hasSubscriptionAccess,
  });
  let plannerData = null;
  let plannerFailed = false;
  if (plannerAllowed) {
    try {
      plannerData = await getPlannerData(
        userId,
        { college_id: profile.college_id, branch_id: profile.branch_id, semester },
        subjects.map((s) => ({ id: s.id, name: s.name })),
      );
    } catch (error) {
      console.error(error);
      plannerFailed = true;
    }
  }
  const firstName = profile.full_name?.split(" ")[0];
  // Past papers are only uploaded for some branches (see lib/pyqs).
  const showPyqs = branchHasPyqs(syllabus?.branches?.code);
  const styles = subjectStyles(subjects);
  const moduleTotal = subjects.reduce((sum, s) => sum + (s.modules[0]?.count ?? 0), 0);

  return (
    <>
      {plannerAllowed ? null : <PricingWelcome userId={userId} />}
      <main className="flex flex-1 flex-col lg:h-[calc(100vh-5rem)] lg:min-h-0 lg:flex-none lg:flex-row lg:items-stretch">
        <aside
          aria-label="Dashboard"
          className="order-2 px-4 pb-8 lg:order-1 lg:w-[372px] lg:shrink-0 lg:overflow-y-auto lg:pt-8 lg:pb-4"
        >
          {festive ? <ChristmasCountdown /> : null}
          {plannerData ? (
            <Planner data={plannerData} />
          ) : plannerFailed ? (
            <PlannerUnavailable />
          ) : (
            <PlannerLocked />
          )}
        </aside>

        <div className="order-1 mx-auto w-full max-w-5xl min-w-0 flex-1 space-y-10 px-4 py-8 sm:py-12 lg:order-2 lg:overflow-y-auto">
          <PointerArea
            as="header"
            className="group/banner relative isolate overflow-hidden rounded-[1.75rem] border-[3px] border-line bg-cobalt p-6 text-white shadow-[0_8px_0_0_var(--line)] sm:p-10"
            style={festive ? { background: FESTIVE_RED } : undefined}
          >
            {/* Light that follows the pointer across the banner. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 -z-10 size-[760px] rounded-full bg-radial from-white/20 to-transparent to-70% opacity-0 transition-opacity duration-300 will-change-transform group-hover/banner:opacity-100"
              style={{ translate: "calc(var(--x, 50%) - 380px) calc(var(--y, 50%) - 380px)" }}
            />
            {festive ? (
              <>
                <BannerSnow />
                <BannerOrnaments />
                <SnowDrift />
              </>
            ) : (
              <>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
                  <div className="absolute -top-20 -right-16 size-72 rounded-full bg-radial from-periwinkle/60 to-transparent to-70% motion-safe:animate-drift" />
                  <div className="absolute -bottom-24 left-1/3 size-64 rounded-full bg-radial from-sunflower/25 to-transparent to-70% motion-safe:animate-drift motion-safe:[animation-delay:-9s]" />
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-72 md:block lg:hidden xl:block"
                >
                  {BANNER_STICKERS.map(({ icon: Icon, at, depth, delay }) => (
                    <span
                      key={at}
                      className={`absolute transition-[translate] duration-500 ease-out ${at.split(" ").slice(0, 2).join(" ")}`}
                      style={{
                        translate: `calc(var(--mx, 0) * ${depth}px) calc(var(--my, 0) * ${depth / 2}px)`,
                      }}
                    >
                      <span
                        className={`flex size-16 items-center justify-center rounded-2xl border-[3px] border-line shadow-[0_5px_0_0_var(--line)] motion-safe:animate-bob ${at.split(" ").slice(2).join(" ")}`}
                        style={{ animationDelay: delay }}
                      >
                        <Icon className="size-8" />
                      </span>
                    </span>
                  ))}
                </div>
              </>
            )}
            <p className="inline-flex -rotate-2 rounded-full border-[3px] border-line bg-sunflower px-3 py-1 text-sm font-extrabold text-ink motion-safe:animate-rise">
              Semester {semester}
              {festive ? " · Christmas edition" : null}
            </p>
            <h1 className="mt-4 text-4xl font-black sm:text-6xl motion-safe:animate-rise motion-safe:[animation-delay:80ms]">
              {festive
                ? firstName
                  ? `Ho ho ho, ${firstName}`
                  : "Ho ho ho"
                : firstName
                  ? `Hi, ${firstName}`
                  : "My subjects"}
            </h1>
            {syllabus ? (
              <p className="mt-3 text-white/85 motion-safe:animate-rise motion-safe:[animation-delay:160ms]">
                {syllabus.branches?.name} · {syllabus.label}
              </p>
            ) : null}
            {subjects.length > 0 ? (
              <dl className="mt-6 flex flex-wrap gap-3 motion-safe:animate-rise motion-safe:[animation-delay:240ms]">
                <div className="rounded-2xl bg-white/15 px-4 py-2">
                  <dt className="sr-only">Subjects</dt>
                  <dd className="font-bold">{pluralize(subjects.length, "subject")}</dd>
                </div>
                <div className="rounded-2xl bg-white/15 px-4 py-2">
                  <dt className="sr-only">Modules</dt>
                  <dd className="font-bold">
                    {festive
                      ? `${pluralize(moduleTotal, "gift")} to unwrap`
                      : `${pluralize(moduleTotal, "module")} ready`}
                  </dd>
                </div>
              </dl>
            ) : null}
          </PointerArea>
          {/* Everyone sees who won, subscribed or not. */}
          {showGiveawayWinner() ? (
            <GiveawayWinner
              giveawayId={GIVEAWAY.id}
              name={GIVEAWAY_WINNER.name}
              prizeRupees={GIVEAWAY.prizeRupees}
            />
          ) : null}

          {showGiveaway ? (
            <GiveawayGift
              registered={giveawayEntered}
              email={email}
              prizeRupees={GIVEAWAY.prizeRupees}
              closesLabel={GIVEAWAY.closesLabel}
            />
          ) : null}
          {continueWatching.length > 0 ? (
            <section aria-labelledby="continue-heading">
              <h2 id="continue-heading" className="text-xl">
                Continue watching
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {continueWatching.map((item) => {
                  const percent = item.duration
                    ? Math.min(100, Math.round((item.position / item.duration) * 100))
                    : 0;
                  return (
                    <li key={item.videoId}>
                      <Link
                        href={`/subjects/${item.subjectId}/modules/${item.moduleNumber}?tab=videos&v=${item.videoId}`}
                        className="group flex h-full flex-col gap-3 rounded-2xl border-[3px] border-line bg-card p-4 shadow-[0_4px_0_0_var(--line)] transition-[translate,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_8px_0_0_var(--color-primary)] active:translate-y-1 active:shadow-none motion-safe:animate-rise"
                      >
                        <span className="flex items-start gap-3">
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary transition-[scale,rotate,background-color,color] duration-300 group-hover:scale-110 group-hover:-rotate-6 group-hover:bg-primary group-hover:text-white">
                            <PlayCircle className="size-6" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block font-bold leading-snug">{item.title}</span>
                            <span className="mt-1 block text-sm text-muted-foreground">
                              {item.subjectName} · Module {item.moduleNumber}
                            </span>
                          </span>
                        </span>
                        <span className="mt-auto flex items-center gap-3 text-xs text-muted-foreground">
                          <span
                            className={`${festive ? "h-2.5" : "h-1.5"} flex-1 overflow-hidden rounded-full bg-muted`}
                            role="progressbar"
                            aria-label={`${percent}% watched`}
                            aria-valuenow={percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <span
                              className="block h-full origin-left rounded-full bg-primary motion-safe:animate-draw"
                              style={{
                                width: `${percent}%`,
                                ...(festive ? { backgroundImage: CANDY_CANE } : {}),
                              }}
                            />
                          </span>
                          <span className="font-mono">{formatTimestamp(item.position)}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="subjects-heading">
            <h2 id="subjects-heading" className="text-2xl sm:text-3xl">
              Your subjects
            </h2>

            {subjects.length === 0 ? (
              <div className="mt-4 rounded-2xl bg-muted p-6">
                <p className="font-bold">No subjects here yet</p>
                <p className="mt-1 text-muted-foreground">
                  We&apos;re still adding Semester {semester} for your branch. Check back soon.
                </p>
              </div>
            ) : (
              <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {subjects.map((subject, i) => {
                  const style = styles.get(subject.id);
                  return (
                    <li key={subject.id}>
                      <SubjectCard
                        href={`/subjects/${subject.id}`}
                        name={subject.name}
                        description={subject.description}
                        moduleCount={subject.modules[0]?.count ?? 0}
                        freeModules={freeModules
                          .filter((m) => m.subject_id === subject.id)
                          .map((m) => m.number)}
                        icon={style?.icon ?? "atom"}
                        tone={style?.tone ?? "cobalt"}
                        index={i}
                        festive={festive}
                      />
                    </li>
                  );
                })}
                {showPyqs ? (
                  <li>
                    <SubjectCard
                      href="/pyqs"
                      name="PYQs"
                      description={null}
                      moduleCount={0}
                      icon="pyq"
                      tone="periwinkle"
                      index={subjects.length}
                      meta={`Past papers · ${pluralize(subjects.length, "subject")}`}
                      festive={festive}
                    />
                  </li>
                ) : null}
              </ul>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
