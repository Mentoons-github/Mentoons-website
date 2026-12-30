import type { MouseEvent } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type Variants,
} from "framer-motion";

interface Benefit {
  label: string;
  description: string;
  image: string;
  accent: string; // strong color: badge, underline, glow
  soft: string; // light tint: card background
  dark: string; // title color
}

const benefits: Benefit[] = [
  {
    label: "Stronger Family Bonds",
    description:
      "Shared activities and conversations that bring parents and children closer.",
    image: "/assets/v3/about/stronger-family-bonds.avif",
    accent: "#FF6B6B",
    soft: "#FFF0F0",
    dark: "#C92A2A",
  },
  {
    label: "Healthy Digital Habits",
    description:
      "Smart screen-time routines so kids use technology with balance and purpose.",
    image: "/assets/v3/about/healthy-digital-habits.avif",
    accent: "#4D96FF",
    soft: "#EAF4FF",
    dark: "#1864AB",
  },
  {
    label: "Emotional Well-being",
    description:
      "Tools that help children understand, express and manage their feelings.",
    image: "/assets/v3/about/emotional-well-being.avif",
    accent: "#9775FA",
    soft: "#F3EEFF",
    dark: "#5F3DC4",
  },
  {
    label: "Creativity and Imagination",
    description:
      "Stories and workshops that spark curiosity and original thinking.",
    image: "/assets/v3/about/creativity-and-imagination.avif",
    accent: "#FFB400",
    soft: "#FFF8DB",
    dark: "#B25E00",
  },
  {
    label: "Improved Focus and Learning",
    description:
      "Playful routines that build attention and make learning stick.",
    image: "/assets/v3/about/improved-focus-and-learning.avif",
    accent: "#40C057",
    soft: "#EAFBEC",
    dark: "#2B8A3E",
  },
  {
    label: "Social Skills and Confidence",
    description:
      "Real-life community experiences that help kids connect and speak up.",
    image: "/assets/v3/about/social-skills-and-confidence.avif",
    accent: "#FF7A00",
    soft: "#FFEFE0",
    dark: "#D9480F",
  },
];

const headerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.15 } },
};

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: "easeOut" },
  },
};

const gridVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12, delayChildren: 0.1 } },
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 50, scale: 0.92 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 140, damping: 16 },
  },
};

interface BenefitCardProps {
  benefit: Benefit;
  index: number;
  reduceMotion: boolean;
}

const BenefitCard = ({ benefit, index, reduceMotion }: BenefitCardProps) => {
  const { label, description, image, accent, soft, dark } = benefit;

  // Cursor-driven 3D tilt
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [8, -8]), {
    stiffness: 200,
    damping: 20,
  });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-8, 8]), {
    stiffness: 200,
    damping: 20,
  });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (reduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - rect.left) / rect.width - 0.5);
    y.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div variants={cardVariants} style={{ perspective: 1000 }}>
      <motion.div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX: reduceMotion ? 0 : rotateX,
          rotateY: reduceMotion ? 0 : rotateY,
          transformStyle: "preserve-3d",
          backgroundColor: soft,
          borderColor: `${accent}55`,
          ["--glow" as string]: `${accent}66`,
        }}
        className="group relative flex h-full flex-col overflow-hidden rounded-[2rem] border-2 p-6 shadow-sm transition-shadow duration-300 hover:shadow-[0_24px_50px_-12px_var(--glow)]"
      >
        {/* Number badge */}
        <span
          className="font-comic-chip absolute left-5 top-5 z-10 flex h-10 w-10 items-center justify-center rounded-full text-base text-white shadow-md"
          style={{ backgroundColor: accent }}
        >
          {String(index + 1).padStart(2, "0")}
        </span>

        {/* Shine sweep */}
        <div className="pointer-events-none absolute inset-0 z-20 -translate-x-full bg-gradient-to-r from-transparent via-white/50 to-transparent transition-transform duration-700 group-hover:translate-x-full" />

        {/* Image with glowing backdrop */}
        <div className="relative mx-auto flex aspect-square w-full max-w-[240px] items-center justify-center">
          <div
            className="absolute inset-4 rounded-full opacity-40 blur-2xl transition-all duration-500 group-hover:scale-110 group-hover:opacity-70"
            style={{ backgroundColor: accent }}
          />
          <div
            className="absolute inset-6 rounded-full border-2 border-dashed opacity-40"
            style={{ borderColor: accent }}
          />
          <motion.img
            src={image}
            alt={label}
            loading="lazy"
            decoding="async"
            className="relative h-full w-full object-contain drop-shadow-xl transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-3"
            animate={reduceMotion ? undefined : { y: [0, -10, 0] }}
            transition={
              reduceMotion
                ? undefined
                : {
                    duration: 3.5 + (index % 3) * 0.4,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: index * 0.3,
                  }
            }
          />
        </div>

        {/* Text */}
        <div className="mt-4 flex flex-1 flex-col items-center text-center">
          <h3
            className="font-comic text-2xl leading-snug tracking-wide"
            style={{ color: dark }}
          >
            {label}
          </h3>

          {/* Underline that grows on hover */}
          <span
            className="mt-2 block h-1 w-10 rounded-full transition-all duration-300 group-hover:w-24"
            style={{ backgroundColor: accent }}
          />

          <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#4A4A4A] md:text-base">
            {description}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
};

