import React from "react";
import { COURSE_META, type CourseId } from "../data/subjects";
import type { AppView } from "./Header";
import { PWAInstallButton } from "./PWAInstallButton";

interface FooterProps {
  activeCourse: CourseId;
  onNavigate: (view: AppView, scrollToSubjects?: boolean) => void;
}

export const Footer: React.FC<FooterProps> = ({ activeCourse, onNavigate }) => {
  return (
    <footer className="bg-white border-t border-[#d8e7df] mt-16 pb-20 md:pb-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-1">
          <p className="font-display text-base font-bold text-[#0a5f41]">
            MediStudy KE by Scanfordzion
          </p>
          <p className="text-xs text-[#4b675b]">
            Free for all KMTC Nursing &amp; Clinical Medicine students · For learning only
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#4b675b]"
        >
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="hover:text-[#0a5f41] transition-colors cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate("home", true)}
            className="hover:text-[#0a5f41] transition-colors cursor-pointer"
          >
            Subjects
          </button>
          <button
            type="button"
            onClick={() => onNavigate("tutor")}
            className="hover:text-[#0a5f41] transition-colors cursor-pointer"
          >
            AI Tutor
          </button>
          <a
            href={COURSE_META[activeCourse].driveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#0a5f41] transition-colors"
          >
            All Notes
          </a>
          <PWAInstallButton variant="subtle" />
        </nav>
      </div>
    </footer>
  );
};
