import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  GraduationCap,
  ImagePlus,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  X,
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
  audioUrl?: string;
  audioDurationSec?: number;
  imagePreviewUrl?: string;
}

export interface SendTutorPayload {
  question: string;
  audio?: string;
  audioMime?: string;
  audioUrl?: string;
  audioDurationSec?: number;
  image?: string;
  imageMime?: string;
  imagePreviewUrl?: string;
}

interface AiTutorPageProps {
  messages: TutorMessage[];
  activeCourse: CourseId;
  onCourseChange: (course: CourseId) => void;
  selectedSubject: string;
  onSelectSubject: (subject: string) => void;
  draftQuestion: string;
  onDraftChange: (value: string) => void;
  onSendQuestion: (payload: SendTutorPayload | string) => Promise<void>;
  onClearChat: () => void;
  onBackHome: () => void;
  isLoading: boolean;
  errorMessage: string | null;
  onRetryLast: () => void;
  remaining: number;
  limit: number;
}

const TUTOR_DESK_IMAGE = "/src/assets/images/tutor_clinical_desk_1798353914258.jpg";
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_RECORDING_SECONDS = 120;
const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024;
const MAX_BASE64_IMAGE_BYTES = 4 * 1024 * 1024;

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return "audio/webm";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return "";
}

function normalizeClientMime(raw: string, fallback: string): string {
  const base = raw.split(";")[0]?.trim().toLowerCase() ?? "";
  if (base === "image/jpg") return "image/jpeg";
  if (base === "audio/x-m4a") return "audio/mp4";
  return base || fallback;
}

function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      if (commaIdx === -1) {
        reject(new Error("Could not encode media."));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error("Could not read media file."));
    reader.readAsDataURL(blob);
  });
}

