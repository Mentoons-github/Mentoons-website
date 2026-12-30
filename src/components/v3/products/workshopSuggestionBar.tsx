import { useEffect, useRef, useState } from "react";
import type { TouchEvent } from "react";
import { ChevronDown } from "lucide-react";

/** Fire this on window before any programmatic scroll to a card. */
export const WORKSHOP_SNAP_EVENT = "workshop:snap";

const SUGGESTIONS = [
  { workshop: "Kalakriti", label: "Draw & Paint", bg: "#ffb066" },
  { workshop: "Instant Katha", label: "Tell Stories", bg: "#8fb0ff" },
  { workshop: "Comic Making", label: "Make Comics", bg: "#ffd23f" },
  { workshop: "Swar", label: "Make Music", bg: "#7fe3ae" },
  { workshop: "Hasyaras", label: "Laugh & Grow", bg: "#ff8f85" },
];

const EXTRA_PER_WORKSHOP = 3; // how many database items each workshop adds
const SKIP = /certificate|\bsessions\b/i; // too generic to suggest

const TOP_ZONE = 45;
const SHOW_AFTER = 24;
const HIDE_AFTER = 12;
const SWIPE = 28;

const normalize = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Bottom edge of the fixed or sticky navbar at the top of the screen. */
const findNavBottom = (own: HTMLElement | null): number | null => {
  for (const el of document.elementsFromPoint(window.innerWidth / 2, 2)) {
    if (own?.contains(el)) continue;
    let node: Element | null = el;
    while (node && node !== document.body) {
      const { position } = window.getComputedStyle(node);
      if (position === "fixed" || position === "sticky") {
        const r = node.getBoundingClientRect();
        if (r.width >= window.innerWidth * 0.9 && r.height < 200) {
          return Math.floor(r.bottom);
        }
      }
      node = node.parentElement;
    }
  }
  return null;
};

type Props = {
  workshops: { name: string; kit?: { inclusions: string[] } | null }[];
  enabled: boolean;
  activeName: string | null;
  top: number;
  onSelect: (name: string) => void;
};

const WorkshopSuggestionsBar = ({
  workshops,
  enabled,
  activeName,
  top,
  onSelect,
}: Props) => {
  const [open, setOpen] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const [navBottom, setNavBottom] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const getY = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return Math.max(0, Math.min(window.scrollY, max));
    };

    let lastY = getY();
    let travel = 0;
    let frame = 0;
    let lockTimer = 0;

    const unlockSoon = () => {
      window.clearTimeout(lockTimer);
      lockTimer = window.setTimeout(() => {
        lockTimer = 0;
        lastY = getY();
        travel = 0;
      }, 200);
    };

    const update = () => {
      frame = 0;
      const y = getY();
      const delta = y - lastY;
      lastY = y;
      setAtTop(y <= TOP_ZONE);

      const bottom = findNavBottom(rootRef.current);
      if (bottom !== null) setNavBottom(bottom);

      if (lockTimer) return unlockSoon();

      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      if (y <= TOP_ZONE) setOpen(false);
      else if (travel >= SHOW_AFTER) setOpen(true);
      else if (travel <= -HIDE_AFTER) setOpen(false);
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const onSnap = () => {
      setOpen(false);
      unlockSoon();
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener(WORKSHOP_SNAP_EVENT, onSnap);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener(WORKSHOP_SNAP_EVENT, onSnap);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(lockTimer);
    };
  }, []);

  const found = SUGGESTIONS.flatMap((item) => {
    const match = workshops.find(
      (w) => normalize(w.name) === normalize(item.workshop),
    );
    if (!match) return [];
    const extras = (match.kit?.inclusions ?? [])
      .filter((text) => !SKIP.test(text))
      .slice(0, EXTRA_PER_WORKSHOP);
    return [{ ...item, name: match.name, extras }];
  });

  // Main activities first, then database items, mixed across workshops.
  const chips = [
    ...found.map(({ label, name, bg }) => ({ label, name, bg })),
    ...Array.from({ length: EXTRA_PER_WORKSHOP }).flatMap((_, i) =>
      found.flatMap(({ extras, name, bg }) =>
        extras[i] ? [{ label: extras[i], name, bg }] : [],
      ),
    ),
  ];

  if (chips.length === 0) return null;

  const shown = enabled && !atTop;
  const expanded = shown && open;

  const onTouchStart = (e: TouchEvent) => {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const onTouchEnd = (e: TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dy) < SWIPE || Math.abs(dy) < Math.abs(dx)) return;
    setOpen(dy > 0);
  };

  return (
    <div
      ref={rootRef}
      style={{ top: navBottom ?? top }}
      className="pointer-events-none fixed inset-x-0 z-40 overflow-hidden pb-1 md:hidden"
    >
      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className={`border-b-[3px] border-[#1f1308] bg-[#fffdf7] text-[#1f1308] shadow-[0_3px_0_rgba(31,19,8,0.25)] transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none ${
          !shown
            ? "invisible -translate-y-full"
            : expanded
              ? "pointer-events-auto visible translate-y-0"
              : "pointer-events-auto visible translate-y-[calc(-100%+32px)]"
        }`}
      >
        <div id="workshop-suggestions" aria-hidden={!expanded} className="py-2">
          <p className="font-luckiest mb-1.5 px-3 text-sm leading-tight">
            Find your child's creative spark
          </p>

          <nav
            aria-label="Workshop activity suggestions"
            className="flex gap-2 overflow-x-auto overscroll-x-contain px-3 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {chips.map((chip) => (
              <button
                key={`${chip.name}-${chip.label}`}
                type="button"
                tabIndex={expanded ? 0 : -1}
                aria-label={`${chip.label}: ${chip.name}`}
                onClick={() => onSelect(chip.name)}
                style={{ background: chip.bg }}
                className={`font-luckiest shrink-0 whitespace-nowrap rounded-full border-2 border-[#1f1308] px-3.5 py-1.5 text-xs shadow-[2px_2px_0_#1f1308] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#315bea] active:translate-y-0.5 ${
                  activeName === chip.name ? "ring-2 ring-[#315bea]" : ""
                }`}
              >
                {chip.label}
              </button>
            ))}
          </nav>
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="workshop-suggestions"
          tabIndex={shown ? 0 : -1}
          onClick={() => setOpen((v) => !v)}
          className="font-luckiest flex h-8 w-full touch-none items-center justify-center gap-1 border-t-2 border-[#1f1308] bg-[#ffd23f] text-xs"
        >
          {expanded ? "Close" : "Explore activities"}
          <ChevronDown
            size={16}
            strokeWidth={3}
            aria-hidden="true"
            className={`transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
          />
        </button>
      </div>
    </div>
  );
};

export default WorkshopSuggestionsBar;
