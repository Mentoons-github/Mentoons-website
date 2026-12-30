import { useState, type CSSProperties } from "react";
import { useSearchParams, Link } from "react-router-dom";

/* Static page: no API calls, no login. All content lives in this file. */

interface Video {
  title: string;
  youtubeId: string;
  minutes: number;
}

interface WeekContent {
  color: string;
  theme: string;
  goal: string;
  activities: string[];
  materials: string[];
  homework: string;
  videos: Video[];
}

const WEEKS_PER_MONTH = 4;

const AGE_LABELS: Record<string, string> = {
  "6-12": "Ages 6–12",
  "13-19": "Ages 13–19",
};

/* Replace the text and each REPLACE_ID with a real YouTube video id. */
const WEEK_1: Record<string, WeekContent> = {
  Hasyaras: {
    color: "#e63b2e",
    theme: "Finding your laugh",
    goal: "Get comfortable laughing out loud and learn how a laugh starts in the body.",
    activities: [
      "Warm-up: breathing and silly sounds",
      "Laughter circle with the group",
      "Make a friend laugh using only a face",
    ],
    materials: ["A mirror", "Notebook and pencil"],
    homework: "Make one family member laugh and write down what worked.",
    videos: [
      { title: "Welcome to Hasyaras", youtubeId: "REPLACE_ID", minutes: 4 },
      {
        title: "Breathing and laughter warm-up",
        youtubeId: "REPLACE_ID",
        minutes: 8,
      },
    ],
  },
  "Instant Katha": {
    color: "#1f5fff",
    theme: "Every story has a start",
    goal: "Learn the three parts of a story: a character, a problem and an ending.",
    activities: [
      "Story dice game",
      "Build a character from three objects",
      "Tell a 1-minute story to the group",
    ],
    materials: ["Paper", "Coloured pens"],
    homework: "Tell a 1-minute story about your day at dinner.",
    videos: [
      {
        title: "Welcome to Instant Katha",
        youtubeId: "REPLACE_ID",
        minutes: 4,
      },
      {
        title: "Character, problem, ending",
        youtubeId: "REPLACE_ID",
        minutes: 9,
      },
    ],
  },
  Kalakriti: {
    color: "#f26a1b",
    theme: "Colours and shapes",
    goal: "Mix primary colours and turn simple shapes into a picture.",
    activities: [
      "Colour mixing with three paints",
      "Shape animals",
      "Recycled-paper DIY frame",
    ],
    materials: ["Poster colours", "Brushes", "Old newspaper", "Glue"],
    homework: "Paint one thing you can see from your window.",
    videos: [
      { title: "Welcome to Kalakriti", youtubeId: "REPLACE_ID", minutes: 4 },
      { title: "Mixing colours", youtubeId: "REPLACE_ID", minutes: 10 },
    ],
  },
  Swar: {
    color: "#2bb673",
    theme: "Feel the beat",
    goal: "Clap, count and keep a steady rhythm, then match a simple tune.",
    activities: ["Body percussion", "Echo clapping game", "Sing a 4-note tune"],
    materials: ["A table or pot to tap on", "Your voice"],
    homework: "Teach someone at home your clapping pattern.",
    videos: [
      { title: "Welcome to Swar", youtubeId: "REPLACE_ID", minutes: 4 },
      { title: "Rhythm basics", youtubeId: "REPLACE_ID", minutes: 9 },
    ],
  },
  "Comic Making": {
    color: "#e6a117",
    theme: "Panels and characters",
    goal: "Draw a character and tell a short joke across three panels.",
    activities: [
      "Draw a character with five shapes",
      "Plan three panels",
      "Add speech bubbles",
    ],
    materials: ["Plain paper", "Pencil", "Black pen"],
    homework: "Finish your three-panel comic and bring it next week.",
    videos: [
      { title: "Welcome to Comic Making", youtubeId: "REPLACE_ID", minutes: 4 },
      {
        title: "Your first three panels",
        youtubeId: "REPLACE_ID",
        minutes: 11,
      },
    ],
  },
};

const has = (obj: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);

