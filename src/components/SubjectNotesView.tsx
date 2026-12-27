import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileText,
  FolderOpen,
  GraduationCap,
  Loader2,
  Presentation,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import type { StudySubject } from "../data/subjects";

export interface DriveNoteItem {
  id: string;
  title: string;
  isFolder: boolean;
  url: string;
  ext: string;
  system: string;
  sourceFolderId: string;
}

interface FolderCrumb {
  id: string;
  title: string;
}

interface SubjectNotesViewProps {
  subject: StudySubject;
  bookmarkedIds: Set<string>;
  completedIds: Set<string>;
  onToggleBookmark: (item: DriveNoteItem, subject: StudySubject) => void;
  onToggleCompleted: (item: DriveNoteItem, subject: StudySubject) => void;
  onBack: () => void;
  onAskTutor: (courseLabel: string, subjectName: string, starter?: string) => void;
}

function FileBadgeIcon({ item }: { item: DriveNoteItem }) {
  if (item.isFolder) {
    return <FolderOpen className="w-5 h-5 text-[#0e7a53]" aria-hidden="true" />;
  }
  if (item.ext === "PPT" || item.ext === "PPTX") {
    return <Presentation className="w-5 h-5 text-[#0284c7]" aria-hidden="true" />;
  }
  return <FileText className="w-5 h-5 text-[#0a5f41]" aria-hidden="true" />;
}

