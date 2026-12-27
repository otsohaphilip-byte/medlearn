import React, { useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Baby,
  Bone,
  Brain,
  ClipboardList,
  ExternalLink,
  FileText,
  FolderOpen,
  GraduationCap,
  HeartPulse,
  Pill,
  Scissors,
  Search,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import {
  ALL_SUBJECTS,
  CLINICAL_DRIVE_URL,
  CLINICAL_SUBJECTS,
  COURSE_META,
  NURSING_DRIVE_URL,
  NURSING_SUBJECTS,
  type CourseId,
  type StudySubject,
  type SubjectIconKey,
} from "../data/subjects";
import { PWAInstallButton } from "./PWAInstallButton";

interface HomePageProps {
  activeCourse: CourseId;
  onCourseChange: (course: CourseId) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectSubject: (subject: StudySubject) => void;
  onOpenTutor: (courseLabel?: string, subjectName?: string, starterQuestion?: string) => void;
  remainingQuestions: number;
  dailyLimit: number;
}

const HERO_IMAGE = "/src/assets/images/hero_nursing_study_1798353914528.jpg";
const ARCHIVE_IMAGE = "/src/assets/images/notes_library_shelf_1798353915347.jpg";

function SubjectIcon({ icon }: { icon: SubjectIconKey }) {
  const cls = "w-5 h-5 text-[#0e7a53]";
  switch (icon) {
    case "bone":
      return <Bone className={cls} aria-hidden="true" />;
    case "activity":
      return <Activity className={cls} aria-hidden="true" />;
    case "pill":
      return <Pill className={cls} aria-hidden="true" />;
    case "stethoscope":
      return <Stethoscope className={cls} aria-hidden="true" />;
    case "baby":
      return <Baby className={cls} aria-hidden="true" />;
    case "users":
      return <Users className={cls} aria-hidden="true" />;
    case "brain":
      return <Brain className={cls} aria-hidden="true" />;
    case "scissors":
      return <Scissors className={cls} aria-hidden="true" />;
    case "clipboard":
      return <ClipboardList className={cls} aria-hidden="true" />;
    case "heart":
      return <HeartPulse className={cls} aria-hidden="true" />;
    case "file":
      return <FileText className={cls} aria-hidden="true" />;
  }
}

export const HomePage: React.FC<HomePageProps> = ({
  activeCourse,
  onCourseChange,
  searchQuery,
  onSearchChange,
  onSelectSubject,
  onOpenTutor,
  remainingQuestions,
  dailyLimit,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);
  const [archiveImgError, setArchiveImgError] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const courseSubjects =
    activeCourse === "clinical" ? CLINICAL_SUBJECTS : NURSING_SUBJECTS;
  const activeMeta = COURSE_META[activeCourse];

  const filteredSubjects = useMemo(() => {
    if (!normalizedQuery) return courseSubjects;
    // Search across both courses when typing so students always find relevant notes
    return ALL_SUBJECTS.filter((subject) => {
      const haystack = [
        subject.name,
        subject.shortName,
        subject.summary,
        subject.course === "clinical" ? "clinical medicine" : "nursing",
        ...subject.systems,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [normalizedQuery, courseSubjects]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (filteredSubjects.length === 0) {
      onOpenTutor(activeMeta.label, "All Subjects", searchQuery.trim());
      return;
    }
    const section = document.getElementById("subjects");
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6">
      {/* Hero Split */}
      <section className="pt-8 pb-12 md:pt-12 md:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#0e7a53] mb-3">
              KMTC Nursing &amp; Clinical Medicine Hub
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-[#10251c] leading-[1.08] text-balance">
              MediStudy KE
            </h1>
            <p className="mt-3 text-lg sm:text-xl font-medium text-[#2f5243] leading-snug max-w-xl text-balance">
              Organized Notes &amp; AI Tutor for KMTC Students
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-[#4b675b] max-w-xl">
              Tap any Nursing or Clinical Medicine subject to browse notes sorted
              automatically by body system—no bulk dumps—or ask the AI Tutor for
              simple explanations with labelled diagrams.
            </p>

            {/* Search bar */}
            <form onSubmit={handleSearchSubmit} className="mt-6 max-w-xl">
              <label htmlFor="subject-search" className="sr-only">
                Search Nursing or Clinical Medicine subjects and topics
              </label>
              <div className="flex items-center bg-white border border-[#b9d4c6] rounded-xl focus-within:border-[#0e7a53] focus-within:ring-2 focus-within:ring-[#0e7a53]/15 transition-all">
                <Search
                  className="w-5 h-5 text-[#5c786c] ml-4 shrink-0"
                  aria-hidden="true"
                />
                <input
                  id="subject-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search Anatomy, Surgery, Paediatrics, Cardiovascular..."
                  className="w-full h-12 px-3 bg-transparent text-[15px] text-[#152a21] placeholder:text-[#6e877c] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange("")}
                    aria-label="Clear search"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#5c786c] hover:text-[#152a21] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              {searchQuery.trim() && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4b675b]">
                  <span>
                    Found{" "}
                    <span className="font-mono-nums font-medium text-[#152a21]">
                      {filteredSubjects.length}
                    </span>{" "}
                    matching {filteredSubjects.length === 1 ? "subject" : "subjects"} across Nursing &amp; Clinical Medicine
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenTutor(activeMeta.label, "All Subjects", searchQuery.trim())
                    }
                    className="inline-flex items-center gap-1 font-medium text-[#0e7a53] hover:text-[#0a5f41] underline underline-offset-2 cursor-pointer"
                  >
                    <span>Ask AI Tutor about &ldquo;{searchQuery.trim().slice(0, 26)}&rdquo;</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </form>

            {/* Primary Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={activeMeta.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-xl bg-[#0e7a53] hover:bg-[#0a5f41] active:scale-[0.98] text-white text-[15px] font-semibold transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0e7a53]"
              >
                <span>Open {activeMeta.shortLabel} Notes</span>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={() => onOpenTutor(activeMeta.label)}
                className="inline-flex items-center justify-center gap-2 h-12 px-5 rounded-xl bg-white border border-[#b9d4c6] hover:border-[#0e7a53] hover:bg-[#edf8f2] text-[#0a5f41] text-[15px] font-semibold transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0e7a53]"
              >
                <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Ask AI Tutor</span>
              </button>

              <PWAInstallButton variant="hero" />
            </div>

            <p className="mt-5 text-[13px] text-[#587266] flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>Free for all students</span>
              <span aria-hidden="true">·</span>
              <span>2 courses</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-nums">
                {remainingQuestions} / {dailyLimit} AI questions left today
              </span>
            </p>
          </div>

          <div className="lg:col-span-5 flex">
            <div className="w-full min-h-[260px] sm:min-h-[340px] lg:h-full rounded-2xl overflow-hidden border border-[#d8e7df] bg-[#edf8f2] relative">
              {!heroImgError ? (
                <img
                  src={HERO_IMAGE}
                  alt="KMTC students studying medical textbooks together in a bright college library"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#edf8f2] via-white to-[#d5efe1]">
                  <GraduationCap
                    className="w-12 h-12 text-[#0e7a53] mb-3"
                    aria-hidden="true"
                  />
                  <p className="font-display text-lg font-semibold text-[#0a5f41]">
                    MediStudy KE
                  </p>
                  <p className="text-sm text-[#4b675b] mt-1">
                    Nursing &amp; Clinical Medicine learning hub
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Course Selector + Structured Subjects */}
      <section
        id="subjects"
        className="py-10 md:py-14 border-t border-[#d8e7df] scroll-mt-16"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-7">
          <div>
            <p className="text-sm font-medium text-[#0e7a53] mb-1">
              Structured Library
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#10251c] tracking-tight">
              {searchQuery.trim()
                ? "Search Results"
                : `${activeMeta.label} Subjects`}
            </h2>
            <p className="mt-1.5 text-[15px] text-[#4b675b]">
              {searchQuery.trim()
                ? "Tap any subject to open notes sorted automatically by system."
                : "Tap a subject card to view only its topics organized by body system."}
            </p>
          </div>

          {/* Course segmented switcher */}
          <div
            role="tablist"
            aria-label="Choose course"
            className="inline-flex items-center p-1 bg-[#e8f2ec] rounded-xl self-start md:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCourse === "nursing"}
              onClick={() => onCourseChange("nursing")}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap cursor-pointer min-h-[40px] ${
                activeCourse === "nursing"
                  ? "bg-white text-[#0a5f41] shadow-sm"
                  : "text-[#4b675b] hover:text-[#152a21]"
              }`}
            >
              Nursing ({NURSING_SUBJECTS.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeCourse === "clinical"}
              onClick={() => onCourseChange("clinical")}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap cursor-pointer min-h-[40px] ${
                activeCourse === "clinical"
                  ? "bg-white text-[#0a5f41] shadow-sm"
                  : "text-[#4b675b] hover:text-[#152a21]"
              }`}
            >
              Clinical Medicine ({CLINICAL_SUBJECTS.length})
            </button>
          </div>
        </div>

        {filteredSubjects.length === 0 ? (
          <div className="bg-white border border-[#d8e7df] rounded-2xl p-8 sm:p-10 text-center">
            <p className="font-display text-lg font-semibold text-[#152a21]">
              No subjects matched &ldquo;{searchQuery.trim()}&rdquo;
            </p>
            <p className="mt-2 text-sm text-[#4b675b] max-w-md mx-auto">
              Ask the AI Tutor for a simple explanation and labelled diagram, or
              browse all course notes directly.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onOpenTutor(activeMeta.label, "All Subjects", searchQuery.trim())
                }
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#0e7a53] hover:bg-[#0a5f41] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
                <span>Ask AI Tutor Instead</span>
              </button>
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white border border-[#b9d4c6] hover:border-[#0e7a53] text-[#152a21] text-sm font-medium transition-colors cursor-pointer"
              >
                Show all subjects
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredSubjects.map((subject) => (
              <article
                key={subject.id}
                className="group bg-white border border-[#d8e7df] hover:border-[#0e7a53] rounded-2xl p-5 flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectSubject(subject)}
                  className="text-left flex-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0e7a53] rounded-lg cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="w-11 h-11 rounded-xl bg-[#edf8f2] flex items-center justify-center shrink-0">
                      <SubjectIcon icon={subject.icon} />
                    </div>
                    <span className="font-mono-nums text-xs font-medium text-[#668075]">
                      {searchQuery.trim()
                        ? subject.course === "clinical"
                          ? "Clinical Med"
                          : "Nursing"
                        : subject.index}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#10251c] group-hover:text-[#0a5f41] transition-colors">
                    {subject.name}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4b675b]">
                    {subject.summary}
                  </p>

                  <p className="mt-3.5 text-xs text-[#668075] leading-relaxed">
                    {subject.systems.join(" · ")}
                  </p>
                </button>

                <div className="mt-5 pt-3.5 border-t border-[#e7f1ec] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectSubject(subject)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0e7a53] hover:text-[#0a5f41] min-h-[36px] whitespace-nowrap cursor-pointer"
                  >
                    <FolderOpen className="w-4 h-4" aria-hidden="true" />
                    <span>Browse by system</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenTutor(
                        subject.course === "clinical"
                          ? "Clinical Medicine"
                          : "Nursing",
                        subject.name,
                        subject.starterQuestions[0]
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#4b675b] hover:text-[#0a5f41] min-h-[36px] px-2 rounded-lg hover:bg-[#edf8f2] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Ask tutor</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Quiet direct Google Drive links row for both courses */}
        <div className="mt-8 pt-6 border-t border-[#e5f0ea] flex flex-wrap items-center justify-between gap-4 text-sm text-[#4b675b]">
          <span>Prefer browsing full folders directly on Google Drive?</span>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href={NURSING_DRIVE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#0e7a53] hover:text-[#0a5f41] hover:underline underline-offset-4"
            >
              <span>Nursing Drive</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
            <a
              href={CLINICAL_DRIVE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#0e7a53] hover:text-[#0a5f41] hover:underline underline-offset-4"
            >
              <span>Clinical Medicine Drive</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* Overview Split */}
      <section className="py-10 md:py-14 border-t border-[#d8e7df]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5 order-2 lg:order-1">
            <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[#d8e7df] bg-[#edf8f2]">
              {!archiveImgError ? (
                <img
                  src={ARCHIVE_IMAGE}
                  alt="Organized green and white medical reference binders on college library shelves"
                  referrerPolicy="no-referrer"
                  onError={() => setArchiveImgError(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#edf8f2] to-[#d5efe1]">
                  <Stethoscope
                    className="w-12 h-12 text-[#0e7a53]"
                    aria-hidden="true"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 order-1 lg:order-2 space-y-4">
            <p className="text-sm font-medium text-[#0e7a53]">
              Built for Revision &amp; Clinical Rotations
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#10251c] tracking-tight text-balance">
              Find the exact note in seconds, then learn with labelled diagrams
            </h2>
            <p className="text-[15px] leading-relaxed text-[#4b675b] max-w-xl">
              MediStudy KE reads your Nursing and Clinical Medicine Google Drive
              folders automatically, grouping files by body system so you never
              scroll through cluttered lists. Pair any handout with the AI Tutor
              for quick explanations and clean SVG study diagrams.
            </p>

            <div className="pt-2 grid grid-cols-3 gap-6 border-t border-[#d8e7df]">
              <div>
                <p className="font-mono-nums text-2xl font-semibold text-[#0a5f41]">
                  2
                </p>
                <p className="text-sm text-[#4b675b] mt-0.5">
                  KMTC courses
                </p>
              </div>
              <div>
                <p className="font-mono-nums text-2xl font-semibold text-[#0a5f41]">
                  {dailyLimit}
                </p>
                <p className="text-sm text-[#4b675b] mt-0.5">
                  Daily AI questions
                </p>
              </div>
              <div>
                <p className="font-mono-nums text-2xl font-semibold text-[#0a5f41]">
                  100%
                </p>
                <p className="text-sm text-[#4b675b] mt-0.5">
                  Free for students
                </p>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onOpenTutor(activeMeta.label)}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#0e7a53] hover:bg-[#0a5f41] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Open AI Tutor</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
