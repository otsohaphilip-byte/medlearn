import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  LogOut,
  RefreshCw,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth, googleProvider } from "../lib/firebase";
import {
  deleteAllUserData,
  forgetDeviceAccount,
  type BookmarkDoc,
  type ProgressDoc,
  type SavedDeviceAccount,
} from "../lib/userData";
import type { CourseId } from "../data/subjects";

interface AccountViewProps {
  user: User | null;
  activeCourse: CourseId;
  savedAccounts: SavedDeviceAccount[];
  bookmarks: BookmarkDoc[];
  progress: ProgressDoc[];
  remaining: number;
  limit: number;
  onBackHome: () => void;
  onCourseChange: (course: CourseId) => void;
  onRemoveBookmark: (noteId: string) => Promise<void>;
  onToggleProgress: (item: ProgressDoc) => Promise<void>;
  onAccountForgotten: (uid: string) => void;
  onOpenTutor: () => void;
}

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || "";
  switch (code) {
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Email or password is incorrect. Please check and try again.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/weak-password":
      return "Please choose a password of at least 6 characters.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in needs to be enabled in Firebase Console (Authentication → Sign-in method). You can use Google Sign-In right now.";
    case "auth/popup-closed-by-user":
      return "Sign-in popup was closed before finishing.";
    case "auth/requires-recent-login":
      return "For security, please confirm your sign-in before deleting your account.";
    case "auth/network-request-failed":
      return "Network error. Please check your connection and try again.";
    default:
      return err instanceof Error
        ? err.message
        : "Something went wrong. Please try again.";
  }
}

