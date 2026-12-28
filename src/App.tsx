import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WifiOff } from "lucide-react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { Header, type AppView } from "./components/Header";
import { HomePage } from "./components/HomePage";
import { SubjectsListView } from "./components/SubjectsListView";
import {
  SubjectNotesView,
  type DriveNoteItem,
  type FolderCrumb,
} from "./components/SubjectNotesView";
import { AiTutorPage, type SendTutorPayload, type TutorMessage } from "./components/AiTutorPage";
import { AccountView } from "./components/AccountView";
import { Footer } from "./components/Footer";
import { PWAUpdateBanner } from "./components/PWAUpdateBanner";
import {
  CLINICAL_SUBJECTS,
  COURSE_META,
  DAILY_QUESTION_LIMIT,
  NURSING_SUBJECTS,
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

function loadChatMessagesByKey(storageKey: string): TutorMessage[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { messages?: TutorMessage[] } | TutorMessage[];
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.messages)
        ? parsed.messages
        : [];
    return list.filter(
      (m) => m && typeof m.id === "string" && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
    );
  } catch {
    return [];
  }
}

function saveChatMessagesByKey(storageKey: string, messages: TutorMessage[]): void {
  try {
    const lightweight = messages.slice(-100).map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      course: m.course,
      subject: m.subject,
      timestamp: m.timestamp,
    }));
    localStorage.setItem(
      storageKey,
      JSON.stringify({ dateKey: getNairobiDateKey(), messages: lightweight })
    );
  } catch {
    // Ignore storage errors
  }
}

function loadGuestMessages(): TutorMessage[] {
  return loadChatMessagesByKey(GUEST_HISTORY_KEY);
}

function saveGuestMessages(messages: TutorMessage[]): void {
  saveChatMessagesByKey(GUEST_HISTORY_KEY, messages);
}

