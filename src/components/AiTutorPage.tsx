import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  GraduationCap,
  Loader2,
  RotateCcw,
  Send,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  CLINICAL_SUBJECTS,
  COURSE_META,
  GENERAL_STARTER_QUESTIONS,
  NURSING_SUBJECTS,
  type CourseId,
} from "../data/subjects";
import { RichTutorText } from "./RichTutorText";

export interface TutorMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  course: string;
  subject: string;
  timestamp: string;
}

interface AiTutorPageProps {
  messages: TutorMessage[];
  activeCourse: CourseId;
  onCourseChange: (course: CourseId) => void;
  selectedSubject: string;
  onSelectSubject: (subject: string) => void;
  draftQuestion: string;
  onDraftChange: (value: string) => void;
  onSendQuestion: (questionText: string) => Promise<void>;
  onClearChat: () => void;
  onBackHome: () => void;
  isLoading: boolean;
  errorMessage: string | null;
  onRetryLast: () => void;
  remaining: number;
  limit: number;
}

const TUTOR_DESK_IMAGE = "/src/assets/images/tutor_clinical_desk_1798353914258.jpg";

export const AiTutorPage: React.FC<AiTutorPageProps> = ({
  messages,
  activeCourse,
  onCourseChange,
  selectedSubject,
  onSelectSubject,
  draftQuestion,
  onDraftChange,
  onSendQuestion,
  onClearChat,
  onBackHome,
  isLoading,
  errorMessage,
  onRetryLast,
  remaining,
  limit,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deskImgError, setDeskImgError] = useState(false);
  const endOfMessagesRef = useRef<HTMLDivElement | null>(null);

  const courseSubjects =
    activeCourse === "clinical" ? CLINICAL_SUBJECTS : NURSING_SUBJECTS;
  const activeMeta = COURSE_META[activeCourse];

  const subjectTabs = useMemo(
    () => [
      { label: "All Subjects", value: "All Subjects" },
      ...courseSubjects.map((s) => ({ label: s.shortName, value: s.name })),
    ],
    [courseSubjects]
  );

  const starterQuestions = useMemo(() => {
    if (selectedSubject === "All Subjects") return GENERAL_STARTER_QUESTIONS;
    const match = courseSubjects.find((s) => s.name === selectedSubject);
    return match ? match.starterQuestions : GENERAL_STARTER_QUESTIONS;
  }, [selectedSubject, courseSubjects]);

  useEffect(() => {
    if (messages.length > 0 || isLoading) {
      endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages.length, isLoading]);

  const usedCount = Math.max(0, limit - remaining);
  const progressPercent = Math.min(100, Math.round((remaining / limit) * 100));
  const limitReached = remaining <= 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || limitReached) return;
    const trimmed = draftQuestion.trim();
    if (!trimmed) return;
    await onSendQuestion(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading && !limitReached && draftQuestion.trim()) {
        void onSendQuestion(draftQuestion.trim());
      }
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } catch {
      // Clipboard may be unavailable
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#d8e7df]">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4b675b] hover:text-[#0a5f41] mb-2.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#10251c] tracking-tight">
            AI Medical Tutor
          </h1>
          <p className="mt-1.5 text-[15px] text-[#4b675b] max-w-xl">
            Ask any Nursing or Clinical Medicine question and get a simple
            explanation with practical examples and labelled SVG diagrams.
          </p>
        </div>

        {/* Daily Question Limit Meter */}
        <div className="bg-white border border-[#d8e7df] rounded-xl p-4 w-full md:w-[270px] shrink-0">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs font-medium text-[#4b675b]">
              Daily questions left
            </span>
            <span
              className={`font-mono-nums text-lg font-semibold ${
                limitReached ? "text-[#b45309]" : "text-[#0a5f41]"
              }`}
            >
              {remaining} / {limit}
            </span>
          </div>
          <div
            className="mt-2.5 h-2 w-full rounded-full bg-[#e6f2ec] overflow-hidden"
            role="progressbar"
            aria-valuenow={remaining}
            aria-valuemin={0}
            aria-valuemax={limit}
            aria-label={`${remaining} of ${limit} daily questions remaining`}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                limitReached ? "bg-[#d97706]" : "bg-[#0e7a53]"
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-[#668075]">
            {limitReached
              ? "Limit reached · Resets midnight EAT"
              : `${usedCount} used today · Resets midnight EAT`}
          </p>
        </div>
      </div>

      {/* Course switcher + Subject filter bar */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3">
        <div
          role="tablist"
          aria-label="Tutor course"
          className="inline-flex items-center p-1 bg-[#e8f2ec] rounded-xl self-start shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCourse === "nursing"}
            onClick={() => {
              onCourseChange("nursing");
              onSelectSubject("All Subjects");
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer min-h-[34px] ${
              activeCourse === "nursing"
                ? "bg-white text-[#0a5f41] shadow-sm"
                : "text-[#4b675b] hover:text-[#152a21]"
            }`}
          >
            Nursing
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeCourse === "clinical"}
            onClick={() => {
              onCourseChange("clinical");
              onSelectSubject("All Subjects");
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer min-h-[34px] ${
              activeCourse === "clinical"
                ? "bg-white text-[#0a5f41] shadow-sm"
                : "text-[#4b675b] hover:text-[#152a21]"
            }`}
          >
            Clinical Med
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {subjectTabs.map((tab) => {
            const isActive = selectedSubject === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => onSelectSubject(tab.value)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[38px] ${
                  isActive
                    ? "bg-[#0e7a53] text-white"
                    : "bg-white text-[#355447] border border-[#d8e7df] hover:border-[#0e7a53] hover:text-[#0a5f41]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Disclaimer notice */}
      <div className="mt-3 flex items-start gap-2.5 rounded-xl bg-[#edf8f2] border border-[#d1e7db] px-4 py-3 text-xs sm:text-[13px] text-[#284b3c]">
        <ShieldAlert
          className="w-4 h-4 text-[#0e7a53] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          <strong className="font-semibold text-[#10251c]">
            Disclaimer — for learning only.
          </strong>{" "}
          This tutor helps KMTC students revise concepts with labelled diagrams.
          It is not for real-patient diagnosis, prescribing, or emergencies. Always
          follow your lecturers, clinical instructors, and official guidelines.
        </p>
      </div>

      {/* Conversation Surface */}
      <section className="mt-5 bg-white border border-[#d8e7df] rounded-2xl flex flex-col min-h-[440px]">
        <div className="px-4 sm:px-6 py-3 border-b border-[#e7f1ec] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#edf8f2] flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4 text-[#0e7a53]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#10251c] truncate">
                MediStudy KE Teacher
              </p>
              <p className="text-xs text-[#668075] truncate">
                {activeMeta.label} · {selectedSubject}
              </p>
            </div>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4b675b] hover:text-[#152a21] px-2.5 py-2 rounded-lg hover:bg-[#f1f7f4] transition-colors shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear chat</span>
            </button>
          )}
        </div>

        <div className="flex-1 p-4 sm:p-6 space-y-5 overflow-y-auto max-h-[65vh]">
          {messages.length === 0 && !isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center py-2">
              <div className="md:col-span-5">
                <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#d8e7df] bg-[#edf8f2]">
                  {!deskImgError ? (
                    <img
                      src={TUTOR_DESK_IMAGE}
                      alt="Clean white study desk with study notes, green stethoscope, and anatomy flashcards"
                      referrerPolicy="no-referrer"
                      onError={() => setDeskImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#edf8f2]">
                      <GraduationCap
                        className="w-10 h-10 text-[#0e7a53]"
                        aria-hidden="true"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-7 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#10251c]">
                    What would you like to revise today?
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4b675b]">
                    Ask any anatomy, physiology, or clinical question to get a
                    clear explanation and a labelled SVG diagram you can save.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#668075]">
                    Suggested questions for {selectedSubject}:
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {starterQuestions.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        disabled={limitReached || isLoading}
                        onClick={() => {
                          if (!limitReached) {
                            void onSendQuestion(starter);
                          }
                        }}
                        className="text-left px-3.5 py-2.5 rounded-xl border border-[#d8e7df] bg-[#f8fcfa] hover:border-[#0e7a53] hover:bg-[#edf8f2] text-sm text-[#1c352a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer min-h-[44px]"
                      >
                        {starter}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) =>
                msg.role === "user" ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-tr-sm bg-[#0e7a53] text-white px-4 py-3">
                      <p className="text-xs text-[#c7ebda] mb-1">
                        You · {msg.subject}
                      </p>
                      <p className="text-[15px] leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex justify-start">
                    <div className="w-full sm:max-w-[92%] rounded-2xl rounded-tl-sm bg-[#f6fbf8] border border-[#d8e7df] px-4 sm:px-5 py-4">
                      <div className="flex items-center justify-between gap-3 mb-2 pb-2 border-b border-[#e5f0ea]">
                        <span className="text-xs font-semibold text-[#0a5f41]">
                          MediStudy KE Teacher · {msg.subject}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#4b675b] hover:text-[#0a5f41] px-2 py-1 rounded hover:bg-[#e5f0ea] transition-colors cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#0e7a53]" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <RichTutorText text={msg.content} />
                    </div>
                  </div>
                )
              )}

              {isLoading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-tl-sm bg-[#f6fbf8] border border-[#d8e7df] px-4 py-3.5 inline-flex items-center gap-2.5 text-sm text-[#355447]">
                    <Loader2
                      className="w-4 h-4 text-[#0e7a53] animate-spin shrink-0"
                      aria-hidden="true"
                    />
                    <span>Preparing a simple explanation and diagram...</span>
                  </div>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#fef7ec] border border-[#f2d3a2] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[#7c4608]"
                >
                  <span>{errorMessage}</span>
                  {!limitReached && (
                    <button
                      type="button"
                      onClick={onRetryLast}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#e3b875] text-[#7c4608] text-xs font-semibold hover:bg-[#fffaf2] shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Try again</span>
                    </button>
                  )}
                </div>
              )}
              <div ref={endOfMessagesRef} />
            </>
          )}
        </div>

        {/* Composer */}
        <div className="p-4 border-t border-[#d8e7df] bg-[#fafdfb] rounded-b-2xl">
          {limitReached ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-1">
              <div>
                <p className="text-sm font-semibold text-[#152a21]">
                  You have used all {limit} free questions for today.
                </p>
                <p className="text-xs text-[#4b675b] mt-0.5">
                  Your counter resets at midnight (EAT). Meanwhile, all notes
                  remain open on Google Drive.
                </p>
              </div>
              <a
                href={activeMeta.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-[#0e7a53] hover:bg-[#0a5f41] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Open Notes</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <div className="flex items-end gap-2.5">
                <label htmlFor="tutor-question" className="sr-only">
                  Ask a medical or nursing question
                </label>
                <textarea
                  id="tutor-question"
                  rows={2}
                  maxLength={1000}
                  value={draftQuestion}
                  onChange={(e) => onDraftChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Ask a ${
                    selectedSubject === "All Subjects"
                      ? activeMeta.shortLabel
                      : selectedSubject
                  } question (e.g. Explain hypertension with a diagram)...`}
                  disabled={isLoading}
                  className="flex-1 resize-none rounded-xl border border-[#b9d4c6] bg-white px-3.5 py-2.5 text-[15px] text-[#152a21] placeholder:text-[#6e877c] focus:outline-none focus:border-[#0e7a53] focus:ring-2 focus:ring-[#0e7a53]/15 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isLoading || !draftQuestion.trim()}
                  className="inline-flex items-center justify-center gap-1.5 h-12 px-5 rounded-xl bg-[#0e7a53] hover:bg-[#0a5f41] disabled:bg-[#a6cbb8] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed min-w-[96px]"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span>Ask</span>
                      <Send className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#668075]">
                <span>Press Enter to send · Shift + Enter for new line</span>
                <span className="font-mono-nums">{draftQuestion.length}/1000</span>
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
};
