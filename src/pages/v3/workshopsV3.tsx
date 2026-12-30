import {
  MessageSquare,
  ChevronRight,
  ChevronDown,
  Star,
  Mail,
  CheckCircle2,
  Hourglass,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode, RefObject } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, useUser } from "@clerk/clerk-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { api } from "@/api/axiosInstance/axiosInstance";
import { SLIDES } from "@/components/Workshop/banner/banner";
import {
  ALL_CATEGORY_ID,
  CATEGORY_FILTERS,
  classifyProduct,
} from "@/components/v3/products/shopByCategory";
import { feedbackSubmissions } from "@/api/feedback/feeedback";
import { useStatusModal } from "@/context/adda/statusModalContext";
import { useAuthModal } from "@/context/adda/authModalContext";
import { fetchProducts } from "@/redux/productSlice";
import type { AppDispatch, RootState } from "@/redux/store";
import type { ProductBase } from "@/types/productTypes";
import { getSellingPrice } from "@/components/v3/products/productFilters";
import { ProductType } from "@/utils/enum";
import WorkshopSuggestionsBar, {
  WORKSHOP_SNAP_EVENT,
} from "@/components/v3/products/workshopSuggestionBar";

type ModelBenefit = { title: string; description: string };
type ModelWhyChooseUs = { heading: string; description: string };

type ModelAgeGroup = {
  ageRange: "6-12" | "13-19" | "20+";
  serviceOverview?: string;
  benefits?: ModelBenefit[];
  image?: string | null;
};

type ModelWorkshop = {
  workshopName: string;
  overview?: string;
  whyChooseUs?: ModelWhyChooseUs[];
  ageGroups?: ModelAgeGroup[];
  logo?: string;
};

type ModelCategory = {
  _id: string;
  categoryName: string;
  subtitle?: string;
  description?: string;
  workshops?: ModelWorkshop[];
};

type ApiAgeGroup = {
  ageRange: "6-12" | "13-19";
  image: string;
  tagline: string;
  taglineDescription: string;
  about?: string[];
  tags?: string[];
  benefits?: ModelBenefit[];
};

type ApiPlan = {
  durationMonths: number;
  price: number;
};

type WorkshopKit = {
  number: number;
  heading: string;
  title: string;
  category: string;
  inclusions: string[];
};

type ApiWorkshop = {
  _id: string;
  name: string;
  subtitle: string;
  logo: string;
  isActive?: boolean;
  status: "live" | "coming_soon";
  displayOrder: number;
  whyChooseUs?: ModelWhyChooseUs[];
  plans?: ApiPlan[];
  kit?: WorkshopKit | null;
  ageGroups?: ApiAgeGroup[];
};

type WorkshopView = {
  name: string;
  src: string;
  alt: string;
  color: string;
  pattern: string;
  tag: string;
  tagBg: string;
  tagColor: string;
};

type AgeIndex = 0 | 1;

const WORKSHOPS_API = "/workshop/all";
const WORKSHOP_MAIL_API = "/workshop/mail-details";
const WORKSHOP_ENQUIRY_API = "/workshop/enquiry";

const PAGE_IMG = "/assets/v3/workshops/page";

const COLOR_OVERRIDES: Record<string, string> = {
  Kalakriti: "#f26a1b",
  Hasyaras: "#e63b2e",
};

const LIGHT_COLORS: Record<string, string> = {
  Hasyaras: "#ff8f85",
  "Instant Katha": "#8fb0ff",
  Kalakriti: "#ffb066",
  Swar: "#7fe3ae",
};

const FALLBACK_COLORS = ["#f26a1b", "#e63b2e", "#315bea", "#2fa86b"];
const NO_PATTERN = "linear-gradient(transparent, transparent)";

const WORKSHOP_SOUNDS: Record<string, string> = {
  Hasyaras: "/assets/v3/workshops/music/laugh.mp3",
  "Instant Katha": "/assets/v3/workshops/music/pageflip.mp3",
  Kalakriti: "/assets/v3/workshops/music/kalakriti.mp3",
  Swar: "/assets/v3/workshops/music/swar.mp3",
  "Comic Making": "/assets/v3/workshops/music/comic-making.mp3",
};
const FADE_MS = 600;
const BG_MUSIC = "/assets/v3/workshops/music/background.mp3";
const MUSIC_VOLUME = 0.25;
const MUSIC_DUCKED_VOLUME = 0.06;
const MUSIC_START_EVENTS = ["pointerdown", "keydown", "touchend"] as const;

const MASCOTS: Record<string, string> = {
  Hasyaras: "creative_boy",
  "Instant Katha": "digital_artist_girl",
  Kalakriti: "creative_girl",
  Swar: "music_boy",
  "Comic Making": "young_artist",
};

const getProductDetailPath = (product: ProductBase): string =>
  product.type === ProductType.TOONLAND
    ? `/mentoons-store/toonland-product/${product._id}`
    : `/mentoons-store/product/${product._id}`;

const STORE_PATH = "/products";
const COMICS_PATH = "/mentoons-comics";

const AGE_BUCKETS: [string[], string[]] = [
  ["6-12"],
  ["13-16", "17-19", "13-19"],
];

type WorkshopProductConfig = {
  label: string;
  match: string[];
  kind: "store" | "audio";
};

const WORKSHOP_PRODUCTS: Record<string, WorkshopProductConfig> = {
  "Comic Making": {
    label: "Colouring Books",
    match: ["coloring"],
    kind: "store",
  },
  "Instant Katha": {
    label: "Story Re-teller Cards",
    match: ["reteller"],
    kind: "store",
  },
  Kalakriti: { label: "Number Series", match: ["numberseries"], kind: "store" },
  Hasyaras: { label: "Pocket Series", match: ["pocketseries"], kind: "store" },
  Swar: { label: "Audio Comics", match: ["audiocomic"], kind: "audio" },
};

const NAV_OFFSET = 80;
const VIEW_PADDING = 16;
const HEADER_H = 120;

const FIT_HEIGHT = `calc(100vh - ${NAV_OFFSET}px - ${VIEW_PADDING * 2}px - ${HEADER_H}px)`;

const MIN_SENDING_MS = 1200;
const PHONE_REGEX = /^\+?[0-9]{10,15}$/;

const INTERESTS = [
  {
    emoji: "🎵",
    label: "Music and expression",
    short: "Music & expression",
    workshop: "Swar",
    bg: "#7fe3ae",
  },
  {
    emoji: "📖",
    label: "Comic Creation",
    short: "Comic Creation",
    workshop: "Comic Making",
    bg: "#ffb066",
  },
  {
    emoji: "🎨",
    label: "Art and creativity",
    short: "Art & creativity",
    workshop: "Kalakriti",
    bg: "#ffd23f",
  },
  {
    emoji: "📚",
    label: "Storytelling and imagination",
    short: "Storytelling",
    workshop: "Instant Katha",
    bg: "#8fb0ff",
  },
  {
    emoji: "💛",
    label: "Laughter Therapy",
    short: "Laughter Therapy",
    workshop: "Hasyaras",
    bg: "#ff8f85",
  },
] as const;

const AGES = ["6–12", "13–19"] as const;
const AGE_RANGES = ["6-12", "13-19"] as const;

const RATING_LABELS = [
  "Select a rating",
  "Needs improvement",
  "Fair",
  "Good",
  "Very good",
  "Excellent",
];

const EASE = [0.22, 1, 0.36, 1] as const;

const FACE_STYLE = {
  backfaceVisibility: "hidden",
  WebkitBackfaceVisibility: "hidden",
} as const;

const PANEL =
  "rounded-3xl border-4 border-[#1f1308] shadow-[8px_8px_0_#1f1308]";

const FORM_INPUT =
  "mt-1 w-full rounded-xl border-[3px] border-[#1f1308] bg-white p-3 outline-none focus:ring-2 focus:ring-[#f26a1b]";

