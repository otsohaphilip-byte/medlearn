import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db, handleFirestoreError, OperationType } from "./firebase";
import { DAILY_QUESTION_LIMIT, type CourseId } from "../data/subjects";
import type { TutorMessage } from "../components/AiTutorPage";

export interface SavedDeviceAccount {
  uid: string;
  email: string;
  displayName: string;
  provider: "google" | "email";
  lastUsedAt: string;
}

export interface BookmarkDoc {
  noteId: string;
  title: string;
  url: string;
  ext: string;
  system: string;
  course: CourseId;
  subjectId: string;
  subjectName: string;
}

export interface ProgressDoc {
  noteId: string;
  title: string;
  system: string;
  course: CourseId;
  subjectId: string;
  completed: boolean;
}

const SAVED_ACCOUNTS_KEY = "medistudy_saved_accounts";

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  return cleaned || `item_${Date.now()}`;
}

export function loadSavedDeviceAccounts(): SavedDeviceAccount[] {
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (a): a is SavedDeviceAccount =>
          Boolean(a) &&
          typeof a === "object" &&
          typeof (a as SavedDeviceAccount).uid === "string" &&
          typeof (a as SavedDeviceAccount).email === "string"
      )
      .slice(0, 10);
  } catch {
    return [];
  }
}

