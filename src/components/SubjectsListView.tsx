import React, { useMemo } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Baby,
  Bone,
  Brain,
  ClipboardList,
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

interface SubjectsListViewProps {
  activeCourse: CourseId;
  onCourseChange: (course: CourseId) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectSubject: (subject: StudySubject) => void;
  onOpenTutor: (courseLabel?: string, subjectName?: string, starterQuestion?: string) => void;
  onBackHome: () => void;
}

function SubjectCardIcon({ icon }: { icon: SubjectIconKey }) {
  const cls = "w-5 h-5 text-[#0f766e]";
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

export const SubjectsListView: React.FC<SubjectsListViewProps> = ({
  activeCourse,
  onCourseChange,
  searchQuery,
  onSearchChange,
  onSelectSubject,
  onOpenTutor,
  onBackHome,
}) => {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const courseSubjects =
    activeCourse === "clinical" ? CLINICAL_SUBJECTS : NURSING_SUBJECTS;
  const activeMeta = COURSE_META[activeCourse];

  const filteredSubjects = useMemo(() => {
    if (!normalizedQuery) return courseSubjects;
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

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-12">
      <div className="pb-6 border-b border-[#d8e7df] flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4b675b] hover:text-[#0f766e] mb-2.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#10251c] tracking-tight">
            {searchQuery.trim() ? "Search Results" : `${activeMeta.label} Subjects`}
          </h1>
          <p className="mt-1.5 text-[15px] text-[#4b675b] max-w-xl">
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
                ? "bg-white text-[#0f766e] shadow-sm"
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
                ? "bg-white text-[#0f766e] shadow-sm"
                : "text-[#4b675b] hover:text-[#152a21]"
            }`}
          >
            Clinical Medicine ({CLINICAL_SUBJECTS.length})
          </button>
        </div>
      </div>

      {/* Subject Search */}
      <div className="mt-6 max-w-xl">
        <label htmlFor="subjects-view-search" className="sr-only">
          Search Nursing or Clinical Medicine subjects
        </label>
        <div className="flex items-center bg-white border border-[#b9d4c6] rounded-xl focus-within:border-[#0f766e] focus-within:ring-2 focus-within:ring-[#0f766e]/15 transition-all">
          <Search className="w-5 h-5 text-[#5c786c] ml-4 shrink-0" aria-hidden="true" />
          <input
            id="subjects-view-search"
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
      </div>

      {/* Subject Grid */}
      <div className="mt-6">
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
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#0f766e] hover:bg-[#0d625c] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
                <span>Ask AI Tutor Instead</span>
              </button>
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white border border-[#b9d4c6] hover:border-[#0f766e] text-[#152a21] text-sm font-medium transition-colors cursor-pointer"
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
                className="group bg-white border border-[#d8e7df] hover:border-[#0f766e] rounded-2xl p-5 flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectSubject(subject)}
                  className="text-left flex-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0f766e] rounded-lg cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="w-11 h-11 rounded-xl bg-[#edf8f5] flex items-center justify-center shrink-0">
                      <SubjectCardIcon icon={subject.icon} />
                    </div>
                    <span className="font-mono-nums text-xs font-medium text-[#668075]">
                      {searchQuery.trim()
                        ? subject.course === "clinical"
                          ? "Clinical Med"
                          : "Nursing"
                        : subject.index}
                    </span>
                  </div>

                  <h2 className="font-display text-lg font-bold text-[#10251c] group-hover:text-[#0f766e] transition-colors">
                    {subject.name}
                  </h2>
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
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0f766e] hover:text-[#0d625c] min-h-[36px] whitespace-nowrap cursor-pointer"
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
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#4b675b] hover:text-[#0f766e] min-h-[36px] px-2 rounded-lg hover:bg-[#edf8f5] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Ask tutor</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Quiet direct Google Drive links */}
      <div className="mt-8 pt-6 border-t border-[#e5f0ea] flex flex-wrap items-center justify-between gap-4 text-sm text-[#4b675b]">
        <span>Prefer browsing full folders directly on Google Drive?</span>
        <div className="flex flex-wrap items-center gap-5">
          <a
            href={NURSING_DRIVE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#0f766e] hover:text-[#0d625c] hover:underline underline-offset-4"
          >
            <span>Nursing Drive</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </a>
          <a
            href={CLINICAL_DRIVE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#0f766e] hover:text-[#0d625c] hover:underline underline-offset-4"
          >
            <span>Clinical Medicine Drive</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </main>
  );
};