const BenefitsSection = () => {
  const reduceMotion = useReducedMotion() ?? false;

  return (
    <section className="relative overflow-hidden px-6 py-16 md:px-12 lg:px-20 lg:py-24">
      {/* Decorative background */}
      <div className="pointer-events-none absolute -right-24 top-0 h-80 w-80 rounded-full bg-[#FFE066]/30 blur-3xl" />
      <div className="pointer-events-none absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-[#A5D8FF]/30 blur-3xl" />
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-64 w-64 -translate-x-1/2 rounded-full bg-[#FFC9DE]/20 blur-3xl" />

      {!reduceMotion && (
        <>
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute right-[8%] top-16 text-4xl"
            animate={{ y: [0, -16, 0], rotate: [0, 15, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          >
            ⭐
          </motion.span>
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-24 left-[6%] text-3xl"
            animate={{ y: [0, 14, 0], rotate: [0, -12, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          >
            ✨
          </motion.span>
        </>
      )}

      <div className="relative mx-auto max-w-7xl">
        {/* Header */}
        <motion.div
          className="mb-14 flex flex-col items-center text-center"
          variants={headerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.4 }}
        >
          <motion.span
            variants={fadeUp}
            className="font-comic-chip mb-4 inline-flex items-center gap-2 rounded-full border-2 border-[#FFC078] bg-[#FFF3E0] px-5 py-2 text-sm tracking-wide text-[#D9480F]"
          >
            🌟 Why Mentoons
          </motion.span>

          <motion.h2
            variants={fadeUp}
            className="font-comic max-w-4xl text-3xl tracking-wider text-[#1A1A1A] md:text-5xl"
          >
            By choosing{" "}
            <span className="font-comic-chip relative inline-block text-[#FF7A00]">
              Mentoons
              <motion.svg
                aria-hidden="true"
                viewBox="0 0 200 12"
                className="absolute -bottom-2 left-0 h-3 w-full"
                preserveAspectRatio="none"
              >
                <motion.path
                  d="M2 8 Q 50 0, 100 6 T 198 5"
                  fill="none"
                  stroke="#FF7A00"
                  strokeWidth="4"
                  strokeLinecap="round"
                  variants={{
                    hidden: { pathLength: 0, opacity: 0 },
                    visible: {
                      pathLength: 1,
                      opacity: 1,
                      transition: {
                        duration: 0.9,
                        delay: 0.6,
                        ease: "easeOut",
                      },
                    },
                  }}
                />
              </motion.svg>
            </span>{" "}
            as your guide you can achieve the following
          </motion.h2>
        </motion.div>

        {/* Cards */}
        <motion.div
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8"
          variants={gridVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
        >
          {benefits.map((benefit, index) => (
            <BenefitCard
              key={benefit.label}
              benefit={benefit}
              index={index}
              reduceMotion={reduceMotion}
            />
          ))}
        </motion.div>
      </div>
    </section>
  );
};

export default BenefitsSection;