export const SubjectNotesView: React.FC<SubjectNotesViewProps> = ({
  subject,
  bookmarkedIds,
  completedIds,
  onToggleBookmark,
  onToggleCompleted,
  onBack,
  onAskTutor,
}) => {
  const [breadcrumbs, setBreadcrumbs] = useState<FolderCrumb[]>([]);
  const [items, setItems] = useState<DriveNoteItem[]>([]);
  const [systems, setSystems] = useState<Array<{ name: string; count: number }>>([]);
  const [selectedSystem, setSelectedSystem] = useState<string>("All");
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeFolderIds = useMemo(() => {
    if (breadcrumbs.length > 0) {
      return [breadcrumbs[breadcrumbs.length - 1].id];
    }
    return subject.driveFolderIds;
  }, [breadcrumbs, subject.driveFolderIds]);

  const activeDriveUrl = useMemo(() => {
    if (breadcrumbs.length > 0) {
      return `https://drive.google.com/drive/folders/${breadcrumbs[breadcrumbs.length - 1].id}`;
    }
    return subject.driveUrl;
  }, [breadcrumbs, subject.driveUrl]);

  const fetchNotes = useCallback(async (ids: string[]) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/drive?folderIds=${encodeURIComponent(ids.join(","))}`
      );
      const data = (await response.json()) as {
        items?: DriveNoteItem[];
        systems?: Array<{ name: string; count: number }>;
        error?: string;
      };
      if (!response.ok || !Array.isArray(data.items)) {
        throw new Error(data.error || "Unable to load notes right now.");
      }
      setItems(data.items);
      setSystems(Array.isArray(data.systems) ? data.systems : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load notes right now. You can still open the Drive folder directly."
      );
      setItems([]);
      setSystems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSelectedSystem("All");
    setSearchText("");
    void fetchNotes(activeFolderIds);
  }, [activeFolderIds, fetchNotes]);

  useEffect(() => {
    setBreadcrumbs([]);
  }, [subject.id]);

  const filteredItems = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedSystem !== "All" && item.system !== selectedSystem) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.system.toLowerCase().includes(q) ||
        item.ext.toLowerCase().includes(q)
      );
    });
  }, [items, selectedSystem, searchText]);

  const groupedBySystem = useMemo(() => {
    const map = new Map<string, DriveNoteItem[]>();
    for (const item of filteredItems) {
      const list = map.get(item.system) || [];
      list.push(item);
      map.set(item.system, list);
    }
    return Array.from(map.entries()).sort((a, b) => {
      if (a[0] === "General & Full Notes") return 1;
      if (b[0] === "General & Full Notes") return -1;
      return b[1].length - a[1].length || a[0].localeCompare(b[0]);
    });
  }, [filteredItems]);

  const courseLabel = subject.course === "clinical" ? "Clinical Medicine" : "Nursing";

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-12">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#d8e7df]">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-sm text-[#4b675b] mb-2.5"
          >
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 font-medium hover:text-[#0a5f41] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{courseLabel}</span>
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-[#8ba599]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setBreadcrumbs([])}
              className={`hover:text-[#0a5f41] cursor-pointer ${
                breadcrumbs.length === 0 ? "font-semibold text-[#10251c]" : ""
              }`}
            >
              {subject.name}
            </button>
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                <ChevronRight className="w-3.5 h-3.5 text-[#8ba599]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setBreadcrumbs((prev) => prev.slice(0, idx + 1))}
                  className={`hover:text-[#0a5f41] cursor-pointer truncate max-w-[180px] ${
                    idx === breadcrumbs.length - 1
                      ? "font-semibold text-[#10251c]"
                      : ""
                  }`}
                >
                  {crumb.title}
                </button>
              </React.Fragment>
            ))}
          </nav>

          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#10251c] tracking-tight">
            {breadcrumbs.length > 0
              ? breadcrumbs[breadcrumbs.length - 1].title
              : subject.name}
          </h1>
          <p className="mt-1.5 text-[15px] text-[#4b675b] max-w-2xl">
            {subject.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              onAskTutor(courseLabel, subject.name, subject.starterQuestions[0])
            }
            className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-[#edf8f2] border border-[#b9d4c6] hover:border-[#0e7a53] text-[#0a5f41] text-sm font-semibold transition-colors cursor-pointer"
          >
            <GraduationCap className="w-4 h-4" aria-hidden="true" />
            <span>Ask AI Tutor</span>
          </button>
          <a
            href={activeDriveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-[#0e7a53] hover:bg-[#0a5f41] text-white text-sm font-semibold transition-colors"
          >
            <span>Open in Drive</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Inside-subject search + Body System filter bar */}
      <div className="mt-6 space-y-4">
        <div className="max-w-lg flex items-center bg-white border border-[#b9d4c6] rounded-xl focus-within:border-[#0e7a53] focus-within:ring-2 focus-within:ring-[#0e7a53]/15 transition-all">
          <Search className="w-4 h-4 text-[#5c786c] ml-3.5 shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={`Search inside ${subject.shortName} (e.g. heart, muscle, GIT)...`}
            className="w-full h-11 px-3 bg-transparent text-sm text-[#152a21] placeholder:text-[#6e877c] focus:outline-none"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => setSearchText("")}
              aria-label="Clear filter"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#5c786c] hover:text-[#152a21] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {!loading && systems.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedSystem("All")}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[38px] ${
                selectedSystem === "All"
                  ? "bg-[#0e7a53] text-white"
                  : "bg-white border border-[#d8e7df] text-[#355447] hover:border-[#0e7a53]"
              }`}
            >
              All Topics ({items.length})
            </button>
            {systems.map((sys) => (
              <button
                key={sys.name}
                type="button"
                onClick={() => setSelectedSystem(sys.name)}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer min-h-[38px] ${
                  selectedSystem === sys.name
                    ? "bg-[#0e7a53] text-white"
                    : "bg-white border border-[#d8e7df] text-[#355447] hover:border-[#0e7a53]"
                }`}
              >
                {sys.name} ({sys.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Notes Content */}
      <div className="mt-6">
        {loading ? (
          <div className="bg-white border border-[#d8e7df] rounded-2xl p-10 flex flex-col items-center justify-center text-center gap-3">
            <Loader2 className="w-6 h-6 text-[#0e7a53] animate-spin" aria-hidden="true" />
            <p className="text-sm font-medium text-[#355447]">
              Organizing {subject.name} notes by system...
            </p>
          </div>
        ) : error ? (
          <div className="bg-white border border-[#d8e7df] rounded-2xl p-8 text-center space-y-4">
            <p className="text-sm text-[#4b675b] max-w-md mx-auto">{error}</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void fetchNotes(activeFolderIds)}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-white border border-[#b9d4c6] hover:border-[#0e7a53] text-sm font-medium text-[#152a21] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Try again</span>
              </button>
              <a
                href={activeDriveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#0e7a53] hover:bg-[#0a5f41] text-white text-sm font-semibold"
              >
                <span>Open Drive Folder</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        ) : groupedBySystem.length === 0 ? (
          <div className="bg-white border border-[#d8e7df] rounded-2xl p-8 text-center space-y-3">
            <p className="font-display text-lg font-semibold text-[#152a21]">
              No matching notes found
            </p>
            <p className="text-sm text-[#4b675b]">
              Try another keyword or reset the topic filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedSystem("All");
                setSearchText("");
              }}
              className="h-10 px-4 rounded-xl bg-[#edf8f2] text-[#0a5f41] text-sm font-semibold hover:bg-[#d5efe1] transition-colors cursor-pointer"
            >
              Show all notes
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedBySystem.map(([systemName, groupItems]) => (
              <section key={systemName} className="space-y-3">
                <div className="flex items-baseline justify-between gap-3 border-b border-[#d8e7df] pb-2">
                  <h2 className="font-display text-xl font-bold text-[#10251c]">
                    {systemName}
                  </h2>
                  <span className="font-mono-nums text-xs text-[#668075]">
                    {groupItems.length} {groupItems.length === 1 ? "item" : "items"}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {groupItems.map((item) =>
                    item.isFolder ? (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setBreadcrumbs((prev) => [
                            ...prev,
                            { id: item.id, title: item.title },
                          ])
                        }
                        className="group w-full text-left bg-white border border-[#d8e7df] hover:border-[#0e7a53] rounded-xl p-4 flex items-center justify-between gap-3 transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-[#edf8f2] flex items-center justify-center shrink-0">
                            <FileBadgeIcon item={item} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#10251c] group-hover:text-[#0a5f41] truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#668075]">
                              Folder · Tap to open notes inside
                            </p>
                          </div>
                        </div>
                        <ChevronRight
                          className="w-4 h-4 text-[#668075] group-hover:text-[#0e7a53] shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      <div
                        key={item.id}
                        className="group bg-white border border-[#d8e7df] hover:border-[#0e7a53] rounded-xl p-4 flex items-center justify-between gap-2.5 transition-all"
                      >
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-3 min-w-0 flex-1"
                        >
                          <div className="w-10 h-10 rounded-lg bg-[#f4f9f6] flex items-center justify-center shrink-0">
                            <FileBadgeIcon item={item} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#10251c] group-hover:text-[#0a5f41] line-clamp-2 leading-snug">
                              {item.title.replace(/\.(pdf|pptx?|docx?)$/i, "")}
                            </p>
                            <p className="text-xs text-[#668075] mt-0.5">
                              {item.ext} · {item.system}
                            </p>
                          </div>
                        </a>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleCompleted(item, subject)}
                            title={completedIds.has(item.id) ? "Studied" : "Mark as studied"}
                            aria-label={
                              completedIds.has(item.id)
                                ? "Mark as not studied"
                                : "Mark as studied"
                            }
                            className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                              completedIds.has(item.id)
                                ? "text-[#0e7a53] bg-[#edf8f2]"
                                : "text-[#7a9488] hover:text-[#0e7a53] hover:bg-[#edf8f2]"
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleBookmark(item, subject)}
                            title={bookmarkedIds.has(item.id) ? "Bookmarked" : "Bookmark note"}
                            aria-label={
                              bookmarkedIds.has(item.id)
                                ? "Remove bookmark"
                                : "Bookmark note"
                            }
                            className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                              bookmarkedIds.has(item.id)
                                ? "text-[#0e7a53] bg-[#edf8f2]"
                                : "text-[#7a9488] hover:text-[#0e7a53] hover:bg-[#edf8f2]"
                            }`}
                          >
                            <Bookmark
                              className={`w-4 h-4 ${
                                bookmarkedIds.has(item.id) ? "fill-current" : ""
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open note in Google Drive"
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#668075] hover:text-[#0e7a53] hover:bg-[#edf8f2]"
                          >
                            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    )
                  )}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};
