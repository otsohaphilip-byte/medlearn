import React from "react";
import { ExternalLink, GraduationCap, Home, Layers, UserCircle2 } from "lucide-react";
import { COURSE_META, type CourseId } from "../data/subjects";

export type AppView = "home" | "subjects" | "subject" | "tutor" | "account";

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
  const isSubjectsActive = activeView === "subjects" || activeView === "subject";

  return (
    <>
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-[#d8e7df]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line brand wordmark with teal medical-cross + open book icon */}
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="flex items-center gap-2 text-[#0f766e] font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e] cursor-pointer"
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="64" height="64" rx="15" fill="#0F766E" />
              <rect x="27.5" y="10" width="9" height="22" rx="2.6" fill="#FFFFFF" />
              <rect x="21" y="16.5" width="22" height="9" rx="2.6" fill="#FFFFFF" />
              <path
                d="M31.2 38.2C26.8 34.9 20 33.7 13.5 34.3C12.1 34.4 11 35.6 11 37V48.2C11 49.5 12.1 50.5 13.4 50.4C19.6 49.9 26.2 51.1 31.2 54.4V38.2Z"
                fill="#FFFFFF"
              />
              <path
                d="M32.8 38.2C37.2 34.9 44 33.7 50.5 34.3C51.9 34.4 53 35.6 53 37V48.2C53 49.5 51.9 50.5 50.6 50.4C44.4 49.9 37.8 51.1 32.8 54.4V38.2Z"
                fill="#FFFFFF"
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
                  ? "text-[#0f766e] border-[#0f766e]"
                  : "text-[#4b675b] border-transparent hover:text-[#152a21] hover:border-[#b9d4c6]"
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate("subjects")}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                isSubjectsActive
                  ? "text-[#0f766e] border-[#0f766e]"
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
                  ? "text-[#0f766e] border-[#0f766e]"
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
                  ? "text-[#0f766e] border-[#0f766e]"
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0f766e] hover:bg-[#0d625c] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e]"
            >
              <span>Open Notes</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      {/* Mobile bottom thumb navigation: Home, Subjects, AI Tutor, Account */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#d8e7df] pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              activeView === "home" ? "text-[#0f766e]" : "text-[#587266]"
            }`}
          >
            <Home className="w-5 h-5" aria-hidden="true" />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("subjects")}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              isSubjectsActive ? "text-[#0f766e]" : "text-[#587266]"
            }`}
          >
            <Layers className="w-5 h-5" aria-hidden="true" />
            <span>Subjects</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("tutor")}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              activeView === "tutor" ? "text-[#0f766e]" : "text-[#587266]"
            }`}
          >
            <GraduationCap className="w-5 h-5" aria-hidden="true" />
            <span>AI Tutor</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("account")}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              activeView === "account" ? "text-[#0f766e]" : "text-[#587266]"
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