async function prepareImageForUpload(file: File): Promise<{
  base64: string;
  mime: string;
  previewUrl: string;
}> {
  const rawMime = normalizeClientMime(file.type, "image/jpeg");
  if (!ALLOWED_IMAGE_TYPES.has(rawMime)) {
    throw new Error("Please choose a JPEG, PNG, WebP, or GIF image.");
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    throw new Error("Please choose an image smaller than 10 MB.");
  }

  // Keep small non-huge images untouched (preserves animated GIFs too)
  if (file.size <= 1.2 * 1024 * 1024 || rawMime === "image/gif") {
    const base64 = await blobToBase64(file);
    if (file.size > MAX_BASE64_IMAGE_BYTES) {
      throw new Error("Please choose a smaller image (under 4 MB).");
    }
    return {
      base64,
      mime: rawMime,
      previewUrl: `data:${rawMime};base64,${base64}`,
    };
  }

  // Resize large phone photos client-side for faster uploads on mobile data
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not load selected image."));
      el.src = objectUrl;
    });

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      const base64 = await blobToBase64(file);
      return {
        base64,
        mime: rawMime,
        previewUrl: `data:${rawMime};base64,${base64}`,
      };
    }

    ctx.drawImage(img, 0, 0, targetW, targetH);
    const outMime = "image/jpeg";
    const dataUrl = canvas.toDataURL(outMime, 0.82);
    const commaIdx = dataUrl.indexOf(",");
    const base64 = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : "";
    if (!base64) {
      throw new Error("Could not process image.");
    }
    return {
      base64,
      mime: outMime,
      previewUrl: dataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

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

  // Image attachment state
  const [attachedImage, setAttachedImage] = useState<{
    base64: string;
    mime: string;
    previewUrl: string;
    name: string;
  } | null>(null);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const cancelRecordingRef = useRef(false);
  const recordingStartRef = useRef<number>(0);
  const recordingTimerRef = useRef<number | null>(null);

  // Keep latest callbacks/values accessible in MediaRecorder onstop
  const latestSendRef = useRef(onSendQuestion);
  const latestImageRef = useRef(attachedImage);
  const latestDraftRef = useRef(draftQuestion);
  latestSendRef.current = onSendQuestion;
  latestImageRef.current = attachedImage;
  latestDraftRef.current = draftQuestion;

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

  const stopTimer = () => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  const stopStreamTracks = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cancelRecordingRef.current = true;
      stopTimer();
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // Ignore unmount cleanup errors
        }
      }
      stopStreamTracks();
    };
  }, []);

  const usedCount = Math.max(0, limit - remaining);
  const progressPercent = Math.min(100, Math.round((remaining / limit) * 100));
  const limitReached = remaining <= 0;
  const canSubmit =
    !isLoading &&
    !isRecording &&
    !limitReached &&
    (draftQuestion.trim().length > 0 || Boolean(attachedImage));

  const submitComposedMessage = async () => {
    if (!canSubmit) return;
    const trimmed = draftQuestion.trim();
    const img = attachedImage;
    setMediaNotice(null);
    setAttachedImage(null);
    await onSendQuestion({
      question: trimmed,
      image: img?.base64,
      imageMime: img?.mime,
      imagePreviewUrl: img?.previewUrl,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitComposedMessage();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSubmit) {
        void submitComposedMessage();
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

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setMediaNotice(null);
    try {
      const prepared = await prepareImageForUpload(file);
      setAttachedImage({
        ...prepared,
        name: file.name,
      });
    } catch (err) {
      setMediaNotice(err instanceof Error ? err.message : "Could not load that image.");
    }
  };

  const stopRecordingAndSend = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    cancelRecordingRef.current = false;
    stopTimer();
    recorder.stop();
  };

  const cancelRecording = () => {
    cancelRecordingRef.current = true;
    stopTimer();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        stopStreamTracks();
      }
    } else {
      stopStreamTracks();
    }
    audioChunksRef.current = [];
    setIsRecording(false);
    setRecordingSeconds(0);
    setMediaNotice(null);
  };

  const startRecording = async () => {
    if (isLoading || limitReached) return;
    setMediaNotice(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function" ||
      typeof MediaRecorder === "undefined"
    ) {
      setMediaNotice("Voice recording is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredMime = pickSupportedAudioMime();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;
      recordingStartRef.current = Date.now();
      setRecordingSeconds(0);
      setIsRecording(true);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        stopTimer();
        stopStreamTracks();
        setIsRecording(false);
        setRecordingSeconds(0);
        setMediaNotice("Recording stopped unexpectedly. Please try again.");
      };

      recorder.onstop = () => {
        stopTimer();
        const wasCancelled = cancelRecordingRef.current;
        const durationSec = Math.max(1, Math.round((Date.now() - recordingStartRef.current) / 1000));
        const recordedMime = normalizeClientMime(
          recorder.mimeType || preferredMime || "audio/webm",
          "audio/webm"
        );
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        stopStreamTracks();
        setIsRecording(false);
        setRecordingSeconds(0);

        if (wasCancelled || chunks.length === 0) return;

        const audioBlob = new Blob(chunks, { type: recordedMime });
        if (audioBlob.size < 256) {
          setMediaNotice("Voice note was too short. Please tap the mic and speak clearly.");
          return;
        }

        void (async () => {
          try {
            const base64 = await blobToBase64(audioBlob);
            const audioUrl = URL.createObjectURL(audioBlob);
            const currentImg = latestImageRef.current;
            const currentQuestion = latestDraftRef.current.trim();
            setAttachedImage(null);
            await latestSendRef.current({
              question: currentQuestion ? currentQuestion : "",
              audio: base64,
              audioMime: recordedMime,
              audioUrl,
              audioDurationSec: durationSec,
              image: currentImg?.base64,
              imageMime: currentImg?.mime,
              imagePreviewUrl: currentImg?.previewUrl,
            });
          } catch {
            setMediaNotice("Could not process your voice note. Please try recording again.");
          }
        })();
      };

      recorder.start();
      recordingTimerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordingStartRef.current) / 1000);
        setRecordingSeconds(elapsed);
        if (elapsed >= MAX_RECORDING_SECONDS) {
          stopRecordingAndSend();
        }
      }, 250);
    } catch (err) {
      stopStreamTracks();
      setIsRecording(false);
      setRecordingSeconds(0);
      const isDenied =
        err instanceof DOMException &&
        (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
      setMediaNotice(
        isDenied
          ? "Microphone permission was denied. Allow mic access in your browser settings to send voice notes."
          : "Could not access the microphone. Check your device mic and try again."
      );
    }
  };

  const handleMicToggle = () => {
    if (isRecording) {
      stopRecordingAndSend();
    } else {
      void startRecording();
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
            Type a question, send a voice note, or upload a picture for a simple
            explanation with labelled SVG diagrams.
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
                    Type a question, tap the mic to send a voice note, or upload a
                    picture of your notes, chart, or diagram.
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
                    <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-tr-sm bg-[#0e7a53] text-white px-4 py-3 space-y-2">
                      <p className="text-xs text-[#c7ebda]">
                        You · {msg.subject}
                      </p>

                      {msg.imagePreviewUrl && (
                        <div className="rounded-xl overflow-hidden border border-white/25 bg-black/10 max-w-[260px]">
                          <img
                            src={msg.imagePreviewUrl}
                            alt="Uploaded study attachment"
                            className="max-h-52 w-full object-cover"
                          />
                        </div>
                      )}

                      {msg.audioUrl && (
                        <div className="space-y-1">
                          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e6f7ef]">
                            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              Voice note
                              {msg.audioDurationSec
                                ? ` · ${formatDuration(msg.audioDurationSec)}`
                                : ""}
                            </span>
                          </div>
                          <audio
                            controls
                            src={msg.audioUrl}
                            className="h-9 max-w-full w-[240px]"
                            preload="metadata"
                          />
                        </div>
                      )}

                      {(() => {
                        const isAudioPlaceholder =
                          msg.audioUrl &&
                          (msg.content === "[Voice note]" ||
                            msg.content.startsWith("[Voice note · "));
                        const isImagePlaceholder =
                          msg.imagePreviewUrl && msg.content === "[Image attached]";
                        if (isAudioPlaceholder || isImagePlaceholder || !msg.content) {
                          return null;
                        }
                        return (
                          <p className="text-[15px] leading-relaxed whitespace-pre-wrap">
                            {msg.content}
                          </p>
                        );
                      })()}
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
              {/* Inline media notice (mic denied, image too large, etc.) */}
              {mediaNotice && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#fef7ec] border border-[#f2d3a2] px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#7c4608]"
                >
                  <span>{mediaNotice}</span>
                  <button
                    type="button"
                    onClick={() => setMediaNotice(null)}
                    aria-label="Dismiss notice"
                    className="p-1 rounded hover:bg-[#fae9cd] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Image preview chip */}
              {attachedImage && (
                <div className="flex items-center gap-3 p-2 rounded-xl bg-white border border-[#cfe3d8] w-fit max-w-full">
                  <img
                    src={attachedImage.previewUrl}
                    alt="Selected image preview"
                    className="w-14 h-14 rounded-lg object-cover border border-[#e3efe8] shrink-0"
                  />
                  <div className="min-w-0 pr-1">
                    <p className="text-xs font-semibold text-[#152a21] truncate max-w-[180px] sm:max-w-[260px]">
                      {attachedImage.name || "Picture attached"}
                    </p>
                    <p className="text-[11px] text-[#668075]">
                      Ready to send with or without text
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachedImage(null)}
                    aria-label="Remove attached image"
                    className="p-1.5 rounded-lg text-[#4b675b] hover:text-[#152a21] hover:bg-[#eef5f1] cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Live Recording Bar */}
              {isRecording && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5 text-sm font-medium text-[#991b1b]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#dc2626] animate-pulse shrink-0" />
                    <span>Recording...</span>
                    <span className="font-mono-nums text-xs text-[#b91c1c]">
                      {formatDuration(recordingSeconds)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cancelRecording}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#f5c2c2] text-xs font-semibold text-[#7f1d1d] hover:bg-[#fff5f5] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cancel</span>
                    </button>
                    <button
                      type="button"
                      onClick={stopRecordingAndSend}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>Stop &amp; send</span>
                    </button>
                  </div>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImagePick}
                className="hidden"
                aria-label="Upload an image"
              />

              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoading || isRecording}
                  title="Upload picture"
                  aria-label="Upload picture"
                  className="inline-flex items-center justify-center h-12 w-11 rounded-xl border border-[#b9d4c6] bg-white hover:border-[#0e7a53] hover:bg-[#edf8f2] text-[#284b3c] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
                >
                  <ImagePlus className="w-5 h-5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleMicToggle}
                  disabled={isLoading}
                  title={isRecording ? "Stop and send voice note" : "Record voice note"}
                  aria-label={isRecording ? "Stop and send voice note" : "Record voice note"}
                  className={`inline-flex items-center justify-center h-12 w-11 rounded-xl border transition-colors shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    isRecording
                      ? "border-[#dc2626] bg-[#dc2626] text-white hover:bg-[#b91c1c]"
                      : "border-[#b9d4c6] bg-white text-[#284b3c] hover:border-[#0e7a53] hover:bg-[#edf8f2]"
                  }`}
                >
                  {isRecording ? (
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  ) : (
                    <Mic className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>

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
                  placeholder={
                    isRecording
                      ? "Recording voice note — tap mic to send..."
                      : attachedImage
                        ? "Optional: ask something about this picture..."
                        : `Ask a ${
                            selectedSubject === "All Subjects"
                              ? activeMeta.shortLabel
                              : selectedSubject
                          } question...`
                  }
                  disabled={isLoading || isRecording}
                  className="flex-1 min-w-0 resize-none rounded-xl border border-[#b9d4c6] bg-white px-3.5 py-2.5 text-[15px] text-[#152a21] placeholder:text-[#6e877c] focus:outline-none focus:border-[#0e7a53] focus:ring-2 focus:ring-[#0e7a53]/15 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="inline-flex items-center justify-center gap-1.5 h-12 px-4 sm:px-5 rounded-xl bg-[#0e7a53] hover:bg-[#0a5f41] disabled:bg-[#a6cbb8] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed min-w-[72px] sm:min-w-[96px]"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span className="hidden sm:inline">Ask</span>
                      <Send className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#668075]">
                <span>Tap mic for voice note · Tap photo to attach image</span>
                <span className="font-mono-nums">{draftQuestion.length}/1000</span>
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
};
