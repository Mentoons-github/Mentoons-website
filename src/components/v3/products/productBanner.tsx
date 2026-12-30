import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import LoginModal from "@/components/common/modal/loginModal";
import ComboModal from "./comboModal";
import { api } from "@/api/axiosInstance/axiosInstance";

const ORDER_SUMMARY_PATH = "/order-summary";
const COMBO_API_PATH = "/combo";
const AUTOPLAY_MS = 5000;
const SWIPE_THRESHOLD_PX = 50;

type ComboKey = "explorer" | "trailblazer";

type ComboData = {
  _id: string;
  price: number;
  mrp: number;
  productImages?: { imageUrl: string }[];
  details: {
    comboKey: string;
    discountPercent: number;
    bundleItems: { title: string; price: number; image?: string }[];
  };
};

type BaseSlide = {
  id: number;
  alt: string;
};
type HeroSlide = BaseSlide & {
  type: "hero";
  bg: string;
  tag: string;
  cta?: string;
  to?: string;
  title: ReactNode;
  description: string;
  image: string;
  /** "cutout" = transparent artwork that sits on the gradient.
   *  "poster" = a rectangular poster, shown as a framed, tilted card. */
  imageStyle: "cutout" | "poster";
};
type ComboSlide = BaseSlide & {
  type: "combo";
  banner: string;
  tag: string;
  title: string;
  comboKey: ComboKey;
  image: string;
};
type Slide = HeroSlide | ComboSlide;

const slides: Slide[] = [
  {
    id: 0,
    type: "hero",
    bg: "bg-gradient-to-br from-[#FFF9E8] via-[#FFEDB5] to-[#FFD27D]",
    tag: "The Mentoons Store",
    cta: "Shop now",
    to: "#product",
    title: (
      <>
        Products for
        <br />
        <span className="font-comic text-[#f26a1b]">brighter tomorrows</span>
      </>
    ),
    description:
      "Books, cards, journals and activities that spark conversations, creativity and confidence in children.",
    image: "/assets/v3/products/productBanner.avif",
    imageStyle: "cutout",
    alt: "Two children reading books labelled Read, Create, Connect and Grow",
  },
  {
    id: 3,
    type: "hero",
    bg: "bg-gradient-to-br from-[#FFF8F0] via-[#FFE3D0] to-[#FFC2A1]",
    tag: "Create · Paint · Explore",
    title: (
      <>
        Art Discovery
        <br />
        <span className="font-comic text-[#e63b2e]">Kit</span>
      </>
    ),
    description:
      "Hands-on art fun that helps children imagine, make and express themselves.",
    image: "/assets/v3/workshops/Art%20Discovery%20Kit%201.avif",
    imageStyle: "poster",
    alt: "Art Discovery Kit",
  },
  {
    id: 1,
    type: "combo",
    comboKey: "explorer",
    tag: "Gen Alpha · Ages 6-12",
    title: "Explorer Combo",
    banner: "/assets/v3/products/gen-alpha.avif",
    image: "/assets/v3/products/gen-alpha.avif",
    alt: "Explorer Combo with conversation cards, colouring book and journal",
  },
  {
    id: 2,
    type: "combo",
    comboKey: "trailblazer",
    tag: "Gen Z · Ages 13-19",
    title: "Trailblazer Combo",
    banner: "/assets/v3/products/genz.avif",
    image: "/assets/v3/products/genz.avif",
    alt: "Trailblazer Combo with conversation cards, reflection journal and activity book",
  },
];

const arrowBtn =
  "absolute top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border-2 border-gray-900 bg-white text-gray-900 shadow-[2px_2px_0_0_#111827] transition hover:bg-gray-900 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 sm:h-10 sm:w-10";