const tint = (hex: string, amount = 0.45) => {
  const n = parseInt(hex.replace("#", ""), 16);
  const mix = (v: number) =>
    Math.round(v + (255 - v) * amount)
      .toString(16)
      .padStart(2, "0");
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`;
};

const normalizeText = (value: string) =>
  value
    .toLowerCase()
    .replace(/colour/g, "color")
    .replace(/[^a-z0-9]/g, "");

const getErrorMessage = (err: unknown, fallback: string): string => {
  const apiMessage = (
    err as { response?: { data?: { message?: string; error?: string } } }
  )?.response?.data;
  if (apiMessage?.message) return apiMessage.message;
  if (apiMessage?.error) return apiMessage.error;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
};

const padNumber = (n: number) => String(n).padStart(2, "0");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const extractList = (body: any): any[] => {
  const candidates = [
    body,
    body?.data,
    body?.workshops,
    body?.data?.workshops,
    body?.data?.data,
  ];
  return candidates.find(Array.isArray) ?? [];
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const normalizeKit = (raw: any): WorkshopKit | null => {
  if (!raw || typeof raw !== "object") return null;
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const inclusions: string[] = Array.isArray(raw.inclusions)
    ? raw.inclusions
        .filter((s: unknown): s is string => typeof s === "string")
        .map((s: string) => s.trim())
        .filter(Boolean)
    : [];
  const kit: WorkshopKit = {
    number: Number(raw.number) || 0,
    heading: text(raw.heading),
    title: text(raw.title),
    category: text(raw.category),
    inclusions,
  };
  return kit.heading || kit.title || kit.inclusions.length > 0 ? kit : null;
};
/* eslint-enable @typescript-eslint/no-explicit-any */

const mapAgeGroups = (
  groups: ModelAgeGroup[] | undefined,
  overview?: string,
): ApiAgeGroup[] =>
  (groups ?? [])
    .filter((g) => g.ageRange === "6-12" || g.ageRange === "13-19")
    .map((g) => ({
      ageRange: g.ageRange as "6-12" | "13-19",
      image: g.image ?? "",
      tagline: "",
      taglineDescription: "",
      about: [overview, g.serviceOverview].filter((t): t is string => !!t),
      tags: (g.benefits ?? []).map((b) => b.title),
      benefits: g.benefits ?? [],
    }));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const toApiWorkshops = (items: any[]): ApiWorkshop[] =>
  items.flatMap((item): ApiWorkshop[] => {
    if (!item || typeof item !== "object") return [];

    if (Array.isArray(item.workshops) && item.workshops.length > 0) {
      const cat = item as ModelCategory;
      return (cat.workshops ?? []).map((w) => ({
        _id: `${cat._id}:${w.workshopName}`,
        name: w.workshopName,
        subtitle: cat.subtitle ?? cat.categoryName,
        logo: w.logo ?? "",
        isActive: true,
        status: "live",
        displayOrder: 100,
        whyChooseUs: w.whyChooseUs ?? [],
        plans: [],
        kit: null,
        ageGroups: mapAgeGroups(w.ageGroups, w.overview),
      }));
    }

    if (item.workshopName) {
      return [
        {
          _id: String(item._id ?? item.workshopName),
          name: item.workshopName,
          subtitle: item.subtitle ?? item.categoryName ?? "",
          logo: item.logo ?? "",
          isActive: item.isActive !== false,
          status: "live",
          displayOrder: 100,
          whyChooseUs: item.whyChooseUs ?? [],
          plans: [],
          kit: null,
          ageGroups: mapAgeGroups(item.ageGroups, item.overview),
        },
      ];
    }

    if (item.name) {
      const order = Number(item.displayOrder);
      return [
        {
          _id: String(item._id ?? item.name),
          name: item.name,
          subtitle: item.subtitle ?? "",
          logo: item.logo ?? "",
          isActive: item.isActive !== false,
          status: item.status === "coming_soon" ? "coming_soon" : "live",
          displayOrder: Number.isFinite(order) ? order : 100,
          whyChooseUs: item.whyChooseUs ?? [],
          plans: item.plans ?? [],
          kit: normalizeKit(item.kit),
          ageGroups: (item.ageGroups ?? [])
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .filter(
              (g: any) => g?.ageRange === "6-12" || g?.ageRange === "13-19",
            )
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .map((g: any) => ({
              ageRange: g.ageRange,
              image: g.image ?? "",
              tagline: g.tagline ?? "",
              taglineDescription: g.taglineDescription ?? "",
              about: g.about ?? [],
              tags: g.tags ?? [],
              benefits: g.benefits ?? [],
            })),
        },
      ];
    }

    console.warn("Unrecognised workshop item shape:", item);
    return [];
  });

const sortWorkshops = (list: ApiWorkshop[]) =>
  [...list].sort(
    (a, b) =>
      Number(a.status === "coming_soon") - Number(b.status === "coming_soon") ||
      a.displayOrder - b.displayOrder ||
      a.name.localeCompare(b.name),
  );

const buildView = (workshop: ApiWorkshop, index: number): WorkshopView => {
  const match = SLIDES.find(
    (s) => normalizeText(s.name) === normalizeText(workshop.name),
  );
  const baseColor =
    match?.color ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length];
  return {
    name: workshop.name,
    src: workshop.logo || match?.src || "",
    alt: `${workshop.name} logo`,
    color: COLOR_OVERRIDES[workshop.name] ?? baseColor,
    pattern: match?.pattern ?? NO_PATTERN,
    tag: match?.tag ?? workshop.subtitle,
    tagBg: match?.tagBg ?? "#ffd23f",
    tagColor: match?.tagColor ?? "#1f1308",
  };
};

const matchesKeys = (value: string | undefined, keys: string[]) => {
  const v = normalizeText(value ?? "");
  return !!v && keys.some((k) => v.includes(k));
};

const findStoreCategory = (cfg: WorkshopProductConfig) =>
  CATEGORY_FILTERS.find(
    (c) =>
      c.id !== ALL_CATEGORY_ID &&
      (matchesKeys(c.label, cfg.match) || matchesKeys(c.id, cfg.match)),
  );

const productsFor = (
  products: ProductBase[],
  workshop: string,
  age: AgeIndex,
) => {
  const cfg = WORKSHOP_PRODUCTS[workshop];
  if (!cfg) return { all: [] as ProductBase[], forAge: [] as ProductBase[] };
  let all: ProductBase[];
  if (cfg.kind === "audio") {
    all = products.filter((p) => p.type === "audio comic");
  } else {
    const category = findStoreCategory(cfg);
    all = products.filter((p) => {
      const c = classifyProduct(p);
      if (category && c?.id === category.id) return true;
      if (matchesKeys(c?.label, cfg.match)) return true;
      return matchesKeys(p.title, cfg.match);
    });
  }
  all = all.filter((p) => !!p.productImages?.[0]?.imageUrl);
  const forAge = all.filter((p) =>
    AGE_BUCKETS[age].includes(p.ageCategory ?? ""),
  );
  return { all, forAge };
};

const AgePills = ({
  age,
  onChange,
  compact = false,
}: {
  age: AgeIndex;
  onChange: (age: AgeIndex) => void;
  compact?: boolean;
}) => (
  <div role="group" aria-label="Choose age group" className="flex gap-3">
    {AGES.map((a, i) => (
      <button
        key={a}
        type="button"
        aria-pressed={age === i}
        onClick={() => onChange(i as AgeIndex)}
        className={`font-luckiest rounded-full border-[3px] border-[#1f1308] text-[#1f1308] transition-all duration-150 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#e63b2e] ${
          compact ? "px-4 py-1 text-base" : "px-6 py-2 text-xl"
        } ${
          age === i
            ? "translate-x-0.5 translate-y-0.5 bg-[#ffd23f] shadow-[1px_1px_0_#1f1308]"
            : "bg-white shadow-[4px_4px_0_#1f1308] hover:-translate-y-0.5"
        }`}
      >
        AGES {a}
      </button>
    ))}
  </div>
);

const WorkshopHero = ({
  heroRef,
  age,
  onAgeChange,
  soundOn,
  onSoundToggle,
}: {
  heroRef: RefObject<HTMLElement>;
  age: AgeIndex;
  onAgeChange: (age: AgeIndex) => void;
  soundOn: boolean;
  onSoundToggle: () => void;
}) => {
  const reduce = useReducedMotion();
  return (
    <header ref={heroRef} className="relative">
      <img
        src="/assets/home/psychologist-developed.png"
        alt="Carefully crafted by psychologists"
        className="pointer-events-none absolute -right-1 -top-7 z-20 h-auto w-20 rotate-6 drop-shadow-[3px_3px_0_rgba(0,0,0,0.55)] sm:-right-3 sm:-top-9 sm:w-28 lg:w-32"
      />

      <div
        className={`${PANEL} grid items-center gap-4 bg-[#315bea] p-5 sm:p-8 lg:grid-cols-[5fr_6fr]`}
      >
        <div className="text-center lg:text-left">
          <motion.h1
            initial={reduce ? false : { opacity: 0, scale: 0.9, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 180, damping: 14 }}
            className="font-luckiest text-5xl leading-[1.05] text-white [text-shadow:4px_4px_0_#1f1308] sm:text-6xl xl:text-7xl"
          >
            WORKSHOPS BY MENTOONS
          </motion.h1>
          <p className="font-luckiest mt-4 inline-block -rotate-1 rounded-2xl border-[3px] border-[#1f1308] bg-[#ffd23f] px-4 py-2 text-lg text-[#1f1308] shadow-[3px_3px_0_#1f1308] sm:text-xl">
            Developed and delivered by psychologists
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 lg:justify-start">
            <AgePills age={age} onChange={onAgeChange} />
            <div className="group relative">
              <button
                type="button"
                aria-pressed={soundOn}
                aria-label={
                  soundOn ? "Mute workshop sounds" : "Unmute workshop sounds"
                }
                onClick={onSoundToggle}
                className="grid h-11 w-11 place-items-center rounded-full border-[3px] border-[#1f1308] bg-white text-[#1f1308] shadow-[4px_4px_0_#1f1308] transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#e63b2e]"
              >
                {soundOn ? (
                  <Volume2 size={20} strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  <VolumeX size={20} strokeWidth={2.5} aria-hidden="true" />
                )}
              </button>
              <span
                aria-hidden="true"
                className="font-luckiest pointer-events-none absolute left-1/2 top-full z-30 mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg border-2 border-[#1f1308] bg-[#ffd23f] px-2.5 py-0.5 text-sm text-[#1f1308] opacity-0 shadow-[2px_2px_0_#1f1308] transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
              >
                {soundOn ? "MUTE" : "UNMUTE"}
              </span>
            </div>
          </div>
        </div>

        <motion.img
          src={`${PAGE_IMG}/workshop_illustration.webp`}
          alt="Children painting, reading, drawing and playing music"
          initial={reduce ? false : { scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 160, damping: 16 }}
          className="h-auto w-full"
        />
      </div>
    </header>
  );
};

const InterestStickers = ({ reduceMotion }: { reduceMotion: boolean }) => (
  <ul
    className="mx-auto mt-8 hidden max-w-5xl flex-wrap justify-center gap-2.5 md:flex"
    aria-label="What our workshops build"
  >
    {INTERESTS.map((it, i) => (
      <motion.li
        key={it.label}
        aria-label={`${it.workshop}: ${it.label}`}
        title={`${it.workshop}: ${it.label}`}
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        whileHover={reduceMotion ? undefined : { y: -3, scale: 1.03 }}
        transition={{
          type: "spring",
          stiffness: 300,
          damping: 24,
          delay: reduceMotion ? 0 : i * 0.06,
        }}
        className="font-luckiest flex items-center gap-1.5 rounded-xl border-[3px] border-[#1f1308] px-3 py-1.5 text-xs leading-tight text-[#1f1308] shadow-[3px_3px_0_#1f1308] sm:text-sm"
        style={{ background: it.bg }}
      >
        <span aria-hidden="true" className="shrink-0 text-base">
          {it.emoji}
        </span>
        <span>
          {it.workshop} · {it.short}
        </span>
      </motion.li>
    ))}
  </ul>
);

const StickyAgeBar = ({
  visible,
  age,
  onChange,
}: {
  visible: boolean;
  age: AgeIndex;
  onChange: (age: AgeIndex) => void;
}) => (
  <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center">
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 26 }}
          className="pointer-events-auto rounded-full border-[3px] border-[#1f1308] bg-[#fff7df] p-2 shadow-[4px_4px_0_#1f1308]"
        >
          <AgePills age={age} onChange={onChange} compact />
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);

const WorkshopMascot = ({
  name,
  side,
}: {
  name: string;
  side: "left" | "right";
}) => {
  const img = MASCOTS[name];
  if (!img) return null;
  return (
    <img
      src={`${PAGE_IMG}/${img}.webp`}
      alt=""
      loading="lazy"
      className={`pointer-events-none absolute bottom-[calc(100%-18px)] z-20 h-24 w-auto sm:h-36 ${
        side === "left" ? "left-3 sm:left-10" : "right-24 sm:right-36"
      } ${
        img === "young_artist"
          ? "rotate-3 rounded-xl border-4 border-[#1f1308]"
          : ""
      }`}
    />
  );
};