const WorkshopWeeks = () => {
  // Optional: /workshop/week-1?workshop=Swar&age=13-19&months=3
  const [params] = useSearchParams();
  const workshopParam = params.get("workshop") ?? "";
  const ageParam = params.get("age") ?? "";
  const monthsParam = Number(params.get("months"));

  const workshop = has(WEEK_1, workshopParam) ? workshopParam : "Hasyaras";
  const age = has(AGE_LABELS, ageParam) ? ageParam : "6-12";
  const months = [1, 3, 6].includes(monthsParam) ? monthsParam : 3;

  const week = WEEK_1[workshop];
  const totalWeeks = months * WEEKS_PER_MONTH;

  const [activeVideo, setActiveVideo] = useState(0);
  const video = week.videos[activeVideo];
  const playable = !video.youtubeId.startsWith("REPLACE");

  return (
    <main className="wk" style={{ "--accent": week.color } as CSSProperties}>
      <Styles />

      <header className="wk-head">
        <div>
          <h1>Week 1: {week.theme}</h1>
          <p>
            {workshop} · {AGE_LABELS[age]} · {months}{" "}
            {months === 1 ? "month" : "months"} ({totalWeeks} weeks)
          </p>
        </div>
        <Link className="wk-cta" to="/">
          Back to home
        </Link>
      </header>

      <div className="wk-grid">
        <section className="wk-card wk-watch">
          <div className="wk-player">
            {playable ? (
              <iframe
                key={video.youtubeId}
                src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?rel=0`}
                title={video.title}
                loading="lazy"
                allow="encrypted-media; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <p>Video coming soon</p>
            )}
          </div>
          <ul className="wk-videos">
            {week.videos.map((v, i) => (
              <li key={v.title}>
                <button
                  type="button"
                  aria-pressed={i === activeVideo}
                  onClick={() => setActiveVideo(i)}
                >
                  <strong>{v.title}</strong>
                  <span>{v.minutes} min</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="wk-card wk-info">
          <h2>This week’s goal</h2>
          <p>{week.goal}</p>

          <h2>What we will do</h2>
          <ul className="wk-list">
            {week.activities.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>

          <h2>Keep these ready</h2>
          <ul className="wk-list">
            {week.materials.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>

          <h2>Homework</h2>
          <p>{week.homework}</p>
        </section>

        <aside className="wk-card wk-plan" aria-label="Your weeks">
          <h2>Your {totalWeeks} weeks</h2>
          <ol>
            {Array.from({ length: totalWeeks }, (_, i) => (
              <li key={i} className={i === 0 ? "open" : "locked"}>
                <strong>Week {i + 1}</strong>
                <span>{i === 0 ? "Open now" : "Coming soon"}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </main>
  );
};

const Styles = () => (
  <style>{`
@import url("https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;800&family=Nunito:wght@400;600;700&display=swap");

.wk { --ink:#1f1308; --paper:#fff8f0; --sun:#ffd23f; font-family:"Nunito",system-ui,sans-serif;
  color:var(--ink); background:var(--paper); height:100dvh; padding:12px 16px; box-sizing:border-box;
  display:grid; grid-template-rows:auto minmax(0,1fr); gap:12px; overflow:hidden; }
.wk *, .wk *::before, .wk *::after { box-sizing:border-box; }
.wk h1, .wk h2 { font-family:"Baloo 2",system-ui,sans-serif; margin:0; line-height:1.1; }

.wk-head { display:flex; justify-content:space-between; align-items:center; gap:16px; }
.wk-head h1 { font-size:clamp(1.4rem,2.6vw,2rem); font-weight:800; }
.wk-head p { margin:4px 0 0; font-size:.95rem; }

.wk-grid { display:grid; grid-template-columns:minmax(0,1.7fr) minmax(0,1fr) 200px; gap:14px; min-height:0; }
.wk-card { background:#fff; border:3px solid var(--ink); border-radius:12px; padding:14px;
  box-shadow:4px 4px 0 var(--ink); min-height:0; min-width:0; }
.wk-card h2 { font-size:1.1rem; font-weight:800; margin-bottom:6px; }
.wk-card h2:not(:first-child) { margin-top:14px; }
.wk-card p { margin:0; font-size:.95rem; }

.wk-watch { display:flex; flex-direction:column; gap:10px; }
.wk-player { flex:1; min-height:0; border:3px solid var(--ink); border-radius:10px; overflow:hidden;
  background:#f1e8dc; display:grid; place-items:center; font-weight:700; }
.wk-player iframe { width:100%; height:100%; border:0; }

.wk-videos { list-style:none; margin:0; padding:0; display:flex; gap:10px; flex-wrap:wrap; }
.wk-videos li { flex:1 1 200px; }
.wk-videos button { font:inherit; font-size:.9rem; width:100%; display:flex; justify-content:space-between; gap:10px;
  padding:8px 12px; border:3px solid var(--ink); border-radius:10px; background:#fff; color:var(--ink);
  cursor:pointer; text-align:left; }
.wk-videos button[aria-pressed="true"] { background:var(--accent); color:#fff; }

.wk-info, .wk-plan { overflow-y:auto; }
.wk-list { margin:0; padding-left:18px; display:grid; gap:3px; font-size:.95rem; }

.wk-plan ol { list-style:none; margin:0; padding:0; display:grid; gap:6px; }
.wk-plan li { display:flex; flex-direction:column; padding:6px 10px; border:3px solid var(--ink);
  border-radius:10px; background:#fff; line-height:1.2; }
.wk-plan li span { font-size:.82rem; color:#6b5a48; }
.wk-plan li.open { background:var(--sun); }
.wk-plan li.open span { color:var(--ink); font-weight:700; }
.wk-plan li.locked { opacity:.65; }

.wk-cta { flex:none; padding:8px 14px; background:var(--sun); color:var(--ink); border:3px solid var(--ink);
  border-radius:10px; font-weight:800; text-decoration:none; box-shadow:3px 3px 0 var(--ink); }
.wk button:focus-visible, .wk a:focus-visible { outline:4px solid var(--accent); outline-offset:2px; }

/* Phones and small tablets: one column, the page scrolls */
@media (max-width:900px) {
  .wk { height:auto; min-height:100dvh; overflow:visible; }
  .wk-grid { grid-template-columns:1fr; }
  .wk-player { flex:none; aspect-ratio:16/9; }
  .wk-info, .wk-plan { overflow:visible; }
}
`}</style>
);

export default WorkshopWeeks;
