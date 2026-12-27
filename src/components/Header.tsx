import React from "react";
import { ExternalLink, GraduationCap, Home, Layers, UserCircle2 } from "lucide-react";
import { COURSE_META, type CourseId } from "../data/subjects";

export type AppView = "home" | "subject" | "tutor" | "account";

interface HeaderProps {
  activeView: AppView;
  activeCourse: CourseId;
  userLabel: string | null;
  onNavigate: (view: AppView, scrollToSubjects?: boolean) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  activeCourse,
  userLabel,
  onNavigate,
}) => {
  const driveUrl = COURSE_META[activeCourse].driveUrl;

  return (
    <>
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-[#d8e7df]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="flex items-center gap-2 text-[#0a5f41] font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0e7a53] cursor-pointer"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="2" y="2" width="20" height="20" rx="6" fill="#0E7A53" />
              <path
                d="M12 7v10M7 12h10"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
            <span>MediStudy KE</span>
          </button>

          {/* Zone 2: Clean single-line text links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => onNavigate("home")}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === "home"
                  ? "text-[#0a5f41] border-[#0e7a53]"
                  : "text-[#4b675b] border-transparent hover:text-[#152a21] hover:border-[#b9d4c6]"
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate("home", true)}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === "subject"
                  ? "text-[#0a5f41] border-[#0e7a53]"
                  : "text-[#4b675b] border-transparent hover:text-[#152a21] hover:border-[#b9d4c6]"
              }`}
            >
              Subjects
            </button>
            <button
              type="button"
              onClick={() => onNavigate("tutor")}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === "tutor"
                  ? "text-[#0a5f41] border-[#0e7a53]"
                  : "text-[#4b675b] border-transparent hover:text-[#152a21] hover:border-[#b9d4c6]"
              }`}
            >
              AI Tutor
            </button>
            <button
              type="button"
              onClick={() => onNavigate("account")}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer max-w-[140px] truncate ${
                activeView === "account"
                  ? "text-[#0a5f41] border-[#0e7a53]"
                  : "text-[#4b675b] border-transparent hover:text-[#152a21] hover:border-[#b9d4c6]"
              }`}
            >
              {userLabel || "Account"}
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <a
              href={driveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0e7a53] hover:bg-[#0a5f41] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0e7a53]"
            >
              <span>Open Notes</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      {/* Mobile bottom thumb navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#d8e7df] pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              activeView === "home" ? "text-[#0e7a53]" : "text-[#587266]"
            }`}
          >
            <Home className="w-5 h-5" aria-hidden="true" />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("home", true)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              activeView === "subject" ? "text-[#0e7a53]" : "text-[#587266]"
            }`}
          >
            <Layers className="w-5 h-5" aria-hidden="true" />
            <span>Subjects</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("tutor")}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              activeView === "tutor" ? "text-[#0e7a53]" : "text-[#587266]"
            }`}
          >
            <GraduationCap className="w-5 h-5" aria-hidden="true" />
            <span>AI Tutor</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("account")}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              activeView === "account" ? "text-[#0e7a53]" : "text-[#587266]"
            }`}
          >
            <UserCircle2 className="w-5 h-5" aria-hidden="true" />
            <span className="truncate max-w-[68px]">
              {userLabel ? "Profile" : "Account"}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};