const ClassroomPhoto = () => (
  <img
    src={`${PAGE_IMG}/workshop_classroom.webp`}
    alt="A mentor showing children how to draw a comic"
    loading="lazy"
    className={`${PANEL} w-72 shrink-0 -rotate-2 sm:w-96`}
  />
);

const WorkshopSkeletons = () => (
  <div className="mt-10 space-y-10" role="status" aria-live="polite">
    {[0, 1, 2].map((i) => (
      <div
        key={i}
        className="h-28 animate-pulse rounded-2xl border-[4px] border-[#1f1308] bg-white/70 shadow-[8px_8px_0_#1f1308]"
      />
    ))}
    <span className="sr-only">Loading workshops…</span>
  </div>
);

const KitToggle = ({
  kit,
  open,
  color,
  controlsId,
  reduceMotion,
  onToggle,
}: {
  kit: WorkshopKit;
  open: boolean;
  color: string;
  controlsId: string;
  reduceMotion: boolean;
  onToggle: () => void;
}) => (
  <motion.button
    type="button"
    aria-expanded={open}
    aria-controls={controlsId}
    onClick={(e) => {
      e.stopPropagation();
      onToggle();
    }}
    whileHover={reduceMotion ? undefined : { y: -2 }}
    whileTap={{ scale: 0.95, x: 2, y: 2 }}
    className="font-luckiest inline-flex w-max max-w-full shrink-0 items-center gap-2 rounded-xl border-[3px] border-[#1f1308] bg-white px-3 py-1.5 text-left text-sm leading-tight text-[#1f1308] shadow-[3px_3px_0_#1f1308] sm:text-base"
  >
    {kit.number > 0 && (
      <span
        className="shrink-0 rounded-md border-2 border-[#1f1308] px-1.5 text-xs text-white"
        style={{ background: color }}
      >
        {padNumber(kit.number)}
      </span>
    )}
    <span className="whitespace-normal break-normal [overflow-wrap:normal]">
      {kit.heading || "WHAT YOU GET"}
    </span>
    <motion.span
      aria-hidden="true"
      className="shrink-0"
      animate={{ rotate: open ? 180 : 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
    >
      <ChevronDown size={18} strokeWidth={3} />
    </motion.span>
  </motion.button>
);

const WorkshopKitCard = ({
  kit,
  color,
}: {
  kit: WorkshopKit;
  color: string;
}) => (
  <div className="rounded-xl border-[3px] border-[#1f1308] bg-white p-4 shadow-[5px_5px_0_#1f1308]">
    <div className="flex flex-wrap items-start gap-3">
      {kit.number > 0 && (
        <span
          className="font-luckiest grid h-12 w-12 shrink-0 place-items-center rounded-lg border-[3px] border-[#1f1308] text-2xl text-white shadow-[3px_3px_0_#1f1308]"
          style={{ background: color }}
        >
          {padNumber(kit.number)}
        </span>
      )}
      <div className="min-w-0 flex-1">
        {kit.heading && (
          <h4 className="font-luckiest text-2xl leading-tight text-[#1f1308] [text-shadow:2px_2px_0_#f26a1b] sm:text-3xl">
            {kit.heading}
          </h4>
        )}
        {kit.title && (
          <p className="mt-0.5 text-base font-bold leading-snug text-[#1f1308]">
            {kit.title}
          </p>
        )}
      </div>
      {kit.category && (
        <span
          className="font-luckiest shrink-0 rounded-full border-2 border-[#1f1308] px-3 py-0.5 text-sm text-white shadow-[2px_2px_0_#1f1308]"
          style={{ background: color }}
        >
          {kit.category}
        </span>
      )}
    </div>

    {kit.inclusions.length > 0 && (
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {kit.inclusions.map((item) => (
          <li
            key={item}
            className="flex items-start gap-2 text-sm font-semibold leading-snug text-[#1f1308]"
          >
            <CheckCircle2
              size={17}
              strokeWidth={2.5}
              className="mt-px shrink-0"
              style={{ color }}
              aria-hidden="true"
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    )}
  </div>
);

const ComingSoonCard = ({
  slide,
  workshop,
  reduceMotion,
  cardRef,
  side,
  onEnquire,
}: {
  slide: WorkshopView;
  workshop: ApiWorkshop;
  reduceMotion: boolean;
  cardRef: (el: HTMLElement | null) => void;
  side: "left" | "right";
  onEnquire: () => void;
}) => (
  <motion.article
    ref={cardRef}
    initial={{ opacity: 0, y: 38, scale: 0.97 }}
    whileInView={{ opacity: 1, y: 0, scale: 1 }}
    viewport={{ once: true, amount: 0.1 }}
    whileHover={reduceMotion ? undefined : { y: -4 }}
    transition={{ duration: 0.5, ease: EASE }}
    className="relative rounded-2xl border-[4px] border-[#1f1308] shadow-[8px_8px_0_#1f1308]"
  >
    <WorkshopMascot name={workshop.name} side={side} />
    <div
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[12px]"
      style={{
        background: `${slide.pattern}, ${LIGHT_COLORS[workshop.name] ?? tint(slide.color)}`,
      }}
    />
    <span
      className="slide-tag font-luckiest"
      style={{ background: slide.tagBg, color: slide.tagColor }}
    >
      {slide.tag}
    </span>

    <div className="relative z-10 flex flex-col gap-4 p-4 md:flex-row md:items-center">
      <div className="flex items-center gap-4">
        <img
          src={slide.src}
          alt={slide.alt}
          className="h-20 w-20 rounded-lg border-[3px] border-[#1f1308] bg-white object-contain"
        />
        <span>
          <span className="font-luckiest block text-4xl leading-none text-[#1f1308] [text-shadow:2px_2px_0_#ffffff] sm:text-5xl">
            {workshop.name}
          </span>
          <span className="block text-base font-bold text-[#1f1308] sm:text-lg">
            {workshop.subtitle}
          </span>
          <span className="font-luckiest mt-1.5 inline-flex -rotate-2 items-center gap-1 rounded-full border-2 border-[#1f1308] bg-[#ffd23f] px-2.5 py-0.5 text-xs text-[#1f1308] shadow-[2px_2px_0_#1f1308] sm:text-sm">
            <Hourglass size={13} strokeWidth={3} aria-hidden="true" />
            COMING SOON
          </span>
        </span>
      </div>

      <div className="rounded-xl border-[3px] border-[#1f1308] bg-white/95 p-3 shadow-[4px_4px_0_#1f1308] md:ml-auto md:mr-6 md:mt-3 md:w-[min(360px,40%)]">
        <p className="text-sm font-semibold leading-snug text-[#1f1308]">
          {workshop.name} is coming soon. For more details, enquire with us and
          we'll let you know as soon as it opens.
        </p>
        <motion.button
          type="button"
          onClick={onEnquire}
          whileHover={reduceMotion ? undefined : { y: -2 }}
          whileTap={{ scale: 0.95, x: 2, y: 2 }}
          className="font-luckiest mt-3 flex w-full items-center justify-center gap-2 rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] py-2 text-lg text-[#1f1308] shadow-[4px_4px_0_#1f1308]"
        >
          <Mail size={18} strokeWidth={2.5} aria-hidden="true" />
          ENQUIRE NOW
        </motion.button>
      </div>
    </div>
  </motion.article>
);
type FlipCardProps = {
  slide: WorkshopView;
  color: string;
  label: string;
  products: ProductBase[];
  shopLabel: string;
  flipped: boolean;
  reduceMotion: boolean;
  onToggle: () => void;
  onShop: () => void;
  onProductClick: (product: ProductBase) => void;
};

const WorkshopFlipCard = ({
  slide,
  color,
  label,
  products,
  shopLabel,
  flipped,
  reduceMotion,
  onToggle,
  onShop,
  onProductClick,
}: FlipCardProps) => {
  const backTab = flipped ? 0 : -1;
  return (
    <div
      className="relative aspect-square w-full max-w-[340px] md:aspect-auto md:min-h-0 md:max-w-none md:flex-1"
      style={{ perspective: 1200 }}
    >
      <motion.div
        className="relative h-full w-full"
        style={{ transformStyle: "preserve-3d" }}
        initial={false}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : { type: "spring", stiffness: 140, damping: 18 }
        }
      >
        <button
          type="button"
          onClick={onToggle}
          tabIndex={flipped ? -1 : 0}
          aria-hidden={flipped}
          aria-label={`Flip ${slide.name} to see ${label}`}
          className="group absolute inset-0 overflow-hidden rounded-2xl border-[3px] border-[#1f1308] bg-white shadow-[5px_5px_0_#1f1308]"
          style={FACE_STYLE}
        >
          <img
            src={slide.src}
            alt={slide.alt}
            className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
          />
          <span className="font-luckiest absolute bottom-2 right-2 rounded-full border-2 border-[#1f1308] bg-[#ffd23f] px-2.5 py-0.5 text-sm text-[#1f1308] shadow-[2px_2px_0_#1f1308]">
            FLIP ME ↻
          </span>
        </button>

        <div
          aria-hidden={!flipped}
          className="absolute inset-0 flex flex-col gap-2 overflow-hidden rounded-2xl border-[3px] border-[#1f1308] p-3 shadow-[5px_5px_0_#1f1308]"
          style={{
            ...FACE_STYLE,
            transform: "rotateY(180deg)",
            background: `${slide.pattern}, ${color}`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-luckiest text-xl leading-tight text-white [text-shadow:2px_2px_0_#1f1308] sm:text-2xl">
              {label}
            </span>
            <button
              type="button"
              onClick={onToggle}
              tabIndex={backTab}
              aria-label="Flip back"
              className="shrink-0 rounded-full border-2 border-[#1f1308] bg-white px-2 text-lg font-bold text-[#1f1308] shadow-[2px_2px_0_#1f1308]"
            >
              ↺
            </button>
          </div>

          <div
            className={`grid min-h-0 flex-1 gap-2 ${
              products.length > 1 ? "grid-cols-2" : "grid-cols-1"
            } ${products.length > 2 ? "grid-rows-2" : "grid-rows-1"}`}
          >
            {products.length > 0 ? (
              products.map((p, idx) => (
                <motion.button
                  key={p._id}
                  type="button"
                  tabIndex={backTab}
                  onClick={() => onProductClick(p)}
                  initial={false}
                  animate={
                    flipped
                      ? { opacity: 1, scale: 1 }
                      : { opacity: 0, scale: 0.85 }
                  }
                  transition={{
                    delay: flipped && !reduceMotion ? 0.25 + idx * 0.07 : 0,
                    duration: 0.25,
                  }}
                  className="relative min-h-0 overflow-hidden rounded-xl border-2 border-[#1f1308] bg-[#fff3e0] shadow-[3px_3px_0_#1f1308] transition-transform hover:-translate-y-0.5"
                >
                  <img
                    src={p.productImages?.[0]?.imageUrl}
                    alt={p.title}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 line-clamp-1 border-t-2 border-[#1f1308] bg-white/95 px-1 py-0.5 text-[11px] font-bold text-[#1f1308]">
                    {p.title}
                  </span>
                </motion.button>
              ))
            ) : (
              <button
                type="button"
                tabIndex={backTab}
                onClick={onShop}
                className="font-luckiest flex items-center justify-center rounded-xl border-2 border-dashed border-[#1f1308] bg-white/90 p-3 text-center text-lg text-[#1f1308]"
              >
                See {label} in our store
              </button>
            )}
          </div>

          <motion.button
            type="button"
            tabIndex={backTab}
            onClick={onShop}
            whileTap={{ scale: 0.95 }}
            className="font-luckiest rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] py-1.5 text-lg text-[#1f1308] shadow-[3px_3px_0_#1f1308]"
          >
            {shopLabel}
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
};

const ModalShell = ({
  open,
  onClose,
  labelledBy,
  busy = false,
  panelClassName,
  children,
}: {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  busy?: boolean;
  panelClassName: string;
  children: ReactNode;
}) => {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, busy, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            if (!busy) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            aria-busy={busy}
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 24 }}
            transition={{ duration: reduceMotion ? 0 : 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative max-h-[90dvh] w-full overflow-y-auto ${panelClassName}`}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const CloseButton = ({
  label,
  onClick,
  className = "rounded-full",
}: {
  label: string;
  onClick: () => void;
  className?: string;
}) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className={`absolute right-3 top-3 z-10 border-2 border-[#1f1308] bg-white px-3 py-1 text-xl font-bold shadow-[2px_2px_0_#1f1308] ${className}`}
  >
    ×
  </button>
);

const ProductModal = ({
  product,
  color,
  reduceMotion,
  onClose,
  onView,
}: {
  product: ProductBase | null;
  color: string;
  reduceMotion: boolean;
  onClose: () => void;
  onView: (product: ProductBase) => void;
}) => (
  <ModalShell
    open={!!product}
    onClose={onClose}
    labelledBy="workshop-product-title"
    panelClassName="max-w-sm rounded-3xl border-4 border-[#1f1308] bg-[#fff7df] p-4 shadow-[8px_8px_0_#1f1308] sm:p-5"
  >
    {product && (
      <>
        <CloseButton label="Close product" onClick={onClose} />

        <div className="relative aspect-square w-full overflow-hidden rounded-2xl border-[3px] border-[#1f1308] bg-[#fff3e0]">
          {product.ageCategory && (
            <span
              className="font-luckiest absolute left-2 top-2 z-10 rounded-full border-2 border-[#1f1308] px-2.5 py-0.5 text-xs text-white"
              style={{ background: color }}
            >
              {product.ageCategory} yrs
            </span>
          )}
          <img
            src={product.productImages?.[0]?.imageUrl}
            alt={product.title}
            className="h-full w-full object-contain p-1"
          />
        </div>

        <h3
          id="workshop-product-title"
          className="font-luckiest mt-4 text-2xl leading-tight text-[#1f1308]"
        >
          {product.title}
        </h3>

        <div className="mt-2 flex flex-wrap items-baseline gap-2">
          {product.price === 0 ? (
            <span className="font-luckiest rounded-md border-2 border-[#1f1308] bg-[#7fe3ae] px-2 text-xl text-[#1f1308]">
              Free
            </span>
          ) : (
            <>
              <span className="font-luckiest text-3xl text-[#1f1308]">
                ₹{getSellingPrice(product)}
              </span>
              {!!product.mrp && product.mrp > getSellingPrice(product) && (
                <span className="text-base font-bold text-gray-500 line-through">
                  ₹{product.mrp}
                </span>
              )}
            </>
          )}
        </div>

        <motion.button
          type="button"
          onClick={() => onView(product)}
          whileHover={reduceMotion ? undefined : { y: -2 }}
          whileTap={{ scale: 0.96, x: 2, y: 2 }}
          className="font-luckiest mt-4 w-full rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] py-3 text-lg text-[#1f1308] shadow-[4px_4px_0_#1f1308] sm:text-xl"
        >
          VIEW PRODUCT DETAILS →
        </motion.button>
      </>
    )}
  </ModalShell>
);

const MailSending = ({
  workshop,
  email,
  reduceMotion,
}: {
  workshop: string;
  email: string;
  reduceMotion: boolean;
}) => (
  <motion.div
    key="sending"
    role="status"
    aria-live="polite"
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.95 }}
    transition={{ duration: 0.2 }}
    className="flex flex-col items-center py-6 text-center"
  >
    <div className="relative flex h-28 w-full items-center justify-center">
      {!reduceMotion && (
        <div className="absolute right-1/2 top-1/2 mr-12 flex -translate-y-1/2 flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="block h-1 rounded-full bg-[#1f1308]/30"
              style={{ width: 28 - i * 6, marginLeft: i * 6 }}
              animate={{ opacity: [0, 1, 0], x: [10, -18] }}
              transition={{
                duration: 0.8,
                delay: i * 0.18,
                repeat: Infinity,
                ease: "easeOut",
              }}
            />
          ))}
        </div>
      )}
      <motion.div
        className="relative flex h-20 w-20 items-center justify-center rounded-2xl border-[3px] border-[#1f1308] bg-[#ffd23f] shadow-[4px_4px_0_#1f1308]"
        animate={
          reduceMotion
            ? undefined
            : { y: [0, -10, 0], rotate: [-6, 6, -6], x: [0, 6, 0] }
        }
        transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
      >
        <Mail size={40} strokeWidth={2.5} className="text-[#1f1308]" />
      </motion.div>
    </div>
    <p className="font-luckiest mt-2 flex items-end gap-1 text-2xl text-[#1f1308]">
      SENDING YOUR MAIL
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
          transition={{
            duration: 0.6,
            delay: i * 0.15,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        >
          .
        </motion.span>
      ))}
    </p>
    <p className="mt-2 text-sm font-semibold text-[#1f1308]">
      Packing {workshop} details for{" "}
      <span className="break-all font-bold text-[#e63b2e]">{email}</span>
    </p>
  </motion.div>
);

const MailSuccess = ({
  workshop,
  email,
  reduceMotion,
  onDone,
}: {
  workshop: string;
  email: string;
  reduceMotion: boolean;
  onDone: () => void;
}) => {
  const bursts = ["✦", "★", "✿", "✧", "★", "✦"];
  return (
    <motion.div
      key="success"
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
      className="flex flex-col items-center py-4 text-center"
    >
      <div className="relative flex h-28 w-28 items-center justify-center">
        {!reduceMotion &&
          bursts.map((b, i) => {
            const angle = (i / bursts.length) * Math.PI * 2;
            return (
              <motion.span
                key={i}
                aria-hidden="true"
                className="absolute text-xl font-black text-[#f26a1b]"
                initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                animate={{
                  opacity: [0, 1, 0],
                  x: Math.cos(angle) * 58,
                  y: Math.sin(angle) * 58,
                  scale: 1,
                }}
                transition={{ duration: 0.9, delay: 0.15, ease: "easeOut" }}
              >
                {b}
              </motion.span>
            );
          })}
        <motion.div
          initial={reduceMotion ? false : { scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 320, damping: 14 }}
          className="flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-[#1f1308] bg-[#7fe3ae] shadow-[4px_4px_0_#1f1308]"
        >
          <CheckCircle2
            size={44}
            strokeWidth={2.5}
            className="text-[#1f1308]"
          />
        </motion.div>
      </div>
      <h3
        id="workshop-form-title"
        className="font-luckiest mt-3 text-3xl text-[#e63b2e]"
      >
        MAIL SENT!
      </h3>
      <p className="mt-2 font-semibold text-[#1f1308]">
        We've sent the {workshop} workshop details to
      </p>
      <p className="mt-1 break-all font-bold text-[#1f1308]">{email}</p>
      <p className="mt-2 text-xs font-semibold text-gray-600">
        Can't find it? Check your spam or promotions folder.
      </p>
      <motion.button
        type="button"
        autoFocus
        onClick={onDone}
        whileHover={reduceMotion ? undefined : { y: -2 }}
        whileTap={{ scale: 0.95, x: 2, y: 2 }}
        className="font-luckiest mt-5 rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] px-8 py-2 text-lg text-[#1f1308] shadow-[4px_4px_0_#1f1308]"
      >
        DONE
      </motion.button>
    </motion.div>
  );
};

const MailModal = ({
  workshop,
  age,
  reduceMotion,
  onClose,
}: {
  workshop: string | null;
  age: AgeIndex;
  reduceMotion: boolean;
  onClose: () => void;
}) => {
  const { user } = useUser();
  const fullName = user?.fullName ?? "";
  const primaryEmail = user?.primaryEmailAddress?.emailAddress ?? "";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!workshop) return;
    setError("");
    setSuccess(false);
    setSentTo("");
  }, [workshop]);

  useEffect(() => {
    if (!workshop) return;
    setName((prev) => prev || fullName);
    setEmail((prev) => prev || primaryEmail);
  }, [workshop, fullName, primaryEmail]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || !workshop) return;
    setError("");
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName || !trimmedEmail) {
      setError("Please enter your name and email address.");
      return;
    }
    setSentTo(trimmedEmail);
    setSubmitting(true);
    try {
      const [response] = await Promise.all([
        api.post(WORKSHOP_MAIL_API, {
          name: trimmedName,
          email: trimmedEmail,
          workshop,
          ageGroup: AGE_RANGES[age],
        }),
        new Promise((resolve) => setTimeout(resolve, MIN_SENDING_MS)),
      ]);
      if (response.data?.success === false) {
        throw new Error(
          response.data?.message ||
            "Unable to send the email. Please try again.",
        );
      }
      setSuccess(true);
      setName("");
      setEmail("");
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to send the email. Please try again."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={!!workshop}
      onClose={onClose}
      busy={submitting}
      labelledBy="workshop-form-title"
      panelClassName="max-w-md rounded-3xl border-4 border-[#1f1308] bg-[#fff7df] p-6 shadow-[8px_8px_0_#1f1308] sm:p-8"
    >
      {workshop && (
        <>
          {!submitting && <CloseButton label="Close form" onClick={onClose} />}

          {!success && (
            <>
              <h2
                id="workshop-form-title"
                className="font-luckiest flex items-center gap-2 pr-8 text-3xl text-[#e63b2e]"
              >
                <Mail
                  size={28}
                  strokeWidth={2.5}
                  className="shrink-0 text-[#1f5fff]"
                  aria-hidden="true"
                />
                MAIL ME {workshop.toUpperCase()} DETAILS!
              </h2>
              <span className="font-luckiest mt-2 inline-block rounded-full border-2 border-[#1f1308] bg-white px-3 py-0.5 text-sm text-[#1f1308]">
                AGES {AGES[age]}
              </span>
            </>
          )}

          <AnimatePresence mode="wait" initial={false}>
            {submitting ? (
              <MailSending
                key="sending"
                workshop={workshop}
                email={sentTo}
                reduceMotion={reduceMotion}
              />
            ) : success ? (
              <MailSuccess
                key="success"
                workshop={workshop}
                email={sentTo}
                reduceMotion={reduceMotion}
                onDone={onClose}
              />
            ) : (
              <motion.form
                key="form"
                onSubmit={handleSubmit}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="mt-4 space-y-4"
              >
                <p className="text-sm font-semibold text-[#1f1308]">
                  We'll email you everything about this workshop: what it
                  covers, the skills it builds and how to join. For children,
                  please use a parent or guardian’s contact details.
                </p>
                <label className="block font-bold text-[#1f1308]">
                  Full Name
                  <input
                    autoFocus
                    required
                    autoComplete="name"
                    maxLength={100}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Enter your full name"
                    className={FORM_INPUT}
                  />
                </label>
                <label className="block font-bold text-[#1f1308]">
                  Email Address
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    maxLength={254}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="Enter your email address"
                    className={FORM_INPUT}
                  />
                </label>
                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border-2 border-red-700 bg-red-50 px-3 py-2 text-sm font-bold text-red-700"
                  >
                    {error}
                  </p>
                )}
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  className="font-luckiest flex w-full items-center justify-center gap-2 rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] py-3 text-xl text-[#1f1308] shadow-[4px_4px_0_#1f1308]"
                >
                  <Mail size={20} strokeWidth={2.5} aria-hidden="true" />
                  MAIL ME THE DETAILS
                </motion.button>
              </motion.form>
            )}
          </AnimatePresence>
        </>
      )}
    </ModalShell>
  );
};

