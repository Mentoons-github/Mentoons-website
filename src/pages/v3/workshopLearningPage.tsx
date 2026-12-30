import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Lock,
  PlayCircle,
  Package,
  Video,
} from "lucide-react";
import {
  fetchLearningContent,
  type LearningContent,
} from "@/api/workshop/workshopPayment";


type Lesson = {
  id: string;
  kind: "intro" | "chapter" | "conclusion";
  moduleIdx: number | null;
  label: string;
  title: string;
  description: string;
  url: string;
  seconds: number;
};

const formatDuration = (seconds: number) => {
  if (!seconds || seconds <= 0) return "";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

const toSeconds = (min = 0, sec = 0) => (min || 0) * 60 + (sec || 0);

// Turn YouTube / Vimeo links into embeddable URLs; anything else plays in <video>.
const getEmbedUrl = (url: string): string | null => {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      return `https://www.youtube.com/embed/${u.pathname.slice(1)}?rel=0`;
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      if (u.pathname === "/watch") {
        const id = u.searchParams.get("v");
        return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
      }
      if (u.pathname.startsWith("/embed/")) return url;
    }
    if (host === "vimeo.com") {
      const id = u.pathname.split("/").filter(Boolean)[0];
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
    if (host === "player.vimeo.com") return url;
  } catch {
    /* not a valid URL */
  }
  return null;
};

const loadProgress = (key: string): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}");
  } catch {
    return {};
  }
};

const saveProgress = (key: string, value: Record<string, boolean>) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
};

const PANEL =
  "rounded-2xl border-[3px] border-[#1f1308] shadow-[5px_5px_0_#1f1308]";

/* ---------------- player ---------------- */

const Player = ({ lesson }: { lesson: Lesson }) => {
  if (!lesson.url) {
    return (
      <div className="grid aspect-video w-full place-items-center rounded-xl border-[3px] border-[#1f1308] bg-[#fff3e0] text-center">
        <div>
          <Video className="mx-auto" size={40} />
          <p className="font-luckiest mt-2 text-2xl text-[#1f1308]">
            VIDEO COMING SOON
          </p>
        </div>
      </div>
    );
  }

  const embed = getEmbedUrl(lesson.url);
  return (
    <div className="aspect-video w-full overflow-hidden rounded-xl border-[3px] border-[#1f1308] bg-black">
      {embed ? (
        <iframe
          key={lesson.id}
          src={embed}
          title={lesson.title}
          className="h-full w-full"
          allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <video
          key={lesson.id}
          src={lesson.url}
          controls
          playsInline
          controlsList="nodownload"
          onContextMenu={(e) => e.preventDefault()}
          className="h-full w-full"
        />
      )}
    </div>
  );
};

/* ---------------- page ---------------- */