export const AccountView: React.FC<AccountViewProps> = ({
  user,
  activeCourse,
  savedAccounts,
  bookmarks,
  progress,
  remaining,
  limit,
  onBackHome,
  onCourseChange,
  onRemoveBookmark,
  onToggleProgress,
  onAccountForgotten,
  onOpenTutor,
}) => {
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [reauthPassword, setReauthPassword] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const handlePop = (event: PopStateEvent) => {
      const state = event.state as { modal?: string } | null;
      if (state?.modal !== "delete-account") {
        setShowDeleteModal(false);
      }
    };
    window.addEventListener("popstate", handlePop);
    return () => window.removeEventListener("popstate", handlePop);
  }, []);

  const openDeleteModal = () => {
    setDeleteError(null);
    setShowDeleteModal(true);
    const current = (window.history.state as Record<string, unknown> | null) ?? {};
    if (current.modal !== "delete-account") {
      const nextDepth = typeof current.depth === "number" ? current.depth + 1 : 2;
      window.history.pushState(
        { ...current, modal: "delete-account", depth: nextDepth },
        ""
      );
    }
  };

  const closeDeleteModal = (fromCompletedDelete = false) => {
    setShowDeleteModal(false);
    const current = (window.history.state as Record<string, unknown> | null) ?? {};
    if (current.modal === "delete-account") {
      if (fromCompletedDelete) {
        const rest = { ...current };
        delete rest.modal;
        const prevDepth = typeof current.depth === "number" ? Math.max(1, current.depth - 1) : 1;
        window.history.replaceState({ ...rest, depth: prevDepth }, "");
      } else {
        window.history.back();
      }
    }
  };

  const isPasswordProvider = Boolean(
    user?.providerData.some((p) => p.providerId === "password")
  );
  const completedItems = progress.filter((p) => p.completed);

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setNotice("Signed in successfully.");
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter both your email and password.");
      return;
    }
    setBusy(true);
    try {
      if (authMode === "signup") {
        const cred = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        if (fullName.trim()) {
          await updateProfile(cred.user, {
            displayName: fullName.trim().slice(0, 120),
          });
        }
        await sendEmailVerification(cred.user).catch(() => {});
        setNotice("Account created! Check your inbox for a verification link.");
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
        setNotice("Welcome back!");
      }
      setPassword("");
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signOut(auth);
      setNotice("Signed out. Your saved accounts remain ready on this phone.");
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAccount = async (target?: SavedDeviceAccount) => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (!target || target.provider === "google") {
        if (user) {
          await signOut(auth);
        }
        await signInWithPopup(auth, googleProvider);
        setNotice("Switched account.");
      } else {
        if (user) {
          await signOut(auth);
        }
        setAuthMode("signin");
        setEmail(target.email);
        setPassword("");
        setNotice(`Enter password for ${target.email} to switch.`);
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      // Re-authenticate first if needed
      if (isPasswordProvider && reauthPassword) {
        const cred = EmailAuthProvider.credential(user.email || "", reauthPassword);
        await reauthenticateWithCredential(user, cred);
      }

      const uid = user.uid;
      await deleteAllUserData(uid);
      await deleteUser(user);
      forgetDeviceAccount(uid);
      onAccountForgotten(uid);
      closeDeleteModal(true);
      setReauthPassword("");
      setNotice("Your account and saved study data have been deleted.");
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/requires-recent-login" && !isPasswordProvider) {
        try {
          await reauthenticateWithPopup(user, googleProvider);
          const uid = user.uid;
          await deleteAllUserData(uid);
          await deleteUser(user);
          forgetDeviceAccount(uid);
          onAccountForgotten(uid);
          closeDeleteModal(true);
          setNotice("Your account and saved study data have been deleted.");
          return;
        } catch (retryErr) {
          setDeleteError(formatAuthError(retryErr));
          return;
        }
      }
      setDeleteError(formatAuthError(err));
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-12">
      <div className="pb-6 border-b border-[#d8e7df]">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4b675b] hover:text-[#0a5f41] mb-2.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Home</span>
        </button>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#10251c] tracking-tight">
          {user ? "Student Account" : "Sign in to MediStudy KE"}
        </h1>
        <p className="mt-1.5 text-[15px] text-[#4b675b] max-w-2xl">
          {user
            ? "Each account keeps its own bookmarks, study progress, AI tutor history, and 200 daily questions."
            : "Use multiple emails or Gmail accounts on the same phone—every account keeps its own progress, bookmarks, and 200 AI questions/day."}
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="mt-5 rounded-xl bg-[#edf8f2] border border-[#b9d4c6] px-4 py-3 text-sm text-[#0a5f41]"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl bg-[#fef7ec] border border-[#f2d3a2] px-4 py-3 text-sm text-[#7c4608]"
        >
          {error}
        </div>
      )}

      {!user ? (
        <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Sign in / Sign up form */}
          <section className="lg:col-span-7 bg-white border border-[#d8e7df] rounded-2xl p-6 space-y-5">
            <div className="inline-flex p-1 bg-[#e8f2ec] rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signin");
                  setError(null);
                }}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer min-h-[40px] ${
                  authMode === "signin"
                    ? "bg-white text-[#0a5f41] shadow-sm"
                    : "text-[#4b675b] hover:text-[#152a21]"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("signup");
                  setError(null);
                }}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer min-h-[40px] ${
                  authMode === "signup"
                    ? "bg-white text-[#0a5f41] shadow-sm"
                    : "text-[#4b675b] hover:text-[#152a21]"
                }`}
              >
                Sign up
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogleSignIn()}
              className="w-full h-12 px-4 rounded-xl bg-[#0e7a53] hover:bg-[#0a5f41] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <UserCheck className="w-4 h-4" aria-hidden="true" />
              <span>Continue with Google / Gmail</span>
            </button>

            <div className="flex items-center gap-3 text-xs text-[#668075]">
              <span className="flex-1 h-px bg-[#d8e7df]" />
              <span>or use email &amp; password</span>
              <span className="flex-1 h-px bg-[#d8e7df]" />
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-4">
              {authMode === "signup" && (
                <div>
                  <label
                    htmlFor="acc-name"
                    className="block text-xs font-medium text-[#355447] mb-1.5"
                  >
                    Full name
                  </label>
                  <input
                    id="acc-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Faith Wanjiku"
                    maxLength={120}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#b9d4c6] bg-white text-sm text-[#152a21] focus:outline-none focus:border-[#0e7a53] focus:ring-2 focus:ring-[#0e7a53]/15"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="acc-email"
                  className="block text-xs font-medium text-[#355447] mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="acc-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@gmail.com"
                  maxLength={200}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#b9d4c6] bg-white text-sm text-[#152a21] focus:outline-none focus:border-[#0e7a53] focus:ring-2 focus:ring-[#0e7a53]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="acc-password"
                  className="block text-xs font-medium text-[#355447] mb-1.5"
                >
                  Password
                </label>
                <input
                  id="acc-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#b9d4c6] bg-white text-sm text-[#152a21] focus:outline-none focus:border-[#0e7a53] focus:ring-2 focus:ring-[#0e7a53]/15"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full h-11 rounded-xl bg-white border border-[#0e7a53] text-[#0a5f41] hover:bg-[#edf8f2] text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>{authMode === "signup" ? "Create Account" : "Sign In"}</span>
              </button>
            </form>
          </section>

          {/* Saved accounts on this phone */}
          <aside className="lg:col-span-5 bg-white border border-[#d8e7df] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#10251c]">
              Accounts on this phone
            </h2>
            {savedAccounts.length === 0 ? (
              <p className="text-sm text-[#4b675b] leading-relaxed">
                When you sign in with different Gmail or email accounts on this
                device, they will appear here for one-tap switching.
              </p>
            ) : (
              <div className="space-y-2.5">
                {savedAccounts.map((acc) => (
                  <div
                    key={acc.uid}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#d8e7df] bg-[#f8fcfa]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#10251c] truncate">
                        {acc.displayName}
                      </p>
                      <p className="text-xs text-[#668075] truncate">
                        {acc.email} · {acc.provider === "google" ? "Google" : "Email"}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSwitchAccount(acc)}
                      className="px-3 py-1.5 rounded-lg bg-[#0e7a53] hover:bg-[#0a5f41] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      Use
                    </button>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="mt-7 space-y-7">
          {/* Active Profile Card + Quota */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white border border-[#d8e7df] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#0e7a53]">Signed in</p>
                  <h2 className="font-display text-2xl font-bold text-[#10251c] truncate mt-0.5">
                    {user.displayName || user.email?.split("@")[0] || "KMTC Student"}
                  </h2>
                  <p className="text-sm text-[#4b675b] truncate">{user.email}</p>
                </div>
                <div className="inline-flex p-1 bg-[#e8f2ec] rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => onCourseChange("nursing")}
                    className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                      activeCourse === "nursing"
                        ? "bg-white text-[#0a5f41]"
                        : "text-[#4b675b]"
                    }`}
                  >
                    Nursing
                  </button>
                  <button
                    type="button"
                    onClick={() => onCourseChange("clinical")}
                    className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                      activeCourse === "clinical"
                        ? "bg-white text-[#0a5f41]"
                        : "text-[#4b675b]"
                    }`}
                  >
                    Clinical
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSwitchAccount()}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#edf8f2] border border-[#b9d4c6] hover:border-[#0e7a53] text-[#0a5f41] text-sm font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>Switch Account</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-white border border-[#d8e7df] hover:border-[#0e7a53] text-[#152a21] text-sm font-medium cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#d8e7df] rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#4b675b]">
                  AI Tutor quota today
                </p>
                <p className="font-mono-nums text-3xl font-semibold text-[#0a5f41] mt-1">
                  {remaining} / {limit}
                </p>
                <p className="text-xs text-[#668075] mt-1">
                  Resets daily at midnight (EAT) · Saved to your account
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#e5f0ea]">
                <div>
                  <p className="font-mono-nums text-xl font-semibold text-[#10251c]">
                    {bookmarks.length}
                  </p>
                  <p className="text-xs text-[#668075]">Bookmarks</p>
                </div>
                <div>
                  <p className="font-mono-nums text-xl font-semibold text-[#10251c]">
                    {completedItems.length}
                  </p>
                  <p className="text-xs text-[#668075]">Notes studied</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenTutor}
                className="w-full h-10 rounded-xl bg-[#0e7a53] hover:bg-[#0a5f41] text-white text-sm font-semibold cursor-pointer"
              >
                Open AI Tutor
              </button>
            </div>
          </section>

          {/* Bookmarks */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-[#d8e7df] pb-2">
              <h2 className="font-display text-xl font-bold text-[#10251c]">
                Bookmarked Notes
              </h2>
              <span className="font-mono-nums text-xs text-[#668075]">
                {bookmarks.length} saved
              </span>
            </div>
            {bookmarks.length === 0 ? (
              <p className="text-sm text-[#4b675b] py-3">
                Tap the bookmark icon on any note inside Nursing or Clinical
                Medicine to save it to this account.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {bookmarks.map((bm) => (
                  <div
                    key={bm.noteId}
                    className="bg-white border border-[#d8e7df] rounded-xl p-4 flex items-center justify-between gap-3"
                  >
                    <a
                      href={bm.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-w-0 flex-1 group"
                    >
                      <p className="text-sm font-semibold text-[#10251c] group-hover:text-[#0a5f41] truncate">
                        {bm.title.replace(/\.(pdf|pptx?|docx?)$/i, "")}
                      </p>
                      <p className="text-xs text-[#668075] mt-0.5 truncate">
                        {bm.subjectName} · {bm.system} · {bm.ext}
                      </p>
                    </a>
                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={bm.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Open note in Drive"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#0e7a53] hover:bg-[#edf8f2]"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => void onRemoveBookmark(bm.noteId)}
                        aria-label="Remove bookmark"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#668075] hover:bg-[#f1f5f3] hover:text-[#152a21] cursor-pointer"
                      >
                        <Bookmark className="w-4 h-4 fill-current text-[#0e7a53]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Study Progress */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-[#d8e7df] pb-2">
              <h2 className="font-display text-xl font-bold text-[#10251c]">
                Completed Study Progress
              </h2>
              <span className="font-mono-nums text-xs text-[#668075]">
                {completedItems.length} completed
              </span>
            </div>
            {completedItems.length === 0 ? (
              <p className="text-sm text-[#4b675b] py-3">
                Mark notes as studied inside any subject to track your revision
                progress privately for this account.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {completedItems.map((item) => (
                  <div
                    key={item.noteId}
                    className="bg-white border border-[#d8e7df] rounded-xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#10251c] truncate">
                        {item.title.replace(/\.(pdf|pptx?|docx?)$/i, "")}
                      </p>
                      <p className="text-xs text-[#668075] truncate">
                        {item.course === "clinical" ? "Clinical Med" : "Nursing"} ·{" "}
                        {item.system}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void onToggleProgress({ ...item, completed: false })
                      }
                      aria-label="Mark as not studied"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#0e7a53] hover:bg-[#edf8f2] cursor-pointer"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Saved accounts on this phone */}
          {savedAccounts.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-baseline justify-between border-b border-[#d8e7df] pb-2">
                <h2 className="font-display text-xl font-bold text-[#10251c]">
                  Accounts on This Phone
                </h2>
                <button
                  type="button"
                  onClick={() => void handleSwitchAccount()}
                  className="text-xs font-semibold text-[#0e7a53] hover:text-[#0a5f41] cursor-pointer"
                >
                  + Add another account
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedAccounts.map((acc) => {
                  const isCurrent = acc.uid === user.uid;
                  return (
                    <div
                      key={acc.uid}
                      className={`rounded-xl border p-4 flex items-center justify-between gap-3 ${
                        isCurrent
                          ? "bg-[#edf8f2] border-[#0e7a53]"
                          : "bg-white border-[#d8e7df]"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#10251c] truncate">
                          {acc.displayName}
                        </p>
                        <p className="text-xs text-[#668075] truncate">
                          {acc.email} · {isCurrent ? "Active now" : acc.provider === "google" ? "Google" : "Email"}
                        </p>
                      </div>
                      {!isCurrent && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSwitchAccount(acc)}
                          className="px-3 py-1.5 rounded-lg bg-[#0e7a53] hover:bg-[#0a5f41] text-white text-xs font-semibold shrink-0 cursor-pointer"
                        >
                          Switch
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Danger Zone: Delete Account */}
          <section className="pt-6 border-t border-[#d8e7df] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#10251c]">
                Delete account
              </h2>
              <p className="text-sm text-[#4b675b]">
                Permanently remove your account, saved bookmarks, study progress,
                and AI tutor history.
              </p>
            </div>
            <button
              type="button"
              onClick={openDeleteModal}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl border border-[#e3b5b5] bg-white hover:bg-[#fdf2f2] text-[#a61b1b] text-sm font-semibold shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Delete Account</span>
            </button>
          </section>
        </div>
      )}

      {/* Confirmation modal for Delete Account */}
      {showDeleteModal && user && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          onClick={() => closeDeleteModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#d8e7df] p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3
                id="delete-account-title"
                className="font-display text-lg font-bold text-[#10251c]"
              >
                Delete your account?
              </h3>
              <button
                type="button"
                aria-label="Cancel"
                onClick={() => closeDeleteModal(false)}
                className="p-1 text-[#668075] hover:text-[#152a21] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#4b675b] leading-relaxed">
              This permanently deletes <strong>{user.email}</strong> along with all
              bookmarks, progress, and tutor chats. Other accounts saved on this
              phone are not affected.
            </p>
            {isPasswordProvider && (
              <div>
                <label
                  htmlFor="confirm-del-pw"
                  className="block text-xs font-medium text-[#355447] mb-1.5"
                >
                  Confirm your password
                </label>
                <input
                  id="confirm-del-pw"
                  type="password"
                  value={reauthPassword}
                  onChange={(e) => setReauthPassword(e.target.value)}
                  placeholder="Enter password to confirm"
                  className="w-full h-11 px-3 rounded-xl border border-[#b9d4c6] text-sm focus:outline-none focus:border-[#a61b1b]"
                />
              </div>
            )}
            {deleteError && (
              <p className="text-xs text-[#a61b1b]">{deleteError}</p>
            )}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => closeDeleteModal(false)}
                className="flex-1 h-10 rounded-xl border border-[#d8e7df] text-sm font-medium text-[#152a21] hover:bg-[#f6fbf8] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => void handleDeleteAccount()}
                className="flex-1 h-10 rounded-xl bg-[#b91c1c] hover:bg-[#991b1b] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {deleteBusy ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
