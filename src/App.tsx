import React, { useCallback, useEffect, useMemo, useState } from "react";
import { WifiOff } from "lucide-react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { Header, type AppView } from "./components/Header";
import { HomePage } from "./components/HomePage";
import { SubjectNotesView, type DriveNoteItem } from "./components/SubjectNotesView";
import { AiTutorPage, type SendTutorPayload, type TutorMessage } from "./components/AiTutorPage";
import { AccountView } from "./components/AccountView";
import { Footer } from "./components/Footer";
import { PWAUpdateBanner } from "./components/PWAUpdateBanner";
import {
  COURSE_META,
  DAILY_QUESTION_LIMIT,
  type CourseId,
  type StudySubject,
} from "./data/subjects";
import { useOnlineStatus } from "./hooks/usePWAInstall";
import { auth } from "./lib/firebase";
import {
  addUserBookmark,
  clearUserTutorHistory,
  ensureUserProfile,
  forgetDeviceAccount,
  loadSavedDeviceAccounts,
  loadUserBookmarks,
  loadUserDailyUsage,
  loadUserProgress,
  loadUserTutorHistory,
  rememberDeviceAccount,
  removeUserBookmark,
  sanitizeFirestoreId,
  saveUserDailyUsage,
  saveUserTutorMessage,
  setUserProgress,
  updateUserCoursePreference,
  type BookmarkDoc,
  type ProgressDoc,
  type SavedDeviceAccount,
} from "./lib/userData";

const SESSION_KEY = "medistudy_student_session";
const LEGACY_SESSION_KEY = "medinurse_student_session";
const GUEST_HISTORY_KEY = "medistudy_tutor_history";
const GUEST_QUOTA_KEY = "medistudy_tutor_quota";
const COURSE_STORAGE_KEY = "medistudy_active_course";