const EnquiryModal = ({
  workshop,
  defaultAge,
  onClose,
}: {
  workshop: string | null;
  defaultAge: AgeIndex;
  onClose: () => void;
}) => {
  const { user } = useUser();
  const fullName = user?.fullName ?? "";
  const primaryEmail = user?.primaryEmailAddress?.emailAddress ?? "";

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });
  const [age, setAge] = useState<AgeIndex>(defaultAge);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!workshop) return;
    setError("");
    setSuccess("");
    setAge(defaultAge);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workshop]);

  useEffect(() => {
    if (!workshop) return;
    setForm((prev) => ({
      ...prev,
      name: prev.name || fullName,
      email: prev.email || primaryEmail,
    }));
  }, [workshop, fullName, primaryEmail]);

  const update =
    (field: keyof typeof form) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || !workshop) return;
    setError("");
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.replace(/[\s()-]/g, ""),
      message: form.message.trim(),
    };
    if (!payload.name || !payload.email || !payload.phone) {
      setError("Enter your name, email and phone number.");
      return;
    }
    if (!PHONE_REGEX.test(payload.phone)) {
      setError("Enter a phone number with 10 to 15 digits.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await api.post(WORKSHOP_ENQUIRY_API, {
        ...payload,
        workshop,
        ageGroup: AGE_RANGES[age],
      });
      if (response.data?.success === false) {
        throw new Error(
          response.data?.message || "Couldn't send your enquiry.",
        );
      }
      setSuccess(
        response.data?.message ||
          `Thanks! We'll get in touch about ${workshop} as soon as it opens.`,
      );
      setForm((prev) => ({ ...prev, phone: "", message: "" }));
    } catch (err) {
      setError(
        getErrorMessage(err, "Couldn't send your enquiry. Please try again."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={!!workshop}
      onClose={onClose}
      busy={submitting}
      labelledBy="workshop-enquiry-title"
      panelClassName="max-w-md rounded-3xl border-4 border-[#1f1308] bg-[#fff7df] p-6 shadow-[8px_8px_0_#1f1308] sm:p-8"
    >
      {workshop && (
        <>
          {!submitting && (
            <CloseButton label="Close enquiry form" onClick={onClose} />
          )}

          {success ? (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
              className="flex flex-col items-center py-4 text-center"
            >
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-[#1f1308] bg-[#7fe3ae] shadow-[4px_4px_0_#1f1308]">
                <CheckCircle2
                  size={44}
                  strokeWidth={2.5}
                  className="text-[#1f1308]"
                />
              </div>
              <h3
                id="workshop-enquiry-title"
                className="font-luckiest mt-4 text-3xl text-[#e63b2e]"
              >
                ENQUIRY SENT!
              </h3>
              <p className="mt-2 font-semibold text-[#1f1308]">{success}</p>
              <motion.button
                type="button"
                autoFocus
                onClick={onClose}
                whileTap={{ scale: 0.95, x: 2, y: 2 }}
                className="font-luckiest mt-5 rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] px-8 py-2 text-lg text-[#1f1308] shadow-[4px_4px_0_#1f1308]"
              >
                DONE
              </motion.button>
            </motion.div>
          ) : (
            <>
              <h2
                id="workshop-enquiry-title"
                className="font-luckiest pr-8 text-3xl leading-tight text-[#e63b2e]"
              >
                ENQUIRE ABOUT {workshop.toUpperCase()}
              </h2>
              <span className="font-luckiest mt-2 inline-flex items-center gap-1 rounded-full border-2 border-[#1f1308] bg-[#ffd23f] px-3 py-0.5 text-sm text-[#1f1308]">
                <Hourglass size={13} strokeWidth={3} aria-hidden="true" />
                COMING SOON
              </span>

              <form
                onSubmit={handleSubmit}
                className="mt-4 space-y-4"
                noValidate
              >
                <p className="text-sm font-semibold text-[#1f1308]">
                  {workshop} is coming soon. For more details, enquire with us
                  and our team will reach out as soon as it opens. For children,
                  please use a parent or guardian’s contact details.
                </p>

                <label className="block font-bold text-[#1f1308]">
                  Full Name
                  <input
                    autoFocus
                    required
                    autoComplete="name"
                    maxLength={100}
                    value={form.name}
                    onChange={update("name")}
                    placeholder="Enter your full name"
                    className={FORM_INPUT}
                  />
                </label>
                <label className="block font-bold text-[#1f1308]">
                  Email Address
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    maxLength={254}
                    value={form.email}
                    onChange={update("email")}
                    placeholder="Enter your email address"
                    className={FORM_INPUT}
                  />
                </label>
                <label className="block font-bold text-[#1f1308]">
                  Phone Number
                  <input
                    type="tel"
                    required
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={20}
                    value={form.phone}
                    onChange={update("phone")}
                    placeholder="+91 98765 43210"
                    className={FORM_INPUT}
                  />
                </label>

                <fieldset>
                  <legend className="font-bold text-[#1f1308]">
                    Age group
                  </legend>
                  <div className="mt-1 flex gap-2">
                    {AGES.map((a, i) => (
                      <button
                        key={a}
                        type="button"
                        aria-pressed={age === i}
                        onClick={() => setAge(i as AgeIndex)}
                        className={`font-luckiest flex-1 rounded-full border-[3px] border-[#1f1308] px-3 py-1 text-base text-[#1f1308] ${
                          age === i
                            ? "bg-[#ffd23f] shadow-[1px_1px_0_#1f1308]"
                            : "bg-white shadow-[3px_3px_0_#1f1308]"
                        }`}
                      >
                        AGES {a}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <label className="block font-bold text-[#1f1308]">
                  Your question (optional)
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={form.message}
                    onChange={update("message")}
                    placeholder="Timings, fees, online or offline…"
                    className={`${FORM_INPUT} resize-none`}
                  />
                </label>

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg border-2 border-red-700 bg-red-50 px-3 py-2 text-sm font-bold text-red-700"
                  >
                    {error}
                  </p>
                )}

                <motion.button
                  type="submit"
                  disabled={submitting}
                  whileTap={{ scale: 0.97 }}
                  className="font-luckiest flex w-full items-center justify-center gap-2 rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] py-3 text-xl text-[#1f1308] shadow-[4px_4px_0_#1f1308] disabled:opacity-60"
                >
                  <Mail size={20} strokeWidth={2.5} aria-hidden="true" />
                  {submitting ? "SENDING..." : "SEND ENQUIRY"}
                </motion.button>
              </form>
            </>
          )}
        </>
      )}
    </ModalShell>
  );
};

const FeedbackModal = ({
  open,
  reduceMotion,
  onClose,
}: {
  open: boolean;
  reduceMotion: boolean;
  onClose: () => void;
}) => {
  const { getToken } = useAuth();
  const { isSignedIn } = useUser();
  const { showStatus } = useStatusModal();
  const { openAuthModal } = useAuthModal();

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setSuccess(false);
  }, [open]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError("");
    if (!isSignedIn) {
      onClose();
      openAuthModal("sign-in");
      return;
    }
    if (!rating || !comment.trim()) {
      const message = "Please enter your feedback and select a rating.";
      setError(message);
      showStatus("error", message);
      return;
    }
    setSubmitting(true);
    const result = await feedbackSubmissions({
      formValues: { feedback: comment.trim(), rating },
      getToken,
    });
    if (result.success) {
      setSuccess(true);
      setRating(0);
      setComment("");
    } else {
      const message =
        result.message || "Failed to submit feedback. Please try again.";
      setError(message);
      showStatus("error", message);
    }
    setSubmitting(false);
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      busy={submitting}
      labelledBy="workshop-feedback-title"
      panelClassName="max-w-md rounded-2xl border-[3px] border-[#1f1308] bg-[#fff7df] shadow-[6px_6px_0_#1f1308]"
    >
      <div className="border-b-[3px] border-[#1f1308] bg-[#ffd23f] p-5 pr-14">
        <MessageSquare className="mb-2 text-[#315bea]" size={28} />
        <h2
          id="workshop-feedback-title"
          className="font-luckiest text-2xl text-[#1f1308]"
        >
          TELL US WHAT YOU THINK!
        </h2>
        <p className="mt-1 text-sm font-semibold">
          Your feedback helps us make Mentoons better.
        </p>
        {!submitting && (
          <CloseButton
            label="Close feedback"
            onClick={onClose}
            className="rounded-lg"
          />
        )}
      </div>

      {success ? (
        <div role="status" className="space-y-4 p-6 text-center">
          <span className="text-4xl" aria-hidden="true">
            🎉
          </span>
          <h3 className="font-luckiest text-2xl">THANK YOU!</h3>
          <p className="font-semibold">
            Your feedback has been submitted successfully.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="font-luckiest rounded-xl border-2 border-[#1f1308] bg-[#ffd23f] px-6 py-2"
          >
            DONE
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-[#1f1308]">
          <fieldset>
            <legend className="text-sm font-bold">
              How would you rate it?
            </legend>
            <div className="mt-2 flex justify-center gap-2 rounded-xl border-2 border-[#1f1308] bg-white p-3">
              {[1, 2, 3, 4, 5].map((value) => (
                <motion.button
                  key={value}
                  type="button"
                  aria-label={`${value} out of 5 stars`}
                  aria-pressed={rating === value}
                  onClick={() => setRating(value)}
                  whileHover={reduceMotion ? undefined : { scale: 1.15 }}
                  whileTap={{ scale: 0.9 }}
                  className="rounded-md p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#315bea]"
                >
                  <Star
                    size={30}
                    strokeWidth={2}
                    fill={value <= rating ? "#ffd23f" : "none"}
                    color={value <= rating ? "#1f1308" : "#9ca3af"}
                  />
                </motion.button>
              ))}
            </div>
            <p
              className="mt-1 text-center text-xs font-bold"
              aria-live="polite"
            >
              {RATING_LABELS[rating]}
            </p>
          </fieldset>
          <label className="block text-sm font-bold">
            Your feedback
            <textarea
              autoFocus
              required
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="What did you like? What could we improve?"
              className="mt-1 w-full resize-none rounded-xl border-2 border-[#1f1308] bg-white p-3 font-medium focus:ring-2 focus:ring-[#315bea]"
            />
            <span className="block text-right text-xs text-gray-600">
              {comment.length}/500
            </span>
          </label>
          {error && (
            <p role="alert" className="text-sm font-bold text-red-700">
              {error}
            </p>
          )}
          <motion.button
            type="submit"
            disabled={submitting}
            whileTap={{ scale: 0.97 }}
            className="font-luckiest w-full rounded-xl border-[3px] border-[#1f1308] bg-[#315bea] py-3 text-lg text-white shadow-[3px_3px_0_#1f1308] disabled:opacity-60"
          >
            {submitting ? "SENDING..." : "SEND FEEDBACK →"}
          </motion.button>
        </form>
      )}
    </ModalShell>
  );
};
const WorkshopV3 = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const products = useSelector((state: RootState) => state.products.items);
  const productsRequested = useRef(false);

  const [workshops, setWorkshops] = useState<ApiWorkshop[]>([]);
  const [workshopsLoading, setWorkshopsLoading] = useState(true);
  const [workshopsError, setWorkshopsError] = useState("");

  const [selectedProduct, setSelectedProduct] = useState<ProductBase | null>(
    null,
  );
  const [selectedColor, setSelectedColor] = useState("#ff4f8b");
  const [mailWorkshop, setMailWorkshop] = useState<string | null>(null);
  const [enquiryWorkshop, setEnquiryWorkshop] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);

  const [open, setOpen] = useState<string | null>(null);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [kitOpen, setKitOpen] = useState<Record<string, boolean>>({});
  const reduceMotion = useReducedMotion() ?? false;
  const [age, setAge] = useState<AgeIndex>(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [soundOn, setSoundOn] = useState(true);
  const [heroVisible, setHeroVisible] = useState(true);

  const heroRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeTimer = useRef<number | null>(null);
  const musicRef = useRef<HTMLAudioElement | null>(null);

  const loadWorkshops = useCallback(async (signal?: AbortSignal) => {
    setWorkshopsLoading(true);
    setWorkshopsError("");
    try {
      const res = await api.get(WORKSHOPS_API, { signal });
      if (signal?.aborted) return;

      const list = extractList(res.data);
      const mapped = toApiWorkshops(list);

      if (list.length > 0 && mapped.length === 0) {
        console.warn("[workshops] data arrived but no shape matched", list[0]);
      }
      setWorkshops(sortWorkshops(mapped.filter((w) => w.isActive !== false)));
    } catch (err) {
      if (signal?.aborted) return;
      if (
        (err as { response?: { status?: number } })?.response?.status === 404
      ) {
        setWorkshops([]);
        return;
      }
      console.error("Error fetching workshops:", err);
      setWorkshopsError(
        getErrorMessage(err, "Couldn't load workshops. Please try again."),
      );
    } finally {
      if (!signal?.aborted) setWorkshopsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadWorkshops(controller.signal);
    return () => controller.abort();
  }, [loadWorkshops]);

  useEffect(() => {
    if (productsRequested.current) return;
    productsRequested.current = true;
    (async () => {
      try {
        const token = await getToken();
        await dispatch(fetchProducts({ token: token ?? "" })).unwrap();
      } catch (err) {
        console.error("Error fetching products:", err);
      }
    })();
  }, [dispatch, getToken]);

  useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setHeroVisible(entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const stopFade = useCallback(() => {
    if (fadeTimer.current !== null) {
      window.clearInterval(fadeTimer.current);
      fadeTimer.current = null;
    }
  }, []);

  const fadeOut = useCallback(
    (ms: number) => {
      const audio = audioRef.current;
      if (!audio || audio.paused || fadeTimer.current !== null) return;
      const startVolume = audio.volume;
      const steps = Math.max(1, Math.round(ms / 40));
      let i = 0;
      fadeTimer.current = window.setInterval(() => {
        i += 1;
        audio.volume = Math.max(0, startVolume * (1 - i / steps));
        if (i >= steps) {
          stopFade();
          audio.pause();
          audio.currentTime = 0;
          audio.volume = 1;
        }
      }, 40);
    },
    [stopFade],
  );

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "auto";
    const onTimeUpdate = () => {
      if (
        Number.isFinite(audio.duration) &&
        audio.duration - audio.currentTime <= FADE_MS / 1000
      ) {
        fadeOut(FADE_MS);
      }
    };
    audio.addEventListener("timeupdate", onTimeUpdate);
    audioRef.current = audio;
    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      stopFade();
      audio.pause();
      audioRef.current = null;
    };
  }, [fadeOut, stopFade]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const sound = open && soundOn ? WORKSHOP_SOUNDS[open] : undefined;
    if (sound) {
      stopFade();
      audio.pause();
      audio.src = sound;
      audio.currentTime = 0;
      audio.volume = 1;
      audio.play().catch(() => {});
    } else {
      fadeOut(FADE_MS);
    }
  }, [open, soundOn, fadeOut, stopFade]);

  useEffect(() => {
    const music = new Audio(BG_MUSIC);
    music.loop = true;
    music.preload = "auto";
    music.volume = MUSIC_VOLUME;
    musicRef.current = music;
    const effect = audioRef.current;
    const duck = () => {
      music.volume = MUSIC_DUCKED_VOLUME;
    };
    const restore = () => {
      music.volume = MUSIC_VOLUME;
    };
    effect?.addEventListener("play", duck);
    effect?.addEventListener("pause", restore);
    return () => {
      effect?.removeEventListener("play", duck);
      effect?.removeEventListener("pause", restore);
      music.pause();
      musicRef.current = null;
    };
  }, []);

  useEffect(() => {
    const music = musicRef.current;
    if (!music || !soundOn) return;
    const removeStartListeners = () =>
      MUSIC_START_EVENTS.forEach((e) => window.removeEventListener(e, start));
    const start = () => {
      if (document.hidden) return;
      music
        .play()
        .then(removeStartListeners)
        .catch(() => {});
    };
    const onVisibilityChange = () => {
      if (document.hidden) music.pause();
      else start();
    };
    MUSIC_START_EVENTS.forEach((e) => window.addEventListener(e, start));
    document.addEventListener("visibilitychange", onVisibilityChange);
    start();
    return () => {
      removeStartListeners();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      music.pause();
    };
  }, [soundOn]);

  const [searchParams] = useSearchParams();
  const location = useLocation();
  const workshopParam = searchParams.get("workshop");
  const ageParam = searchParams.get("age");

  const snapCardToView = (cardName: string) => {
    const el = cardRefs.current[cardName];
    if (!el) return;
    // Room for the pull tab on mobile
    const tabSpace = window.matchMedia("(max-width: 767px)").matches ? 32 : 0;
    const top =
      window.scrollY +
      el.getBoundingClientRect().top -
      NAV_OFFSET -
      VIEW_PADDING -
      tabSpace;

    window.dispatchEvent(new Event(WORKSHOP_SNAP_EVENT));
    window.scrollTo({
      top: Math.max(0, top),
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  const selectWorkshop = (name: string) => {
    const match = workshops.find((w) => w.name === name);
    if (match && match.status !== "coming_soon") setOpen(name);
    window.setTimeout(() => snapCardToView(name), 500);
  };

  useEffect(() => {
    if (!workshopParam || workshops.length === 0) return;
    const wanted = normalizeText(workshopParam);
    const match = workshops.find((w) => normalizeText(w.name) === wanted);
    if (!match) return;
    if (ageParam === "13-19") setAge(1);
    else if (ageParam === "6-12") setAge(0);
    if (match.status !== "coming_soon") setOpen(match.name);
    const timer = setTimeout(() => snapCardToView(match.name), 550);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workshopParam, ageParam, location.key, workshops]);

  const changeAge = (i: AgeIndex) => {
    if (i === age) return;
    setDir(i > age ? 1 : -1);
    setAge(i);
  };

  const toggleFlip = (workshop: string) =>
    setFlipped((prev) => ({ ...prev, [workshop]: !prev[workshop] }));

  const toggleKit = (workshop: string) =>
    setKitOpen((prev) => ({ ...prev, [workshop]: !prev[workshop] }));

  const goToStore = (workshop: string) => {
    const cfg = WORKSHOP_PRODUCTS[workshop];
    if (!cfg) return;
    if (cfg.kind === "audio") {
      const params = new URLSearchParams({ option: "audio comic" });
      navigate(`${COMICS_PATH}?${params.toString()}#comics`);
      return;
    }
    const params = new URLSearchParams();
    const category = findStoreCategory(cfg);
    if (category) params.set("cat", category.id);
    const query = params.toString();
    navigate(`${STORE_PATH}${query ? `?${query}` : ""}#product`);
  };

  const openProduct = (product: ProductBase, color: string) => {
    setSelectedColor(color);
    setSelectedProduct(product);
  };

  const closeProduct = useCallback(() => setSelectedProduct(null), []);
  const closeMail = useCallback(() => setMailWorkshop(null), []);
  const closeEnquiry = useCallback(() => setEnquiryWorkshop(null), []);
  const closeFeedback = useCallback(() => setShowFeedback(false), []);

  const viewProductDetails = (product: ProductBase) => {
    setSelectedProduct(null);
    navigate(getProductDetailPath(product));
  };

  const firstComingSoon = workshops.findIndex(
    (w) => w.status === "coming_soon",
  );

  return (
    <section className="font-luckiest-scope relative w-full overflow-hidden border-b-4 border-[#1f1308] bg-white bg-[url('/assets/v3/workshops/page/doodles.svg')] bg-[length:760px_auto]">
      <div className="relative z-10 mx-auto w-full max-w-[1920px] px-4 pb-16 pt-14 sm:px-6 lg:px-[6%]">
        <WorkshopHero
          heroRef={heroRef}
          age={age}
          onAgeChange={changeAge}
          soundOn={soundOn}
          onSoundToggle={() => setSoundOn((v) => !v)}
        />

        <InterestStickers reduceMotion={reduceMotion} />

        {workshopsLoading && <WorkshopSkeletons />}

        {!workshopsLoading && workshopsError && (
          <div
            role="alert"
            className="mx-auto mt-10 max-w-md rounded-2xl border-[3px] border-[#1f1308] bg-white p-5 text-center shadow-[6px_6px_0_#1f1308]"
          >
            <p className="font-luckiest text-xl text-[#e63b2e]">
              OOPS! COULDN'T LOAD WORKSHOPS
            </p>
            <p className="mt-1 text-sm font-semibold text-[#1f1308]">
              {workshopsError}
            </p>
            <motion.button
              type="button"
              onClick={() => loadWorkshops()}
              whileTap={{ scale: 0.95, x: 2, y: 2 }}
              className="font-luckiest mt-4 rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] px-6 py-2 text-lg text-[#1f1308] shadow-[4px_4px_0_#1f1308]"
            >
              TRY AGAIN
            </motion.button>
          </div>
        )}

        {!workshopsLoading && !workshopsError && workshops.length === 0 && (
          <p className="font-luckiest mt-10 text-center text-2xl text-[#1f1308]">
            NEW WORKSHOPS ARE COMING SOON!
          </p>
        )}

        <div className="mt-24 flex flex-col gap-24 sm:mt-36 sm:gap-36">
          {workshops.map((w, index) => {
            const s = buildView(w, index);
            const side = index % 2 === 0 ? "left" : "right";
            const setCardRef = (el: HTMLElement | null) => {
              cardRefs.current[w.name] = el;
            };
            const soonHeading = index === firstComingSoon && (
              <h3 className="font-luckiest text-center text-3xl text-[#1f1308] [text-shadow:2px_2px_0_#ffffff] sm:text-4xl">
                MORE WORKSHOPS ON THE WAY
              </h3>
            );

            if (w.status === "coming_soon") {
              return (
                <Fragment key={w._id}>
                  {soonHeading}
                  <ComingSoonCard
                    slide={s}
                    workshop={w}
                    reduceMotion={reduceMotion}
                    cardRef={setCardRef}
                    side={side}
                    onEnquire={() => setEnquiryWorkshop(w.name)}
                  />
                </Fragment>
              );
            }

            const isOpen = open === w.name;
            const toggleOpen = () => setOpen(isOpen ? null : w.name);
            const color = s.color;
            const light = LIGHT_COLORS[w.name] ?? tint(color);
            const bg = age === 0 ? color : light;
            const dark = age === 1;
            const group = w.ageGroups?.find(
              (g) => g.ageRange === AGE_RANGES[age],
            );
            const currentImg = group?.image;
            const aboutParagraphs = group?.about ?? [];
            const tags = group?.tags ?? [];
            const benefits = group?.benefits ?? [];
            const whyChooseUs = w.whyChooseUs ?? [];
            const plans = [...(w.plans ?? [])].sort(
              (a, b) => a.durationMonths - b.durationMonths,
            );
            const productCfg = WORKSHOP_PRODUCTS[w.name];
            const { all, forAge } = productsFor(products, w.name, age);
            const shownProducts = (forAge.length > 0 ? forAge : all).slice(
              0,
              4,
            );
            const kit = w.kit ?? null;
            const kitIsOpen = !!kitOpen[w.name];
            const kitPanelId = `workshop-kit-${w._id}`;
            const kitToggle = kit && (
              <KitToggle
                kit={kit}
                open={kitIsOpen}
                color={color}
                controlsId={kitPanelId}
                reduceMotion={reduceMotion}
                onToggle={() => toggleKit(w.name)}
              />
            );
            const showProgram = !!group?.tagline;
            const programCard = (extra: string) => (
              <AnimatePresence mode="wait" initial={false}>
                {showProgram && group && (
                  <motion.div
                    key={`${w.name}-${age}`}
                    initial={{ opacity: 0, y: 10, rotate: 0 }}
                    animate={{ opacity: 1, y: 0, rotate: 1.5 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ type: "spring", stiffness: 260, damping: 20 }}
                    className={`rounded-xl border-[3px] border-[#1f1308] bg-white/95 px-3 py-2 text-left shadow-[4px_4px_0_#1f1308] ${extra}`}
                  >
                    <p className="font-luckiest text-base leading-tight text-[#1f1308] lg:text-lg">
                      “{group.tagline}”
                    </p>
                    <p className="mt-1 text-xs font-semibold leading-snug text-[#1f1308] lg:text-sm">
                      {group.taglineDescription}
                    </p>
                    <span
                      className="font-luckiest mt-1.5 inline-block rounded-full border-2 border-[#1f1308] px-2 py-0.5 text-[11px] text-white"
                      style={{ background: color }}
                    >
                      Ages {AGES[age]}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            );

            return (
              <Fragment key={w._id}>
                {soonHeading}
                <motion.article
                  initial={{ opacity: 0, y: 38, scale: 0.97 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.1 }}
                  whileHover={reduceMotion ? undefined : { y: -4 }}
                  transition={{ duration: 0.5, ease: EASE }}
                  ref={setCardRef}
                  className="relative rounded-2xl border-[4px] border-[#1f1308] shadow-[8px_8px_0_#1f1308]"
                >
                  <WorkshopMascot name={w.name} side={side} />

                  <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[12px]">
                    <AnimatePresence initial={false}>
                      <motion.div
                        key={age}
                        className="absolute inset-0"
                        style={{ background: `${s.pattern}, ${bg}` }}
                        initial={{
                          clipPath:
                            dir === 1
                              ? "circle(0% at 100% 0%)"
                              : "circle(0% at 0% 0%)",
                        }}
                        animate={{
                          clipPath:
                            dir === 1
                              ? "circle(150% at 100% 0%)"
                              : "circle(150% at 0% 0%)",
                        }}
                        exit={{ transition: { duration: 0.7 } }}
                        transition={{ duration: 0.65, ease: EASE }}
                      />
                    </AnimatePresence>
                  </div>

                  <span
                    className="slide-tag font-luckiest"
                    style={{ background: s.tagBg, color: s.tagColor }}
                  >
                    {s.tag}
                  </span>

                  <div
                    role="presentation"
                    onClick={toggleOpen}
                    className="relative z-10 flex w-full cursor-pointer items-center gap-4 p-4 text-left"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      className="flex min-w-0 flex-1 items-center gap-4 text-left"
                    >
                      <motion.img
                        whileHover={
                          reduceMotion ? undefined : { rotate: -7, scale: 1.08 }
                        }
                        transition={{
                          type: "spring",
                          stiffness: 260,
                          damping: 15,
                        }}
                        src={s.src}
                        alt={s.alt}
                        className="h-20 w-20 shrink-0 rounded-lg border-[3px] border-[#1f1308] bg-white object-contain"
                      />
                      <span className="min-w-0">
                        <motion.span
                          className="font-luckiest block text-4xl leading-none sm:text-5xl"
                          animate={{
                            color: dark ? "#1f1308" : "#ffffff",
                            textShadow: dark
                              ? "2px 2px 0 #ffffff"
                              : "2px 2px 0 #1f1308",
                          }}
                          transition={{ duration: 0.4, delay: 0.15 }}
                        >
                          {w.name}
                        </motion.span>
                        <motion.span
                          className="block text-base font-bold sm:text-lg"
                          animate={{ color: dark ? "#1f1308" : "#ffffff" }}
                          transition={{ duration: 0.4, delay: 0.15 }}
                        >
                          {w.subtitle}
                        </motion.span>
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.span
                            key={age}
                            initial={{ opacity: 0, scale: 0.6, y: 6 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.6, y: -6 }}
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 22,
                            }}
                            className="font-luckiest mt-1.5 inline-block -rotate-2 rounded-full border-2 border-[#1f1308] bg-white px-2.5 py-0.5 text-xs text-[#1f1308] shadow-[2px_2px_0_#1f1308] sm:text-sm"
                          >
                            AGES {AGES[age]}
                          </motion.span>
                        </AnimatePresence>
                      </span>
                    </button>

                    {kitToggle && (
                      <div className="hidden shrink-0 justify-center xl:flex">
                        {kitToggle}
                      </div>
                    )}

                    <div className="ml-auto hidden w-[min(360px,34%)] shrink-0 md:mt-3 md:block">
                      {programCard("")}
                    </div>
                    <motion.span
                      aria-hidden="true"
                      className={`shrink-0 pr-2 text-3xl ${showProgram ? "md:ml-0" : ""} ml-auto`}
                      animate={{
                        rotate: isOpen ? 90 : 0,
                        color: dark ? "#1f1308" : "#ffffff",
                      }}
                      transition={{
                        type: "spring",
                        stiffness: 300,
                        damping: 20,
                      }}
                    >
                      ▶
                    </motion.span>
                  </div>

                  {showProgram && (
                    <div className="relative z-10 px-4 pb-4 md:hidden">
                      {programCard("")}
                    </div>
                  )}

                  {kitToggle && (
                    <div className="relative z-10 px-4 pb-4 xl:hidden">
                      {kitToggle}
                    </div>
                  )}

                  <AnimatePresence initial={false}>
                    {kit && kitIsOpen && (
                      <motion.div
                        key="kit-panel"
                        id={kitPanelId}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{
                          duration: reduceMotion ? 0 : 0.3,
                          ease: EASE,
                        }}
                        className="relative z-10 overflow-hidden"
                      >
                        <div className="px-4 pb-4">
                          <WorkshopKitCard kit={kit} color={color} />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.45, ease: EASE }}
                        onAnimationComplete={() => {
                          if (open === w.name) snapCardToView(w.name);
                        }}
                        className="relative z-10 overflow-hidden"
                      >
                        <div
                          className="grid gap-4 px-4 pb-4 md:h-[var(--fit)] md:min-h-[360px] md:grid-cols-[minmax(0,min(340px,34%))_1fr] md:grid-rows-[minmax(0,1fr)] md:gap-5"
                          style={{ ["--fit" as string]: FIT_HEIGHT }}
                        >
                          <div className="flex flex-col items-center gap-4 md:h-full md:min-h-0">
                            <WorkshopFlipCard
                              slide={s}
                              color={color}
                              label={productCfg?.label ?? "Our Products"}
                              products={shownProducts}
                              shopLabel={
                                productCfg?.kind === "audio"
                                  ? "LISTEN NOW →"
                                  : "SHOP NOW →"
                              }
                              flipped={!!flipped[w.name]}
                              reduceMotion={reduceMotion}
                              onToggle={() => toggleFlip(w.name)}
                              onShop={() => goToStore(w.name)}
                              onProductClick={(p) => openProduct(p, color)}
                            />

                            <motion.button
                              type="button"
                              onClick={() => setMailWorkshop(w.name)}
                              whileHover={reduceMotion ? undefined : { y: -2 }}
                              whileTap={{ scale: 0.95, x: 2, y: 2 }}
                              className="group font-luckiest flex w-full max-w-[340px] items-center justify-center gap-2 rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] px-4 py-2 text-lg tracking-wide text-[#1f1308] shadow-[4px_4px_0_#1f1308] sm:text-xl md:max-w-none md:shrink-0"
                            >
                              <Mail
                                size={20}
                                strokeWidth={2.5}
                                className="shrink-0 text-[#1f5fff] transition-transform group-hover:-rotate-12"
                                aria-hidden="true"
                              />
                              MAIL Me
                            </motion.button>
                          </div>

                          <div className="flex min-w-0 flex-col gap-4 md:h-full md:min-h-0">
                            <div className="overflow-hidden rounded-xl border-[3px] border-[#1f1308] bg-white p-4 shadow-[5px_5px_0_#1f1308] md:min-h-0 md:flex-1 md:overflow-y-auto">
                              <AnimatePresence mode="wait" initial={false}>
                                <motion.div
                                  key={age}
                                  initial={{ opacity: 0, x: dir * 50 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: dir * -50 }}
                                  transition={{ duration: 0.28, ease: EASE }}
                                >
                                  <h3 className="font-luckiest text-2xl text-[#1f1308] [text-shadow:2px_2px_0_#f26a1b] sm:text-3xl">
                                    WHAT'S IT ABOUT?
                                  </h3>

                                  {group ? (
                                    aboutParagraphs.map((p, idx) => (
                                      <motion.p
                                        key={`${idx}-${p}`}
                                        initial={{ opacity: 0, y: 12 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{
                                          delay: 0.08 + idx * 0.07,
                                          duration: 0.3,
                                        }}
                                        className="mt-1.5 text-base font-semibold leading-snug text-[#1f1308] md:text-[clamp(13px,1.9vh,17px)]"
                                      >
                                        {p}
                                      </motion.p>
                                    ))
                                  ) : (
                                    <p className="mt-1.5 text-base font-semibold leading-snug text-[#1f1308]">
                                      Details for ages {AGES[age]} are coming
                                      soon.
                                    </p>
                                  )}

                                  <div className="mt-3 flex flex-wrap gap-2">
                                    {tags.map((k, idx) => (
                                      <motion.span
                                        key={k}
                                        initial={{ opacity: 0, scale: 0.6 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        transition={{
                                          type: "spring",
                                          stiffness: 400,
                                          damping: 18,
                                          delay: 0.15 + idx * 0.06,
                                        }}
                                        className="font-luckiest rounded-full border-2 border-[#1f1308] px-3 py-0.5 text-sm text-white sm:text-base"
                                        style={{ background: color }}
                                      >
                                        {k}
                                      </motion.span>
                                    ))}
                                    <motion.span
                                      initial={{ opacity: 0, scale: 0.6 }}
                                      animate={{ opacity: 1, scale: 1 }}
                                      transition={{
                                        type: "spring",
                                        stiffness: 400,
                                        damping: 18,
                                        delay: 0.35,
                                      }}
                                      className="font-luckiest rounded-full border-2 border-[#1f1308] bg-white px-3 py-0.5 text-sm text-[#1f1308] sm:text-base"
                                    >
                                      AGE {AGES[age]}
                                    </motion.span>
                                  </div>

                                  {benefits.length > 0 && (
                                    <div className="mt-4">
                                      <h4 className="font-luckiest text-lg text-[#1f1308]">
                                        BENEFITS
                                      </h4>
                                      <ul className="mt-1.5 space-y-1.5">
                                        {benefits.map((b) => (
                                          <li
                                            key={b.title}
                                            className="text-sm font-semibold leading-snug text-[#1f1308]"
                                          >
                                            <span className="font-bold">
                                              {b.title}
                                            </span>
                                            {b.description
                                              ? ` — ${b.description}`
                                              : ""}
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}

                                  {whyChooseUs.length > 0 && (
                                    <div className="mt-4">
                                      <h4 className="font-luckiest text-lg text-[#1f1308]">
                                        WHY CHOOSE US
                                      </h4>
                                      <ul className="mt-1.5 space-y-1.5">
                                        {whyChooseUs.map((item) => (
                                          <li
                                            key={item.heading}
                                            className="text-sm font-semibold leading-snug text-[#1f1308]"
                                          >
                                            <span className="font-bold">
                                              {item.heading}
                                            </span>
                                            {item.description
                                              ? ` — ${item.description}`
                                              : ""}
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}

                                  {plans.length > 0 && (
                                    <div className="mt-4">
                                      <h4 className="font-luckiest text-lg text-[#1f1308]">
                                        PLANS
                                      </h4>
                                      <div className="mt-1.5 flex flex-wrap gap-2">
                                        {plans.map((plan) => (
                                          <span
                                            key={plan.durationMonths}
                                            className="font-luckiest rounded-lg border-2 border-[#1f1308] bg-[#ffd23f] px-3 py-1 text-sm text-[#1f1308] shadow-[2px_2px_0_#1f1308]"
                                          >
                                            {plan.durationMonths}{" "}
                                            {plan.durationMonths === 1
                                              ? "MONTH"
                                              : "MONTHS"}{" "}
                                            · ₹{plan.price}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </motion.div>
                              </AnimatePresence>
                            </div>

                            {currentImg && (
                              <div className="mx-auto w-full max-w-[380px] overflow-hidden rounded-xl border-[3px] border-[#1f1308] bg-white shadow-[5px_5px_0_#1f1308] md:mx-0 md:max-w-none md:shrink-0">
                                <div className="relative aspect-square w-full md:aspect-auto md:h-[clamp(110px,22vh,230px)]">
                                  <AnimatePresence mode="wait" initial={false}>
                                    <motion.img
                                      key={`${w.name}-${age}`}
                                      src={currentImg}
                                      alt={`${w.name} for ages ${AGES[age]}`}
                                      loading="lazy"
                                      initial={{ opacity: 0, x: dir * 40 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      exit={{ opacity: 0, x: dir * -40 }}
                                      transition={{
                                        duration: 0.28,
                                        ease: EASE,
                                      }}
                                      onError={() =>
                                        console.warn(
                                          "Image failed:",
                                          currentImg,
                                        )
                                      }
                                      className="absolute inset-0 h-full w-full object-contain p-1"
                                    />
                                  </AnimatePresence>
                                </div>
                                <span
                                  className="font-luckiest block border-t-[3px] border-[#1f1308] py-1 text-center text-lg text-white transition-colors duration-300"
                                  style={{ backgroundColor: color }}
                                >
                                  AGES {AGES[age]}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.article>
              </Fragment>
            );
          })}
        </div>

        <div className="mt-16 flex flex-col items-center gap-8 md:flex-row md:justify-between">
          <ClassroomPhoto />

          <div className="flex flex-col items-center gap-3 text-center md:items-end md:text-right">
            <p className="font-luckiest text-xl text-[#1f1308] sm:text-2xl">
              Enjoying Mentoons? Share your feedback with us!
            </p>
            <motion.button
              type="button"
              onClick={() => setShowFeedback(true)}
              whileHover={reduceMotion ? undefined : { y: -3 }}
              whileTap={reduceMotion ? undefined : { scale: 0.96 }}
              className="group font-luckiest inline-flex items-center gap-2 rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] p-1.5 pr-3 text-xs text-[#1f1308] shadow-[4px_4px_0_#1f1308] sm:text-sm"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#315bea] text-white">
                <MessageSquare size={17} />
              </span>
              TELL US WHAT YOU THINK
              <ChevronRight
                size={18}
                className="transition-transform group-hover:translate-x-1"
              />
            </motion.button>
          </div>
        </div>
      </div>

      <WorkshopSuggestionsBar
        workshops={workshops}
        enabled={
          !workshopsLoading &&
          !workshopsError &&
          !selectedProduct &&
          !mailWorkshop &&
          !enquiryWorkshop &&
          !showFeedback
        }
        activeName={open}
        top={NAV_OFFSET}
        onSelect={selectWorkshop}
      />

      <StickyAgeBar
        visible={!heroVisible && !workshopsLoading && workshops.length > 0}
        age={age}
        onChange={changeAge}
      />

      <ProductModal
        product={selectedProduct}
        color={selectedColor}
        reduceMotion={reduceMotion}
        onClose={closeProduct}
        onView={viewProductDetails}
      />
      <MailModal
        workshop={mailWorkshop}
        age={age}
        reduceMotion={reduceMotion}
        onClose={closeMail}
      />
      <EnquiryModal
        workshop={enquiryWorkshop}
        defaultAge={age}
        onClose={closeEnquiry}
      />
      <FeedbackModal
        open={showFeedback}
        reduceMotion={reduceMotion}
        onClose={closeFeedback}
      />
    </section>
  );
};

export default WorkshopV3;