const WorkshopLearningPage = () => {
  const { workshop = "" } = useParams<{ workshop: string }>();
  const navigate = useNavigate();

  const [content, setContent] = useState<LearningContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeId, setActiveId] = useState("");
  const [done, setDone] = useState<Record<string, boolean>>({});

  const progressKey = `workshop-progress:${workshop}`;

  /* load content */
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    (async () => {
      try {
        const data = await fetchLearningContent(workshop);
        if (!cancelled) setContent(data);
      } catch (err) {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } })?.response
          ?.status;
        if (status === 403) {
          navigate(
            `/mentoons-workshops?workshop=${encodeURIComponent(workshop)}`,
            { replace: true },
          );
          return;
        }
        console.error("Failed to load workshop content:", err);
        setError("We couldn't load this workshop. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workshop, navigate]);

  useEffect(() => {
    setDone(loadProgress(progressKey));
  }, [progressKey]);

  /* flat, ordered lesson list */
  const modules = useMemo(
    () =>
      [...(content?.workshop.ageGroup?.modules ?? [])].sort(
        (a, b) => a.moduleNumber - b.moduleNumber,
      ),
    [content],
  );

  const lessons = useMemo<Lesson[]>(() => {
    if (!content) return [];
    const list: Lesson[] = [];
    const intro = content.workshop.introVideo;
    if (intro && (intro.url || intro.title)) {
      list.push({
        id: "intro",
        kind: "intro",
        moduleIdx: null,
        label: "INTRO",
        title: intro.title || "Welcome to the workshop",
        description: intro.description || "",
        url: intro.url,
        seconds: toSeconds(intro.durationMinutes, intro.durationSeconds),
      });
    }
    modules.forEach((m, mi) => {
      [...m.chapters]
        .sort((a, b) => a.chapterNumber - b.chapterNumber)
        .forEach((c) =>
          list.push({
            id: `m${m.moduleNumber}-c${c.chapterNumber}`,
            kind: "chapter",
            moduleIdx: mi,
            label: `${m.moduleNumber}.${c.chapterNumber}`,
            title: c.title,
            description: c.description,
            url: c.videoUrl,
            seconds: toSeconds(c.durationMinutes, c.durationSeconds),
          }),
        );
      if (m.conclusion && (m.conclusion.url || m.conclusion.title)) {
        list.push({
          id: `m${m.moduleNumber}-end`,
          kind: "conclusion",
          moduleIdx: mi,
          label: `${m.moduleNumber}.✓`,
          title: m.conclusion.title || `Module ${m.moduleNumber} wrap-up`,
          description: m.conclusion.description || "",
          url: m.conclusion.url,
          seconds: toSeconds(
            m.conclusion.durationMinutes,
            m.conclusion.durationSeconds,
          ),
        });
      }
    });
    return list;
  }, [content, modules]);

  /* default to the first unfinished lesson */
  useEffect(() => {
    if (activeId || lessons.length === 0) return;
    const next = lessons.find((l) => !done[l.id]) ?? lessons[0];
    setActiveId(next.id);
  }, [lessons, done, activeId]);

  const activeIndex = lessons.findIndex((l) => l.id === activeId);
  const active = activeIndex >= 0 ? lessons[activeIndex] : null;
  const activeModule =
    active && active.moduleIdx !== null ? modules[active.moduleIdx] : null;

  const toggleDone = useCallback(
    (id: string) => {
      setDone((prev) => {
        const next = { ...prev, [id]: !prev[id] };
        saveProgress(progressKey, next);
        return next;
      });
    },
    [progressKey],
  );

  const go = (delta: number) => {
    const target = lessons[activeIndex + delta];
    if (!target) return;
    setActiveId(target.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const completedCount = lessons.filter((l) => done[l.id]).length;
  const percent = lessons.length
    ? Math.round((completedCount / lessons.length) * 100)
    : 0;

  /* ---------- states ---------- */

  if (loading) {
    return (
      <section className="grid min-h-[70vh] place-items-center bg-white p-6">
        <div className="text-center">
          <PlayCircle className="mx-auto animate-pulse" size={48} />
          <p className="font-luckiest mt-3 text-2xl text-[#1f1308]">
            LOADING YOUR WORKSHOP…
          </p>
        </div>
      </section>
    );
  }

  if (error || !content) {
    return (
      <section className="grid min-h-[70vh] place-items-center bg-white p-6">
        <div className={`${PANEL} max-w-md bg-[#fff7df] p-8 text-center`}>
          <Lock className="mx-auto" size={40} />
          <p className="mt-3 font-bold text-[#1f1308]">
            {error || "Workshop not available."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="font-luckiest rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] px-5 py-2 shadow-[3px_3px_0_#1f1308]"
            >
              TRY AGAIN
            </button>
            <Link
              to="/mentoons-workshops"
              className="font-luckiest rounded-xl border-[3px] border-[#1f1308] bg-white px-5 py-2 shadow-[3px_3px_0_#1f1308]"
            >
              WORKSHOPS
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const { workshop: w, enrollment } = content;
  const ageGroup = w.ageGroup;

  if (!ageGroup || lessons.length === 0) {
    return (
      <section className="grid min-h-[70vh] place-items-center bg-white p-6">
        <div className={`${PANEL} max-w-md bg-[#fff7df] p-8 text-center`}>
          <h1 className="font-luckiest text-3xl text-[#e63b2e]">
            CONTENT COMING SOON
          </h1>
          <p className="mt-2 font-semibold text-[#1f1308]">
            Your enrollment in {w.name} (ages {enrollment.ageGroup}) is active.
            The lessons are being prepared, so please check back soon.
          </p>
          <Link
            to="/mentoons-workshops"
            className="font-luckiest mt-5 inline-block rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] px-6 py-2 shadow-[3px_3px_0_#1f1308]"
          >
            BACK TO WORKSHOPS
          </Link>
        </div>
      </section>
    );
  }

  /* ---------- main view ---------- */

  return (
    <section className="w-full bg-white bg-[url('/assets/v3/workshops/page/doodles.svg')] bg-[length:760px_auto] pb-16 pt-24">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
        {/* header */}
        <header
          className={`${PANEL} flex flex-wrap items-center gap-4 bg-[#315bea] p-4 sm:p-5`}
        >
          {w.logo && (
            <img
              src={w.logo}
              alt={`${w.name} logo`}
              className="h-16 w-16 rounded-lg border-[3px] border-[#1f1308] bg-white object-contain"
            />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="font-luckiest text-3xl leading-none text-white [text-shadow:3px_3px_0_#1f1308] sm:text-5xl">
              {w.name}
            </h1>
            <p className="mt-1 font-bold text-white">
              {w.subtitle} · Ages {enrollment.ageGroup}
              {enrollment.childName ? ` · ${enrollment.childName}` : ""}
            </p>
          </div>
          <div className="w-full sm:w-64">
            <div className="flex justify-between text-xs font-bold text-white">
              <span>
                {completedCount}/{lessons.length} lessons
              </span>
              <span>{percent}%</span>
            </div>
            <div className="mt-1 h-3 overflow-hidden rounded-full border-2 border-[#1f1308] bg-white">
              <div
                className="h-full bg-[#7fe3ae] transition-all duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
            {enrollment.expiresAt && (
              <p className="mt-1 text-xs font-semibold text-white/90">
                Access until {new Date(enrollment.expiresAt).toDateString()}
              </p>
            )}
          </div>
        </header>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* LEFT: player + details */}
          <div className="min-w-0 space-y-5">
            {active && (
              <div className={`${PANEL} bg-[#fff7df] p-4`}>
                <Player lesson={active} />

                <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-luckiest inline-block rounded-full border-2 border-[#1f1308] bg-[#ffd23f] px-3 py-0.5 text-sm text-[#1f1308]">
                      {active.kind === "intro"
                        ? "INTRODUCTION"
                        : activeModule
                          ? `MODULE ${activeModule.moduleNumber}`
                          : ""}
                    </span>
                    <h2 className="font-luckiest mt-2 text-2xl text-[#1f1308] sm:text-3xl">
                      {active.title}
                    </h2>
                    {active.seconds > 0 && (
                      <p className="mt-1 flex items-center gap-1 text-sm font-semibold text-gray-600">
                        <Clock size={14} /> {formatDuration(active.seconds)}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleDone(active.id)}
                    aria-pressed={!!done[active.id]}
                    className={`font-luckiest inline-flex items-center gap-2 rounded-xl border-[3px] border-[#1f1308] px-4 py-2 text-base text-[#1f1308] shadow-[3px_3px_0_#1f1308] ${
                      done[active.id] ? "bg-[#7fe3ae]" : "bg-white"
                    }`}
                  >
                    {done[active.id] ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      <Circle size={18} />
                    )}
                    {done[active.id] ? "COMPLETED" : "MARK AS DONE"}
                  </button>
                </div>

                {active.description && (
                  <p className="mt-3 font-semibold leading-snug text-[#1f1308]">
                    {active.description}
                  </p>
                )}

                <div className="mt-5 flex justify-between gap-3">
                  <button
                    type="button"
                    disabled={activeIndex <= 0}
                    onClick={() => go(-1)}
                    className="font-luckiest inline-flex items-center gap-1 rounded-xl border-[3px] border-[#1f1308] bg-white px-4 py-2 text-[#1f1308] shadow-[3px_3px_0_#1f1308] disabled:opacity-40"
                  >
                    <ChevronLeft size={18} /> PREV
                  </button>
                  <button
                    type="button"
                    disabled={activeIndex >= lessons.length - 1}
                    onClick={() => {
                      if (!done[active.id]) toggleDone(active.id);
                      go(1);
                    }}
                    className="font-luckiest inline-flex items-center gap-1 rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] px-4 py-2 text-[#1f1308] shadow-[3px_3px_0_#1f1308] disabled:opacity-40"
                  >
                    NEXT <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            )}

            {/* module details */}
            {activeModule && (
              <div className={`${PANEL} bg-white p-4 sm:p-5`}>
                <h3 className="font-luckiest text-2xl text-[#1f1308] [text-shadow:2px_2px_0_#f26a1b]">
                  MODULE {activeModule.moduleNumber}: {activeModule.title}
                </h3>
                {activeModule.description && (
                  <p className="mt-2 font-semibold leading-snug text-[#1f1308]">
                    {activeModule.description}
                  </p>
                )}

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {activeModule.activities.length > 0 && (
                    <div>
                      <h4 className="font-luckiest text-lg text-[#1f1308]">
                        WHAT WE WILL DO
                      </h4>
                      <ul className="mt-1.5 space-y-1.5">
                        {activeModule.activities.map((a) => (
                          <li
                            key={a}
                            className="flex items-start gap-2 text-sm font-semibold text-[#1f1308]"
                          >
                            <CheckCircle2
                              size={16}
                              className="mt-px shrink-0 text-[#2fa86b]"
                            />
                            {a}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {activeModule.materials.length > 0 && (
                    <div>
                      <h4 className="font-luckiest text-lg text-[#1f1308]">
                        KEEP THESE READY
                      </h4>
                      <ul className="mt-1.5 space-y-1.5">
                        {activeModule.materials.map((m) => (
                          <li
                            key={m}
                            className="flex items-start gap-2 text-sm font-semibold text-[#1f1308]"
                          >
                            <Package
                              size={16}
                              className="mt-px shrink-0 text-[#f26a1b]"
                            />
                            {m}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {activeModule.homework && (
                  <div className="mt-4 rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] p-3 shadow-[3px_3px_0_#1f1308]">
                    <h4 className="font-luckiest text-lg text-[#1f1308]">
                      HOMEWORK
                    </h4>
                    <p className="mt-1 text-sm font-semibold text-[#1f1308]">
                      {activeModule.homework}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* about / kit (shown on the intro lesson) */}
            {active?.kind === "intro" && (
              <>
                {ageGroup.about.length > 0 && (
                  <div className={`${PANEL} bg-white p-4 sm:p-5`}>
                    <h3 className="font-luckiest text-2xl text-[#1f1308] [text-shadow:2px_2px_0_#f26a1b]">
                      WHAT'S IT ABOUT?
                    </h3>
                    {ageGroup.about.map((p, i) => (
                      <p
                        key={i}
                        className="mt-2 font-semibold leading-snug text-[#1f1308]"
                      >
                        {p}
                      </p>
                    ))}
                    {ageGroup.tags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {ageGroup.tags.map((t) => (
                          <span
                            key={t}
                            className="font-luckiest rounded-full border-2 border-[#1f1308] bg-[#315bea] px-3 py-0.5 text-sm text-white"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {w.kit && (
                  <div className={`${PANEL} bg-white p-4 sm:p-5`}>
                    <h3 className="font-luckiest text-2xl text-[#1f1308] [text-shadow:2px_2px_0_#f26a1b]">
                      {w.kit.heading || "WHAT YOU GET"}
                    </h3>
                    {w.kit.title && (
                      <p className="mt-1 font-bold text-[#1f1308]">
                        {w.kit.title}
                      </p>
                    )}
                    <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
                      {w.kit.inclusions.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-sm font-semibold text-[#1f1308]"
                        >
                          <CheckCircle2
                            size={16}
                            className="mt-px shrink-0 text-[#2fa86b]"
                          />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>

          {/* RIGHT: syllabus */}
          <aside className="min-w-0">
            <div
              className={`${PANEL} bg-[#fff7df] p-3 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto`}
            >
              <h3 className="font-luckiest px-1 pb-2 text-xl text-[#1f1308]">
                COURSE CONTENT
              </h3>

              {lessons.some((l) => l.kind === "intro") && (
                <LessonRow
                  lesson={lessons.find((l) => l.kind === "intro")!}
                  active={activeId === "intro"}
                  done={!!done.intro}
                  onSelect={setActiveId}
                />
              )}

              {modules.map((m, mi) => {
                const items = lessons.filter((l) => l.moduleIdx === mi);
                if (items.length === 0) return null;
                const finished = items.filter((l) => done[l.id]).length;
                return (
                  <div key={m.moduleNumber} className="mt-3">
                    <div className="flex items-center justify-between rounded-lg border-2 border-[#1f1308] bg-[#315bea] px-3 py-1.5 text-white">
                      <span className="font-luckiest text-base">
                        MODULE {m.moduleNumber}: {m.title}
                      </span>
                      <span className="text-xs font-bold">
                        {finished}/{items.length}
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-1.5">
                      {items.map((l) => (
                        <LessonRow
                          key={l.id}
                          lesson={l}
                          active={activeId === l.id}
                          done={!!done[l.id]}
                          onSelect={setActiveId}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
};

const LessonRow = ({
  lesson,
  active,
  done,
  onSelect,
}: {
  lesson: Lesson;
  active: boolean;
  done: boolean;
  onSelect: (id: string) => void;
}) => (
  <button
    type="button"
    onClick={() => onSelect(lesson.id)}
    aria-current={active ? "true" : undefined}
    className={`flex w-full items-center gap-2 rounded-lg border-2 border-[#1f1308] px-2.5 py-2 text-left transition-colors ${
      active ? "bg-[#ffd23f]" : "bg-white hover:bg-[#fff3e0]"
    }`}
  >
    {done ? (
      <CheckCircle2 size={18} className="shrink-0 text-[#2fa86b]" />
    ) : (
      <PlayCircle size={18} className="shrink-0 text-[#1f1308]" />
    )}
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-bold text-[#1f1308]">
        <span className="mr-1.5 text-xs text-gray-500">{lesson.label}</span>
        {lesson.title}
      </span>
      {!lesson.url && (
        <span className="text-[11px] font-semibold text-gray-500">
          Video coming soon
        </span>
      )}
    </span>
    {lesson.seconds > 0 && (
      <span className="shrink-0 text-xs font-semibold text-gray-600">
        {formatDuration(lesson.seconds)}
      </span>
    )}
  </button>
);

export default WorkshopLearningPage;