function getUserChatCacheKey(uid: string): string {
  return `medlearn_chat_${uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48)}`;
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

const APP_STATE_STORAGE_KEY = "medlearn_app_state_v1";

interface PersistedAppState {
  view: AppView;
  course: CourseId;
  subjectId: string | null;
  breadcrumbs: FolderCrumb[];
  searchQuery: string;
  tutorSubject: string;
  draftQuestion: string;
  scrollPositions: Record<string, number>;
}

function getScrollKey(
  view: AppView,
  subjectId: string | null,
  breadcrumbs: FolderCrumb[]
): string {
  if (view === "subject" && subjectId) {
    const lastFolder = breadcrumbs[breadcrumbs.length - 1]?.id;
    return lastFolder ? `subject:${subjectId}:${lastFolder}` : `subject:${subjectId}`;
  }
  return view;
}

function loadPersistedAppState(): PersistedAppState | null {
  try {
    const raw = localStorage.getItem(APP_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    const validView: AppView =
      parsed.view === "home" ||
      parsed.view === "subjects" ||
      parsed.view === "subject" ||
      parsed.view === "tutor" ||
      parsed.view === "account"
        ? parsed.view
        : "home";
    const validCourse: CourseId = parsed.course === "clinical" ? "clinical" : loadInitialCourse();
    const subjectId = typeof parsed.subjectId === "string" ? parsed.subjectId : null;
    const breadcrumbs = Array.isArray(parsed.breadcrumbs)
      ? parsed.breadcrumbs.filter(
          (c): c is FolderCrumb =>
            Boolean(c) && typeof c.id === "string" && typeof c.title === "string"
        )
      : [];
    const scrollPositions: Record<string, number> = {};
    if (parsed.scrollPositions && typeof parsed.scrollPositions === "object") {
      for (const [k, v] of Object.entries(parsed.scrollPositions)) {
        if (typeof v === "number" && Number.isFinite(v) && v >= 0) {
          scrollPositions[k] = v;
        }
      }
    }
    return {
      view: validView === "subject" && !findSubjectById(subjectId) ? "subjects" : validView,
      course: validCourse,
      subjectId,
      breadcrumbs: validView === "subject" ? breadcrumbs : [],
      searchQuery: typeof parsed.searchQuery === "string" ? parsed.searchQuery : "",
      tutorSubject:
        typeof parsed.tutorSubject === "string" && parsed.tutorSubject
          ? parsed.tutorSubject
          : "All Subjects",
      draftQuestion: typeof parsed.draftQuestion === "string" ? parsed.draftQuestion : "",
      scrollPositions,
    };
  } catch {
    return null;
  }
}

function savePersistedAppState(state: PersistedAppState): void {
  try {
    localStorage.setItem(APP_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

interface AppHistoryState {
  medlearnNav: true;
  view: AppView;
  course: CourseId;
  subjectId: string | null;
  breadcrumbs: FolderCrumb[];
  depth: number;
  returnToHome?: boolean;
  modal?: string;
}

const ALL_SUBJECTS: StudySubject[] = [...NURSING_SUBJECTS, ...CLINICAL_SUBJECTS];

function findSubjectById(subjectId: string | null): StudySubject | null {
  if (!subjectId) return null;
  return ALL_SUBJECTS.find((s) => s.id === subjectId) ?? null;
}

function getBaseUrl(): string {
  return `${window.location.pathname}${window.location.search}`;
}

function getUrlForView(view: AppView, subjectId: string | null): string {
  const base = getBaseUrl();
  if (view === "subjects") return `${base}#subjects`;
  if (view === "tutor") return `${base}#tutor`;
  if (view === "account") return `${base}#account`;
  if (view === "subject" && subjectId) return `${base}#notes/${encodeURIComponent(subjectId)}`;
  return base;
}

function parseInitialHash(): { view: AppView; subject: StudySubject | null } | null {
  const hash = window.location.hash;
  if (hash === "#subjects") return { view: "subjects", subject: null };
  if (hash === "#tutor") return { view: "tutor", subject: null };
  if (hash === "#account") return { view: "account", subject: null };
  if (hash.startsWith("#notes/")) {
    const id = decodeURIComponent(hash.slice("#notes/".length));
    const match = findSubjectById(id);
    if (match) return { view: "subject", subject: match };
    return { view: "subjects", subject: null };
  }
  return null;
}

function isAppHistoryState(raw: unknown): raw is AppHistoryState {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  return (
    obj.medlearnNav === true &&
    (obj.view === "home" ||
      obj.view === "subjects" ||
      obj.view === "subject" ||
      obj.view === "tutor" ||
      obj.view === "account")
  );
}

export default function App() {
  const initialPersistedRef = useRef<PersistedAppState | null | undefined>(undefined);
  if (initialPersistedRef.current === undefined) {
    initialPersistedRef.current = loadPersistedAppState();
  }
  const initialPersisted = initialPersistedRef.current;

  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [savedAccounts, setSavedAccounts] = useState<SavedDeviceAccount[]>(() =>
    loadSavedDeviceAccounts()
  );

  const [bookmarks, setBookmarks] = useState<BookmarkDoc[]>([]);
  const [progress, setProgress] = useState<ProgressDoc[]>([]);

  const [activeView, setActiveView] = useState<AppView>(
    () => initialPersisted?.view ?? "home"
  );
  const [activeCourse, setActiveCourse] = useState<CourseId>(
    () => initialPersisted?.course ?? loadInitialCourse()
  );
  const [activeSubject, setActiveSubject] = useState<StudySubject | null>(() =>
    initialPersisted?.view === "subject" ? findSubjectById(initialPersisted.subjectId) : null
  );
  const [subjectBreadcrumbs, setSubjectBreadcrumbs] = useState<FolderCrumb[]>(
    () => (initialPersisted?.view === "subject" ? initialPersisted.breadcrumbs : [])
  );
  const [searchQuery, setSearchQuery] = useState(() => initialPersisted?.searchQuery ?? "");
  const [selectedTutorSubject, setSelectedTutorSubject] = useState(
    () => initialPersisted?.tutorSubject ?? "All Subjects"
  );
  const [draftQuestion, setDraftQuestion] = useState(
    () => initialPersisted?.draftQuestion ?? ""
  );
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

      // Warm-restore this user's cached AI Tutor chat immediately while Firestore loads
      const cachedChat = loadChatMessagesByKey(getUserChatCacheKey(user.uid));
      if (cachedChat.length > 0) {
        setMessages(cachedChat);
      }

      const today = getNairobiDateKey();
      try {
        const [profile, bmList, progList, usedToday, chatHistory] = await Promise.all([
          ensureUserProfile(user, loadInitialCourse()),
          loadUserBookmarks(user.uid),
          loadUserProgress(user.uid),
          loadUserDailyUsage(user.uid, today),
          loadUserTutorHistory(user.uid),
        ]);
        // Only apply profile course if the user has no freshly resumed persisted view
        if (!initialPersistedRef.current?.course) {
          setActiveCourse(profile.course);
        }
        setBookmarks(bmList);
        setProgress(progList);
        setRemaining(Math.max(0, DAILY_QUESTION_LIMIT - usedToday));
        setLimit(DAILY_QUESTION_LIMIT);
        if (chatHistory.length > 0 || cachedChat.length === 0) {
          setMessages(chatHistory);
          saveChatMessagesByKey(getUserChatCacheKey(user.uid), chatHistory);
        }
      } catch (err) {
        console.error("Failed to load student data:", err);
      }
    });

    return () => unsubscribe();
  }, [syncGuestQuotaFromServer]);

  // Persist AI Tutor messages reliably for both guests and signed-in users
  useEffect(() => {
    if (!authReady) return;
    if (currentUser) {
      saveChatMessagesByKey(getUserChatCacheKey(currentUser.uid), messages);
    } else {
      saveGuestMessages(messages);
    }
  }, [messages, authReady, currentUser]);

  const scrollPositionsRef = useRef<Record<string, number>>(
    initialPersisted?.scrollPositions ?? {}
  );
  const currentScrollKeyRef = useRef<string>(
    getScrollKey(activeView, activeSubject?.id ?? null, subjectBreadcrumbs)
  );
  const historyDepthRef = useRef(0);
  const lastHistoryStateRef = useRef<AppHistoryState>({
    medlearnNav: true,
    view: activeView,
    course: activeCourse,
    subjectId: activeSubject?.id ?? null,
    breadcrumbs: subjectBreadcrumbs,
    depth: 0,
  });
  const pendingScrollToSubjectsRef = useRef(false);

  const persistCurrentStateSnapshot = useCallback(
    (overrides?: Partial<PersistedAppState>) => {
      const next: PersistedAppState = {
        view: overrides?.view ?? activeView,
        course: overrides?.course ?? activeCourse,
        subjectId:
          overrides?.subjectId !== undefined ? overrides.subjectId : activeSubject?.id ?? null,
        breadcrumbs: overrides?.breadcrumbs ?? subjectBreadcrumbs,
        searchQuery: overrides?.searchQuery ?? searchQuery,
        tutorSubject: overrides?.tutorSubject ?? selectedTutorSubject,
        draftQuestion: overrides?.draftQuestion ?? draftQuestion,
        scrollPositions: overrides?.scrollPositions ?? scrollPositionsRef.current,
      };
      savePersistedAppState(next);
    },
    [
      activeView,
      activeCourse,
      activeSubject,
      subjectBreadcrumbs,
      searchQuery,
      selectedTutorSubject,
      draftQuestion,
    ]
  );

  // Save state whenever view/course/subject/search/tutor inputs change
  useEffect(() => {
    currentScrollKeyRef.current = getScrollKey(
      activeView,
      activeSubject?.id ?? null,
      subjectBreadcrumbs
    );
    persistCurrentStateSnapshot();
  }, [
    activeView,
    activeCourse,
    activeSubject,
    subjectBreadcrumbs,
    searchQuery,
    selectedTutorSubject,
    draftQuestion,
    persistCurrentStateSnapshot,
  ]);

  // Save scroll position on scroll (throttled), pagehide, and backgrounding
  useEffect(() => {
    let timer: number | null = null;
    const captureScroll = () => {
      const key = currentScrollKeyRef.current;
      scrollPositionsRef.current[key] = Math.max(0, Math.round(window.scrollY));
      persistCurrentStateSnapshot();
    };

    const handleScroll = () => {
      if (timer !== null) return;
      timer = window.setTimeout(() => {
        timer = null;
        captureScroll();
      }, 160);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        captureScroll();
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("pagehide", captureScroll);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("pagehide", captureScroll);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [persistCurrentStateSnapshot]);

  const scrollToViewTarget = useCallback(
    (
      view: AppView,
      subjectId: string | null,
      breadcrumbs: FolderCrumb[],
      options?: { scrollToSubjects?: boolean; restoreScroll?: boolean }
    ) => {
      if (view === "home" && options?.scrollToSubjects) {
        window.setTimeout(() => {
          const el = document.getElementById("subjects");
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 60);
        return;
      }
      if (options?.restoreScroll) {
        const key = getScrollKey(view, subjectId, breadcrumbs);
        const savedY = scrollPositionsRef.current[key] ?? 0;
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: savedY, behavior: "auto" });
        });
        window.setTimeout(() => {
          window.scrollTo({ top: savedY, behavior: "auto" });
        }, 120);
        return;
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    []
  );

  const applyViewState = useCallback(
    (
      state: AppHistoryState,
      options?: { scrollToSubjects?: boolean; restoreScroll?: boolean }
    ) => {
      setActiveCourse(state.course);
      let nextSubjectId: string | null = null;
      let nextBreadcrumbs: FolderCrumb[] = [];
      let nextView: AppView = state.view;

      if (state.view === "subject") {
        const subject = findSubjectById(state.subjectId);
        if (subject) {
          setActiveSubject(subject);
          nextSubjectId = subject.id;
          nextBreadcrumbs = Array.isArray(state.breadcrumbs) ? state.breadcrumbs : [];
          setSubjectBreadcrumbs(nextBreadcrumbs);
          setActiveView("subject");
        } else {
          setActiveSubject(null);
          setSubjectBreadcrumbs([]);
          nextView = "subjects";
          setActiveView("subjects");
        }
      } else {
        setActiveSubject(null);
        setSubjectBreadcrumbs([]);
        setActiveView(state.view);
      }
      currentScrollKeyRef.current = getScrollKey(nextView, nextSubjectId, nextBreadcrumbs);
      historyDepthRef.current = typeof state.depth === "number" ? Math.max(0, state.depth) : 0;
      lastHistoryStateRef.current = { ...state, view: nextView, subjectId: nextSubjectId, breadcrumbs: nextBreadcrumbs };
      scrollToViewTarget(nextView, nextSubjectId, nextBreadcrumbs, options);
    },
    [scrollToViewTarget]
  );

  // Initialize browser history stack from saved state (or hash) so Back works identically after resume
  useEffect(() => {
    const saved = initialPersistedRef.current;
    const initialCourse = saved?.course ?? loadInitialCourse();
    const rootState: AppHistoryState = {
      medlearnNav: true,
      view: "home",
      course: initialCourse,
      subjectId: null,
      breadcrumbs: [],
      depth: 0,
    };

    const existing = window.history.state;
    const parsedHash = parseInitialHash();

    const buildStackForTarget = (
      view: AppView,
      course: CourseId,
      subject: StudySubject | null,
      breadcrumbs: FolderCrumb[],
      restoreScroll: boolean
    ) => {
      window.history.replaceState(rootState, "", getBaseUrl());

      if (view === "home") {
        applyViewState(rootState, { restoreScroll });
        return;
      }

      if (view === "subject" && subject) {
        const subjectsState: AppHistoryState = {
          medlearnNav: true,
          view: "subjects",
          course: subject.course,
          subjectId: null,
          breadcrumbs: [],
          depth: 1,
        };
        window.history.pushState(subjectsState, "", getUrlForView("subjects", null));

        const subjectRootState: AppHistoryState = {
          medlearnNav: true,
          view: "subject",
          course: subject.course,
          subjectId: subject.id,
          breadcrumbs: [],
          depth: 2,
        };
        window.history.pushState(subjectRootState, "", getUrlForView("subject", subject.id));

        let finalState = subjectRootState;
        for (let i = 0; i < breadcrumbs.length; i++) {
          finalState = {
            medlearnNav: true,
            view: "subject",
            course: subject.course,
            subjectId: subject.id,
            breadcrumbs: breadcrumbs.slice(0, i + 1),
            depth: 3 + i,
          };
          window.history.pushState(finalState, "", getUrlForView("subject", subject.id));
        }
        applyViewState(finalState, { restoreScroll });
        return;
      }

      const innerState: AppHistoryState = {
        medlearnNav: true,
        view,
        course,
        subjectId: null,
        breadcrumbs: [],
        depth: 1,
      };
      window.history.pushState(innerState, "", getUrlForView(view, null));
      applyViewState(innerState, { restoreScroll });
    };

    if (isAppHistoryState(existing)) {
      applyViewState(existing, { restoreScroll: true });
    } else if (parsedHash) {
      buildStackForTarget(
        parsedHash.view,
        parsedHash.subject?.course ?? initialCourse,
        parsedHash.subject,
        [],
        true
      );
    } else if (saved && saved.view !== "home") {
      buildStackForTarget(
        saved.view,
        saved.course,
        saved.view === "subject" ? findSubjectById(saved.subjectId) : null,
        saved.breadcrumbs,
        true
      );
    } else {
      window.history.replaceState(rootState, "", getBaseUrl());
      applyViewState(rootState, { restoreScroll: true });
    }

    const handlePopState = (event: PopStateEvent) => {
      // Save scroll of the page we're leaving before swapping view
      scrollPositionsRef.current[currentScrollKeyRef.current] = Math.max(
        0,
        Math.round(window.scrollY)
      );

      const prevState = lastHistoryStateRef.current;
      const rawNext = event.state;

      // Closing a modal pushed directly by a child component
      if (prevState.modal) {
        if (isAppHistoryState(rawNext)) {
          historyDepthRef.current = Math.max(0, rawNext.depth);
          lastHistoryStateRef.current = rawNext;
        }
        return;
      }

      if (!isAppHistoryState(rawNext)) {
        const shouldScroll = pendingScrollToSubjectsRef.current;
        pendingScrollToSubjectsRef.current = false;
        applyViewState(
          {
            medlearnNav: true,
            view: "home",
            course: loadInitialCourse(),
            subjectId: null,
            breadcrumbs: [],
            depth: 0,
          },
          { scrollToSubjects: shouldScroll, restoreScroll: !shouldScroll }
        );
        return;
      }

      // When pressing Back from an inner tab opened from deep inside folders, jump straight to Home
      // (check rawNext.depth < prevState.depth so closing a child modal on the same tab never unwinds)
      if (prevState.returnToHome && rawNext.depth > 0 && rawNext.depth < prevState.depth) {
        window.history.go(-rawNext.depth);
        return;
      }

      // Closing a modal on the exact same view — keep scroll position untouched
      if (
        rawNext.view === prevState.view &&
        rawNext.subjectId === prevState.subjectId &&
        (rawNext.breadcrumbs?.length ?? 0) === (prevState.breadcrumbs?.length ?? 0)
      ) {
        historyDepthRef.current = Math.max(0, rawNext.depth);
        lastHistoryStateRef.current = rawNext;
        return;
      }

      const shouldScroll =
        rawNext.view === "home" && pendingScrollToSubjectsRef.current;
      if (rawNext.view === "home") {
        pendingScrollToSubjectsRef.current = false;
      }
      applyViewState(rawNext, {
        scrollToSubjects: shouldScroll,
        restoreScroll: !shouldScroll,
      });
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [applyViewState]);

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

  const navigateToTopInner = useCallback(
    (view: "subjects" | "tutor" | "account", course: CourseId) => {
      // Save current page scroll before moving
      scrollPositionsRef.current[currentScrollKeyRef.current] = Math.max(
        0,
        Math.round(window.scrollY)
      );

      const current =
        (window.history.state as AppHistoryState | null) ?? lastHistoryStateRef.current;
      const currentDepth =
        isAppHistoryState(current) && typeof current.depth === "number"
          ? Math.max(0, current.depth)
          : historyDepthRef.current;

      // If tapping Subjects while inside a subject/folder, pop cleanly back to Subjects(1) so next Back goes to Home(0)
      if (view === "subjects" && activeView === "subject" && currentDepth >= 2) {
        window.history.go(-(currentDepth - 1));
        return;
      }

      const isOnHome = currentDepth === 0 || activeView === "home";
      const nextDepth = isOnHome ? 1 : currentDepth;
      const returnToHome = !isOnHome && currentDepth > 1;

      const nextState: AppHistoryState = {
        medlearnNav: true,
        view,
        course,
        subjectId: null,
        breadcrumbs: [],
        depth: nextDepth,
        returnToHome,
      };
      const nextUrl = getUrlForView(view, null);

      if (isOnHome) {
        window.history.pushState(nextState, "", nextUrl);
      } else {
        window.history.replaceState(nextState, "", nextUrl);
      }
      applyViewState(nextState, { restoreScroll: false });
    },
    [activeView, applyViewState]
  );

  const handleNavigate = (view: AppView, scrollToSubjects?: boolean) => {
    scrollPositionsRef.current[currentScrollKeyRef.current] = Math.max(
      0,
      Math.round(window.scrollY)
    );

    if (view === "home") {
      const currentDepth =
        isAppHistoryState(window.history.state) &&
        typeof window.history.state.depth === "number"
          ? Math.max(0, window.history.state.depth)
          : historyDepthRef.current;

      if (currentDepth > 0) {
        pendingScrollToSubjectsRef.current = Boolean(scrollToSubjects);
        window.history.go(-currentDepth);
      } else {
        applyViewState(
          {
            medlearnNav: true,
            view: "home",
            course: activeCourse,
            subjectId: null,
            breadcrumbs: [],
            depth: 0,
          },
          { scrollToSubjects, restoreScroll: false }
        );
      }
      return;
    }

    if (view === "subject") {
      if (activeSubject) {
        navigateToTopInner("subjects", activeCourse);
      } else {
        navigateToTopInner("subjects", activeCourse);
      }
      return;
    }

    navigateToTopInner(view, activeCourse);
  };

  // Always place Subjects (depth 1) beneath Subject (depth 2) so Back goes Subject -> Subjects -> Home
  const handleSelectSubject = (subject: StudySubject) => {
    scrollPositionsRef.current[currentScrollKeyRef.current] = Math.max(
      0,
      Math.round(window.scrollY)
    );
    handleCourseChange(subject.course);

    const subjectState: AppHistoryState = {
      medlearnNav: true,
      view: "subject",
      course: subject.course,
      subjectId: subject.id,
      breadcrumbs: [],
      depth: 2,
      returnToHome: false,
    };

    if (activeView === "subjects" && historyDepthRef.current === 1) {
      window.history.pushState(subjectState, "", getUrlForView("subject", subject.id));
      applyViewState(subjectState, { restoreScroll: false });
      return;
    }

    const subjectsState: AppHistoryState = {
      medlearnNav: true,
      view: "subjects",
      course: subject.course,
      subjectId: null,
      breadcrumbs: [],
      depth: 1,
      returnToHome: false,
    };

    if (historyDepthRef.current === 0 || activeView === "home") {
      window.history.pushState(subjectsState, "", getUrlForView("subjects", null));
      window.history.pushState(subjectState, "", getUrlForView("subject", subject.id));
    } else {
      window.history.replaceState(subjectsState, "", getUrlForView("subjects", null));
      window.history.pushState(subjectState, "", getUrlForView("subject", subject.id));
    }
    applyViewState(subjectState, { restoreScroll: false });
  };

  const handleBackFromSubject = () => {
    const stepsToSubjects = 1 + subjectBreadcrumbs.length;
    if (historyDepthRef.current >= 2 && historyDepthRef.current > stepsToSubjects - 1) {
      window.history.go(-stepsToSubjects);
    } else {
      navigateToTopInner("subjects", activeCourse);
    }
  };

  const handleOpenFolder = (crumb: FolderCrumb) => {
    if (!activeSubject) return;
    scrollPositionsRef.current[currentScrollKeyRef.current] = Math.max(
      0,
      Math.round(window.scrollY)
    );
    const nextBreadcrumbs = [...subjectBreadcrumbs, crumb];
    const nextDepth = historyDepthRef.current + 1;
    const nextState: AppHistoryState = {
      medlearnNav: true,
      view: "subject",
      course: activeSubject.course,
      subjectId: activeSubject.id,
      breadcrumbs: nextBreadcrumbs,
      depth: nextDepth,
      returnToHome: false,
    };
    window.history.pushState(nextState, "", getUrlForView("subject", activeSubject.id));
    applyViewState(nextState, { restoreScroll: false });
  };

  const handleSelectBreadcrumb = (nextBreadcrumbs: FolderCrumb[]) => {
    if (!activeSubject) return;
    const diff = subjectBreadcrumbs.length - nextBreadcrumbs.length;
    if (diff > 0 && historyDepthRef.current >= 2 + nextBreadcrumbs.length) {
      window.history.go(-diff);
      return;
    }
    const nextState: AppHistoryState = {
      medlearnNav: true,
      view: "subject",
      course: activeSubject.course,
      subjectId: activeSubject.id,
      breadcrumbs: nextBreadcrumbs,
      depth: Math.max(2, 2 + nextBreadcrumbs.length),
      returnToHome: false,
    };
    window.history.replaceState(nextState, "", getUrlForView("subject", activeSubject.id));
    applyViewState(nextState, { restoreScroll: false });
  };

  const handleOpenTutor = (
    courseLabel?: string,
    subjectName?: string,
    starterQuestion?: string
  ) => {
    let nextCourse: CourseId = activeCourse;
    if (courseLabel === "Clinical Medicine") {
      nextCourse = "clinical";
      handleCourseChange("clinical");
    } else if (courseLabel === "Nursing") {
      nextCourse = "nursing";
      handleCourseChange("nursing");
    }
    if (subjectName) {
      setSelectedTutorSubject(subjectName);
    }
    if (starterQuestion) {
      setDraftQuestion(starterQuestion);
    }
    navigateToTopInner("tutor", nextCourse);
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

        {activeView === "subjects" && (
          <SubjectsListView
            activeCourse={activeCourse}
            onCourseChange={handleCourseChange}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectSubject={handleSelectSubject}
            onOpenTutor={handleOpenTutor}
            onBackHome={() => handleNavigate("home")}
          />
        )}

        {activeView === "subject" && activeSubject && (
          <SubjectNotesView
            subject={activeSubject}
            breadcrumbs={subjectBreadcrumbs}
            onOpenFolder={handleOpenFolder}
            onSelectBreadcrumb={handleSelectBreadcrumb}
            bookmarkedIds={bookmarkedIds}
            completedIds={completedIds}
            onToggleBookmark={(item, sub) => void handleToggleBookmark(item, sub)}
            onToggleCompleted={(item, sub) => void handleToggleCompleted(item, sub)}
            onBack={handleBackFromSubject}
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