export function rememberDeviceAccount(user: User): SavedDeviceAccount[] {
  const email = user.email || "";
  if (!email) return loadSavedDeviceAccounts();
  const isGoogle = user.providerData.some((p) => p.providerId === "google.com");
  const entry: SavedDeviceAccount = {
    uid: user.uid,
    email,
    displayName: (user.displayName || email.split("@")[0] || "Student").slice(0, 120),
    provider: isGoogle ? "google" : "email",
    lastUsedAt: new Date().toISOString(),
  };
  const existing = loadSavedDeviceAccounts().filter((a) => a.uid !== user.uid);
  const updated = [entry, ...existing].slice(0, 10);
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export function forgetDeviceAccount(uid: string): SavedDeviceAccount[] {
  const updated = loadSavedDeviceAccounts().filter((a) => a.uid !== uid);
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export async function ensureUserProfile(
  user: User,
  preferredCourse: CourseId
): Promise<{ course: CourseId; displayName: string }> {
  const uid = user.uid;
  const path = `users/${uid}`;
  const ref = doc(db, "users", uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as { course?: CourseId; displayName?: string };
      return {
        course: data.course === "clinical" ? "clinical" : "nursing",
        displayName:
          data.displayName || user.displayName || user.email?.split("@")[0] || "Student",
      };
    }
    const displayName = (
      user.displayName ||
      user.email?.split("@")[0] ||
      "KMTC Student"
    ).slice(0, 120);
    await setDoc(ref, {
      uid,
      email: (user.email || "student@medistudy.ke").slice(0, 200),
      displayName,
      course: preferredCourse,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { course: preferredCourse, displayName };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserCoursePreference(
  uid: string,
  course: CourseId
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, "users", uid), {
      course,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserBookmarks(uid: string): Promise<BookmarkDoc[]> {
  const path = `users/${uid}/bookmarks`;
  try {
    const q = query(collection(db, "users", uid, "bookmarks"), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as BookmarkDoc;
      return {
        noteId: data.noteId,
        title: data.title,
        url: data.url,
        ext: data.ext,
        system: data.system,
        course: data.course === "clinical" ? "clinical" : "nursing",
        subjectId: data.subjectId,
        subjectName: data.subjectName,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addUserBookmark(
  uid: string,
  bookmark: BookmarkDoc
): Promise<void> {
  const safeId = sanitizeFirestoreId(bookmark.noteId);
  const path = `users/${uid}/bookmarks/${safeId}`;
  try {
    const safeUrl = bookmark.url.startsWith("https://drive.google.com/")
      ? bookmark.url.slice(0, 500)
      : `https://drive.google.com/file/d/${encodeURIComponent(safeId)}/view`;
    await setDoc(doc(db, "users", uid, "bookmarks", safeId), {
      userId: uid,
      noteId: safeId,
      title: bookmark.title.slice(0, 300),
      url: safeUrl,
      ext: bookmark.ext.slice(0, 16),
      system: bookmark.system.slice(0, 80),
      course: bookmark.course,
      subjectId: bookmark.subjectId.slice(0, 80),
      subjectName: bookmark.subjectName.slice(0, 120),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeUserBookmark(
  uid: string,
  noteId: string
): Promise<void> {
  const safeId = sanitizeFirestoreId(noteId);
  const path = `users/${uid}/bookmarks/${safeId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "bookmarks", safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadUserProgress(uid: string): Promise<ProgressDoc[]> {
  const path = `users/${uid}/progress`;
  try {
    const q = query(collection(db, "users", uid, "progress"), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as ProgressDoc;
      return {
        noteId: data.noteId,
        title: data.title,
        system: data.system,
        course: data.course === "clinical" ? "clinical" : "nursing",
        subjectId: data.subjectId,
        completed: Boolean(data.completed),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function setUserProgress(
  uid: string,
  item: ProgressDoc
): Promise<void> {
  const safeId = sanitizeFirestoreId(item.noteId);
  const path = `users/${uid}/progress/${safeId}`;
  const ref = doc(db, "users", uid, "progress", safeId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        completed: item.completed,
        title: item.title.slice(0, 300),
        system: item.system.slice(0, 80),
        course: item.course,
        subjectId: item.subjectId.slice(0, 80),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        noteId: safeId,
        title: item.title.slice(0, 300),
        system: item.system.slice(0, 80),
        course: item.course,
        subjectId: item.subjectId.slice(0, 80),
        completed: item.completed,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserDailyUsage(
  uid: string,
  dateKey: string
): Promise<number> {
  const path = `users/${uid}/tutorUsage/${dateKey}`;
  try {
    const snap = await getDoc(doc(db, "users", uid, "tutorUsage", dateKey));
    if (!snap.exists()) return 0;
    const data = snap.data() as { count?: number };
    return Math.max(0, Math.min(DAILY_QUESTION_LIMIT, Number(data.count) || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserDailyUsage(
  uid: string,
  dateKey: string,
  usedCount: number
): Promise<void> {
  const clamped = Math.max(0, Math.min(DAILY_QUESTION_LIMIT, usedCount));
  const path = `users/${uid}/tutorUsage/${dateKey}`;
  const ref = doc(db, "users", uid, "tutorUsage", dateKey);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const prevCount = Number(existing.data()?.count) || 0;
      const nextCount = Math.max(prevCount, clamped);
      await updateDoc(ref, {
        count: nextCount,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        dateKey,
        count: clamped,
        limit: DAILY_QUESTION_LIMIT,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserTutorHistory(uid: string): Promise<TutorMessage[]> {
  const path = `users/${uid}/tutorChats`;
  try {
    const q = query(
      collection(db, "users", uid, "tutorChats"),
      orderBy("createdAt", "desc"),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as {
          role?: "user" | "assistant";
          content?: string;
          course?: string;
          subject?: string;
          createdAt?: { toDate?: () => Date };
        };
        return {
          id: d.id,
          role: data.role === "assistant" ? "assistant" : "user",
          content: data.content || "",
          course: data.course || "Nursing",
          subject: data.subject || "All Subjects",
          timestamp: data.createdAt?.toDate
            ? data.createdAt.toDate().toISOString()
            : new Date().toISOString(),
        } as TutorMessage;
      })
      .reverse();
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserTutorMessage(
  uid: string,
  msg: Omit<TutorMessage, "timestamp">
): Promise<void> {
  const safeId = sanitizeFirestoreId(msg.id);
  const path = `users/${uid}/tutorChats/${safeId}`;
  try {
    await setDoc(doc(db, "users", uid, "tutorChats", safeId), {
      userId: uid,
      role: msg.role,
      content: msg.content.slice(0, 10000),
      course: msg.course.slice(0, 40),
      subject: msg.subject.slice(0, 100),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

async function deleteCollectionDocs(uid: string, subcol: string): Promise<void> {
  const path = `users/${uid}/${subcol}`;
  try {
    const snap = await getDocs(query(collection(db, "users", uid, subcol), limit(250)));
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearUserTutorHistory(uid: string): Promise<void> {
  await deleteCollectionDocs(uid, "tutorChats");
}

export async function deleteAllUserData(uid: string): Promise<void> {
  await Promise.all([
    deleteCollectionDocs(uid, "bookmarks"),
    deleteCollectionDocs(uid, "progress"),
    deleteCollectionDocs(uid, "tutorUsage"),
    deleteCollectionDocs(uid, "tutorChats"),
  ]);
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, "users", uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