function getNairobiDateKey(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function getOrCreateGuestSessionId(): string {
  try {
    const existing =
      localStorage.getItem(SESSION_KEY) || localStorage.getItem(LEGACY_SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      localStorage.setItem(SESSION_KEY, existing);
      return existing;
    }
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replace(/-/g, "")
        : `ms_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(SESSION_KEY, generated);
    return generated;
  } catch {
    return "local_student_session";
  }
}

function loadGuestQuota(): { remaining: number; limit: number } {
  const today = getNairobiDateKey();
  try {
    const raw = localStorage.getItem(GUEST_QUOTA_KEY);
    if (!raw) return { remaining: DAILY_QUESTION_LIMIT, limit: DAILY_QUESTION_LIMIT };
    const parsed = JSON.parse(raw) as { dateKey?: string; used?: number };
    if (parsed.dateKey !== today) {
      return { remaining: DAILY_QUESTION_LIMIT, limit: DAILY_QUESTION_LIMIT };
    }
    return {
      remaining: Math.max(0, DAILY_QUESTION_LIMIT - (Number(parsed.used) || 0)),
      limit: DAILY_QUESTION_LIMIT,
    };
  } catch {
    return { remaining: DAILY_QUESTION_LIMIT, limit: DAILY_QUESTION_LIMIT };
  }
}

function saveGuestQuota(dateKey: string, used: number): void {
  try {
    localStorage.setItem(
      GUEST_QUOTA_KEY,
      JSON.stringify({ dateKey, used, limit: DAILY_QUESTION_LIMIT })
    );
  } catch {
    // Ignore storage errors
  }
}

function loadGuestMessages(): TutorMessage[] {
  const today = getNairobiDateKey();
  try {
    const raw = localStorage.getItem(GUEST_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { dateKey?: string; messages?: TutorMessage[] };
    if (parsed.dateKey !== today || !Array.isArray(parsed.messages)) return [];
    return parsed.messages;
  } catch {
    return [];
  }
}

function saveGuestMessages(messages: TutorMessage[]): void {
  try {
    const lightweight = messages.map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      course: m.course,
      subject: m.subject,
      timestamp: m.timestamp,
    }));
    localStorage.setItem(
      GUEST_HISTORY_KEY,
      JSON.stringify({ dateKey: getNairobiDateKey(), messages: lightweight })
    );
  } catch {
    // Ignore storage errors
  }
}

function loadInitialCourse(): CourseId {
  try {
    const saved = localStorage.getItem(COURSE_STORAGE_KEY);
    if (saved === "clinical" || saved === "nursing") return saved;
  } catch {
    // Ignore
  }
  return "nursing";
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [savedAccounts, setSavedAccounts] = useState<SavedDeviceAccount[]>(() =>
    loadSavedDeviceAccounts()
  );

  const [bookmarks, setBookmarks] = useState<BookmarkDoc[]>([]);
  const [progress, setProgress] = useState<ProgressDoc[]>([]);

  const [activeView, setActiveView] = useState<AppView>("home");
  const [activeCourse, setActiveCourse] = useState<CourseId>(() => loadInitialCourse());
  const [activeSubject, setActiveSubject] = useState<StudySubject | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTutorSubject, setSelectedTutorSubject] = useState("All Subjects");
  const [draftQuestion, setDraftQuestion] = useState("");
  const [messages, setMessages] = useState<TutorMessage[]>(() => loadGuestMessages());
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedPayload, setLastFailedPayload] = useState<SendTutorPayload | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const initialGuestQuota = loadGuestQuota();
  const [remaining, setRemaining] = useState(initialGuestQuota.remaining);
  const [limit, setLimit] = useState(DAILY_QUESTION_LIMIT);

  const isOnline = useOnlineStatus();

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.map((b) => b.noteId)),
    [bookmarks]
  );

  const completedIds = useMemo(
    () => new Set(progress.filter((p) => p.completed).map((p) => p.noteId)),
    [progress]
  );

  const activeSessionKey = useCallback(
    (user: User | null) =>
      user ? `uid_${user.uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48)}` : getOrCreateGuestSessionId(),
    []
  );

  // Sync guest quota from server when signed out
  const syncGuestQuotaFromServer = useCallback(async () => {
    try {
      const response = await fetch("/api/tutor/quota", {
        headers: { "x-student-session": getOrCreateGuestSessionId() },
      });
      if (!response.ok) return;
      const data = (await response.json()) as {
        limit?: number;
        used?: number;
        remaining?: number;
        dateKey?: string;
      };
      if (typeof data.remaining === "number" && typeof data.limit === "number") {
        setRemaining(data.remaining);
        setLimit(data.limit);
        saveGuestQuota(
          data.dateKey || getNairobiDateKey(),
          data.used ?? data.limit - data.remaining
        );
      }
    } catch {
      // Keep cached quota when offline
    }
  }, []);

  // Firebase Auth readiness gate + per-account data loading
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthReady(true);

      if (!user) {
        setBookmarks([]);
        setProgress([]);
        const gq = loadGuestQuota();
        setRemaining(gq.remaining);
        setLimit(DAILY_QUESTION_LIMIT);
        setMessages(loadGuestMessages());
        void syncGuestQuotaFromServer();
        return;
      }

      const updatedSaved = rememberDeviceAccount(user);
      setSavedAccounts(updatedSaved);

      const today = getNairobiDateKey();
      try {
        const [profile, bmList, progList, usedToday, chatHistory] = await Promise.all([
          ensureUserProfile(user, loadInitialCourse()),
          loadUserBookmarks(user.uid),
          loadUserProgress(user.uid),
          loadUserDailyUsage(user.uid, today),
          loadUserTutorHistory(user.uid),
        ]);
        setActiveCourse(profile.course);
        setBookmarks(bmList);
        setProgress(progList);
        setRemaining(Math.max(0, DAILY_QUESTION_LIMIT - usedToday));
        setLimit(DAILY_QUESTION_LIMIT);
        setMessages(chatHistory);
      } catch (err) {
        console.error("Failed to load student data:", err);
      }
    });

    return () => unsubscribe();
  }, [syncGuestQuotaFromServer]);

  useEffect(() => {
    if (authReady && !currentUser) {
      saveGuestMessages(messages);
    }
  }, [messages, authReady, currentUser]);

  const handleCourseChange = (course: CourseId) => {
    setActiveCourse(course);
    try {
      localStorage.setItem(COURSE_STORAGE_KEY, course);
    } catch {
      // Ignore
    }
    if (currentUser) {
      void updateUserCoursePreference(currentUser.uid, course).catch(() => {});
    }
  };

  const handleNavigate = (view: AppView, scrollToSubjects?: boolean) => {
    if (view === "home") {
      setActiveSubject(null);
    }
    setActiveView(view);
    if (view === "home" && scrollToSubjects) {
      setTimeout(() => {
        const el = document.getElementById("subjects");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSelectSubject = (subject: StudySubject) => {
    handleCourseChange(subject.course);
    setActiveSubject(subject);
    setActiveView("subject");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenTutor = (
    courseLabel?: string,
    subjectName?: string,
    starterQuestion?: string
  ) => {
    if (courseLabel === "Clinical Medicine") {
      handleCourseChange("clinical");
    } else if (courseLabel === "Nursing") {
      handleCourseChange("nursing");
    }
    if (subjectName) {
      setSelectedTutorSubject(subjectName);
    }
    if (starterQuestion) {
      setDraftQuestion(starterQuestion);
    }
    setActiveView("tutor");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleBookmark = async (item: DriveNoteItem, subject: StudySubject) => {
    if (!currentUser) {
      showToast("Sign in to save bookmarks to your account.");
      handleNavigate("account");
      return;
    }
    const safeId = sanitizeFirestoreId(item.id);
    const exists = bookmarkedIds.has(safeId) || bookmarkedIds.has(item.id);
    if (exists) {
      setBookmarks((prev) =>
        prev.filter((b) => b.noteId !== safeId && b.noteId !== item.id)
      );
      await removeUserBookmark(currentUser.uid, safeId).catch(() => {});
      showToast("Bookmark removed.");
    } else {
      const bm: BookmarkDoc = {
        noteId: safeId,
        title: item.title,
        url: item.url,
        ext: item.ext,
        system: item.system,
        course: subject.course,
        subjectId: subject.id,
        subjectName: subject.name,
      };
      setBookmarks((prev) => [bm, ...prev]);
      await addUserBookmark(currentUser.uid, bm).catch(() => {});
      showToast("Note bookmarked to your account.");
    }
  };

  const handleRemoveBookmark = async (noteId: string) => {
    if (!currentUser) return;
    setBookmarks((prev) => prev.filter((b) => b.noteId !== noteId));
    await removeUserBookmark(currentUser.uid, noteId).catch(() => {});
  };

  const handleToggleCompleted = async (item: DriveNoteItem, subject: StudySubject) => {
    if (!currentUser) {
      showToast("Sign in to track your study progress.");
      handleNavigate("account");
      return;
    }
    const safeId = sanitizeFirestoreId(item.id);
    const nextDone = !(completedIds.has(safeId) || completedIds.has(item.id));
    const docData: ProgressDoc = {
      noteId: safeId,
      title: item.title,
      system: item.system,
      course: subject.course,
      subjectId: subject.id,
      completed: nextDone,
    };
    setProgress((prev) => {
      const filtered = prev.filter((p) => p.noteId !== safeId && p.noteId !== item.id);
      return [docData, ...filtered];
    });
    await setUserProgress(currentUser.uid, docData).catch(() => {});
    showToast(nextDone ? "Marked as studied." : "Removed from studied.");
  };

  const handleToggleProgressDoc = async (docData: ProgressDoc) => {
    if (!currentUser) return;
    setProgress((prev) => {
      const filtered = prev.filter((p) => p.noteId !== docData.noteId);
      return [docData, ...filtered];
    });
    await setUserProgress(currentUser.uid, docData).catch(() => {});
  };

  const handleSendQuestion = async (input: SendTutorPayload | string) => {
    const payload: SendTutorPayload =
      typeof input === "string" ? { question: input } : input;
    const trimmed = (payload.question || "").trim();
    const hasAudio = Boolean(payload.audio);
    const hasImage = Boolean(payload.image);

    if ((!trimmed && !hasAudio && !hasImage) || isLoading) return;

    if (remaining <= 0) {
      setErrorMessage(
        "You have reached your 200 free questions for today. Your counter resets at midnight (EAT)."
      );
      return;
    }

    const courseLabel = COURSE_META[activeCourse].label;
    setErrorMessage(null);
    setLastFailedPayload(null);

    const historyPayload = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const displayContent = trimmed
      ? trimmed
      : hasAudio && hasImage
        ? "[Voice note + image attached]"
        : hasAudio
          ? "[Voice note]"
          : "[Image attached]";

    const userMsg: TutorMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: displayContent,
      course: courseLabel,
      subject: selectedTutorSubject,
      timestamp: new Date().toISOString(),
      audioUrl: payload.audioUrl,
      audioDurationSec: payload.audioDurationSec,
      imagePreviewUrl: payload.imagePreviewUrl,
    };

    const userMsgForStorage: TutorMessage = {
      id: userMsg.id,
      role: userMsg.role,
      content: userMsg.content,
      course: userMsg.course,
      subject: userMsg.subject,
      timestamp: userMsg.timestamp,
    };

    setMessages((prev) => [...prev, userMsg]);
    setDraftQuestion("");
    setIsLoading(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20_000);

    try {
      const requestBody: Record<string, unknown> = {
        question: hasAudio && !trimmed ? "" : trimmed,
        course: courseLabel,
        subject: selectedTutorSubject,
        history: historyPayload,
      };
      if (hasAudio && payload.audio) {
        requestBody.audio = payload.audio;
        requestBody.audioMime = payload.audioMime || "audio/webm";
      }
      if (hasImage && payload.image) {
        requestBody.image = payload.image;
        requestBody.imageMime = payload.imageMime || "image/jpeg";
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-student-session": activeSessionKey(currentUser),
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      let data: {
        answer?: string;
        error?: string;
        remaining?: number;
        used?: number;
        limit?: number;
        dateKey?: string;
      } = {};
      try {
        data = (await response.json()) as typeof data;
      } catch {
        setErrorMessage(
          "The tutor service returned an unexpected response. Please try again shortly — your question count was not used."
        );
        setLastFailedPayload(payload);
        return;
      }

      if (!response.ok || !data.answer) {
        if (typeof data.remaining === "number" && !currentUser) {
          setRemaining(data.remaining);
        }
        setErrorMessage(
          data.error ||
            "The tutor could not respond right now. Please try again in a moment — your question count was not used."
        );
        setLastFailedPayload(payload);
        return;
      }

      const assistantMsg: TutorMessage = {
        id: `a_${Date.now()}`,
        role: "assistant",
        content: data.answer,
        course: courseLabel,
        subject: selectedTutorSubject,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);

      const today = data.dateKey || getNairobiDateKey();
      if (currentUser) {
        const nextUsed = Math.min(
          DAILY_QUESTION_LIMIT,
          DAILY_QUESTION_LIMIT - remaining + 1
        );
        setRemaining(Math.max(0, DAILY_QUESTION_LIMIT - nextUsed));
        setLimit(DAILY_QUESTION_LIMIT);
        void saveUserDailyUsage(currentUser.uid, today, nextUsed).catch(() => {});
        void saveUserTutorMessage(currentUser.uid, userMsgForStorage).catch(() => {});
        void saveUserTutorMessage(currentUser.uid, assistantMsg).catch(() => {});
      } else if (
        typeof data.remaining === "number" &&
        typeof data.limit === "number"
      ) {
        setRemaining(data.remaining);
        setLimit(data.limit);
        saveGuestQuota(today, data.used ?? data.limit - data.remaining);
      }
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === "AbortError";
      setErrorMessage(
        isTimeout
          ? "The tutor took longer than 20 seconds to reply. Please try asking again — your question count was not used."
          : "Connection interrupted. Please check your internet and try again — your question count was not used."
      );
      setLastFailedPayload(payload);
    } finally {
      clearTimeout(timeoutId);
      setIsLoading(false);
    }
  };

  const handleRetryLast = () => {
    if (!lastFailedPayload) return;
    const retryTarget = lastFailedPayload;
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === "user") {
        return prev.slice(0, -1);
      }
      return prev;
    });
    void handleSendQuestion(retryTarget);
  };

  const handleClearChat = () => {
    messages.forEach((msg) => {
      if (msg.audioUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(msg.audioUrl);
      }
    });
    setMessages([]);
    setErrorMessage(null);
    setLastFailedPayload(null);
    if (currentUser) {
      void clearUserTutorHistory(currentUser.uid).catch(() => {});
    }
  };

  const userLabel = currentUser
    ? currentUser.displayName?.split(" ")[0] ||
      currentUser.email?.split("@")[0] ||
      "Account"
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6FBF8] text-[#152A21]">
      <Header
        activeView={activeView}
        activeCourse={activeCourse}
        userLabel={userLabel}
        onNavigate={handleNavigate}
      />

      {!isOnline && (
        <div
          role="status"
          className="bg-[#fef7ec] border-b border-[#f2d3a2] px-4 py-2 text-center text-xs font-medium text-[#7c4608] flex items-center justify-center gap-2"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            Offline mode — showing saved pages. Internet is needed for new AI Tutor
            answers and live notes.
          </span>
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-[#0a5f41] text-white text-xs sm:text-sm font-medium shadow-md"
        >
          {toastMessage}
        </div>
      )}

      <div className="flex-1">
        {activeView === "home" && (
          <HomePage
            activeCourse={activeCourse}
            onCourseChange={handleCourseChange}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectSubject={handleSelectSubject}
            onOpenTutor={handleOpenTutor}
            remainingQuestions={remaining}
            dailyLimit={limit}
          />
        )}

        {activeView === "subject" && activeSubject && (
          <SubjectNotesView
            subject={activeSubject}
            bookmarkedIds={bookmarkedIds}
            completedIds={completedIds}
            onToggleBookmark={(item, sub) => void handleToggleBookmark(item, sub)}
            onToggleCompleted={(item, sub) => void handleToggleCompleted(item, sub)}
            onBack={() => handleNavigate("home", true)}
            onAskTutor={handleOpenTutor}
          />
        )}

        {activeView === "tutor" && (
          <AiTutorPage
            messages={messages}
            activeCourse={activeCourse}
            onCourseChange={handleCourseChange}
            selectedSubject={selectedTutorSubject}
            onSelectSubject={setSelectedTutorSubject}
            draftQuestion={draftQuestion}
            onDraftChange={setDraftQuestion}
            onSendQuestion={handleSendQuestion}
            onClearChat={handleClearChat}
            onBackHome={() => handleNavigate("home")}
            isLoading={isLoading}
            errorMessage={errorMessage}
            onRetryLast={handleRetryLast}
            remaining={remaining}
            limit={limit}
          />
        )}

        {activeView === "account" && (
          <AccountView
            user={currentUser}
            activeCourse={activeCourse}
            savedAccounts={savedAccounts}
            bookmarks={bookmarks}
            progress={progress}
            remaining={remaining}
            limit={limit}
            onBackHome={() => handleNavigate("home")}
            onCourseChange={handleCourseChange}
            onRemoveBookmark={handleRemoveBookmark}
            onToggleProgress={handleToggleProgressDoc}
            onAccountForgotten={(uid) => {
              setSavedAccounts(forgetDeviceAccount(uid));
            }}
            onOpenTutor={() => handleOpenTutor()}
          />
        )}
      </div>

      <Footer activeCourse={activeCourse} onNavigate={handleNavigate} />
      <PWAUpdateBanner />
    </div>
  );
}