const ProductBanner = () => {
  const navigate = useNavigate();
  const { isSignedIn } = useAuth();
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [combos, setCombos] = useState<Record<string, ComboData>>({});
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [activeComboKey, setActiveComboKey] = useState<ComboKey | null>(null);
  const touchStartX = useRef<number | null>(null);

  const total = slides.length;
  const next = () => setCurrent((p) => (p + 1) % total);
  const prev = () => setCurrent((p) => (p - 1 + total) % total);

  // Respect the OS "reduce motion" setting: no autoplay, no sliding.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // setTimeout (not setInterval) with `current` as a dependency, so a manual
  // click/swipe restarts the countdown instead of advancing a moment later.
  useEffect(() => {
    if (paused || activeComboKey || reducedMotion) return;
    const timer = setTimeout(next, AUTOPLAY_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, paused, activeComboKey, reducedMotion, total]);

  useEffect(() => {
    let active = true;
    api
      .get(COMBO_API_PATH)
      .then((res) => {
        if (!active) return;
        const list: ComboData[] = res.data?.data ?? [];
        setCombos(Object.fromEntries(list.map((c) => [c.details.comboKey, c])));
      })
      .catch((err) => console.error("Error fetching combos:", err));
    return () => {
      active = false;
    };
  }, []);

  const activeSlide = slides.find(
    (s): s is ComboSlide => s.type === "combo" && s.comboKey === activeComboKey,
  );
  const activeCombo = activeComboKey ? combos[activeComboKey] : undefined;

  const handleShopCombo = (combo?: ComboData) => {
    if (!combo) return;
    setActiveComboKey(combo.details.comboKey as ComboKey);
  };

  const handleProceed = () => {
    if (!activeCombo) return;
    if (!isSignedIn) {
      setActiveComboKey(null);
      setShowLoginModal(true);
      return;
    }
    const key = activeCombo.details.comboKey;
    setActiveComboKey(null);
    navigate(`${ORDER_SUMMARY_PATH}?combo=${key}`);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return;
    if (dx < 0) next();
    else prev();
  };

  return (
    <section
      className="w-full bg-[#F5F5F4] px-4 py-6 sm:px-10 sm:py-10"
      aria-roledescription="carousel"
      aria-label="Featured products"
    >
      <div
        className="relative mx-auto aspect-[16/9] w-full max-w-[1334px] overflow-hidden rounded-3xl border-2 border-gray-900 shadow-[6px_6px_0_0_#111827] sm:aspect-[1334/400] lg:aspect-[1334/460]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0].clientX;
        }}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className={`flex h-full ${
            reducedMotion ? "" : "transition-transform duration-500 ease-in-out"
          }`}
          style={{ transform: `translateX(-${current * 100}%)` }}
          aria-live={paused ? "polite" : "off"}
        >
          {slides.map((slide, index) => {
            const isActive = index === current;

            if (slide.type === "hero") {
              const isPoster = slide.imageStyle === "poster";
              return (
                <div
                  key={slide.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${index + 1} of ${total}`}
                  aria-hidden={!isActive}
                  className={`relative flex h-full w-full shrink-0 items-stretch ${slide.bg}`}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -left-[8%] -top-[45%] aspect-square w-[38%] rounded-full bg-white/60 blur-3xl"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-[65%] right-[4%] aspect-square w-[48%] rounded-full bg-white/50 blur-3xl"
                  />

                  {/* Text column */}
                  <div className="relative flex w-1/2 flex-col items-start justify-center gap-1.5 pl-12 pr-2 sm:gap-2 md:pl-20 lg:gap-4">
                    <span className="font-comic hidden -rotate-2 select-none rounded-full border-2 border-gray-900 bg-white px-3 py-0.5 text-xs tracking-wide text-gray-900 shadow-[2px_2px_0_0_#111827] md:inline-block lg:text-sm">
                      {slide.tag}
                    </span>
                    <h1 className="font-comic text-lg leading-[1.05] tracking-wide text-gray-900 sm:text-2xl md:text-3xl lg:text-5xl">
                      {slide.title}
                    </h1>
                    <p className="hidden max-w-md text-sm font-medium leading-relaxed text-gray-700 md:block lg:text-base">
                      {slide.description}
                    </p>
                    {slide.cta && slide.to && (
                      <button
                        type="button"
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => {
                          if (slide.to!.startsWith("#")) {
                            document
                              .getElementById(slide.to!.slice(1))
                              ?.scrollIntoView({
                                behavior: reducedMotion ? "auto" : "smooth",
                              });
                          } else {
                            navigate(slide.to!);
                          }
                        }}
                        className="font-comic mt-1 rounded-full border-2 border-gray-900 bg-[#ff9800] px-4 py-1 text-xs tracking-wide text-white shadow-[3px_3px_0_0_#111827] transition hover:bg-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none sm:px-5 sm:py-1.5 sm:text-base lg:text-lg"
                      >
                        {slide.cta} →
                      </button>
                    )}
                  </div>

                  {/* Image column: centred, never touches the arrows */}
                  <div className="relative flex w-1/2 items-center justify-center py-2 pr-10 sm:pr-14 lg:pr-16">
                    <img
                      src={slide.image}
                      alt={slide.alt}
                      loading={slide.id === 0 ? "eager" : "lazy"}
                      draggable={false}
                      className={
                        isPoster
                          ? "max-h-full w-auto rotate-2 rounded-xl border-2 border-gray-900 shadow-[4px_4px_0_0_#111827]"
                          : "h-full w-full object-contain object-center mix-blend-multiply"
                      }
                    />
                  </div>
                </div>
              );
            }

            const combo = combos[slide.comboKey];
            const clickable = !!combo;

            return (
              <div
                key={slide.id}
                role={clickable ? "button" : "img"}
                aria-hidden={!isActive}
                tabIndex={clickable && isActive ? 0 : -1}
                aria-label={
                  clickable ? `${slide.alt}. Click to view combo` : slide.alt
                }
                onClick={() => clickable && handleShopCombo(combo)}
                onKeyDown={(e) => {
                  if (clickable && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    handleShopCombo(combo);
                  }
                }}
                className={`relative h-full w-full shrink-0 focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-gray-900 ${
                  clickable ? "cursor-pointer" : ""
                }`}
              >
                <img
                  src={slide.banner}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  className="h-full w-full object-cover object-center"
                />
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={prev}
          aria-label="Previous slide"
          className={`${arrowBtn} left-2 sm:left-3`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <button
          type="button"
          onClick={next}
          aria-label="Next slide"
          className={`${arrowBtn} right-2 sm:right-3`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>

        <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 gap-1 sm:bottom-3">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setCurrent(index)}
              aria-label={`Go to slide ${index + 1}`}
              aria-current={index === current}
              className="group p-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-900"
            >
              <span
                className={`block h-2.5 rounded-full border border-gray-900 transition-all ${
                  index === current
                    ? "w-8 bg-gray-900"
                    : "w-2.5 bg-white group-hover:bg-gray-300"
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      {activeSlide && activeCombo && (
        <ComboModal
          isOpen
          onClose={() => setActiveComboKey(null)}
          onProceed={handleProceed}
          title={activeSlide.title}
          tag={activeSlide.tag}
          heroImage={activeSlide.image}
          heroAlt={activeSlide.alt}
          items={activeCombo.details.bundleItems}
          productImages={activeCombo.productImages}
          price={activeCombo.price}
          mrp={activeCombo.mrp}
          discountPercent={activeCombo.details.discountPercent}
        />
      )}

      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
      />
    </section>
  );
};

export default ProductBanner;
