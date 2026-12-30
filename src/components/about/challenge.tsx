import { motion, type Variants } from "framer-motion";

interface Challenge {
  label: string;
  emoji: string;
  bg: string;
  text: string;
  border: string;
}

const challenges: Challenge[] = [
  {
    label: "Family Bonding",
    emoji: "👨‍👩‍👧",
    bg: "bg-[#FFE3E3]",
    text: "text-[#C92A2A]",
    border: "border-[#FFA8A8]",
  },
  {
    label: "Social Balance",
    emoji: "🤝",
    bg: "bg-[#D0EBFF]",
    text: "text-[#1864AB]",
    border: "border-[#74C0FC]",
  },
  {
    label: "Digital Addiction",
    emoji: "📱",
    bg: "bg-[#E5DBFF]",
    text: "text-[#5F3DC4]",
    border: "border-[#B197FC]",
  },
  {
    label: "Relationship Challenges",
    emoji: "💞",
    bg: "bg-[#FFDEEB]",
    text: "text-[#A61E4D]",
    border: "border-[#FAA2C1]",
  },
  {
    label: "Emotional Disconnect",
    emoji: "💭",
    bg: "bg-[#C5F6FA]",
    text: "text-[#0B7285]",
    border: "border-[#66D9E8]",
  },
  {
    label: "Academic Distraction",
    emoji: "📚",
    bg: "bg-[#FFF3BF]",
    text: "text-[#E67700]",
    border: "border-[#FFD43B]",
  },
  {
    label: "Job And Careers",
    emoji: "💼",
    bg: "bg-[#D3F9D8]",
    text: "text-[#2B8A3E]",
    border: "border-[#8CE99A]",
  },
  {
    label: "Gaming Addiction",
    emoji: "🎮",
    bg: "bg-[#FFE8CC]",
    text: "text-[#D9480F]",
    border: "border-[#FFC078]",
  },
];

const container: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.08, delayChildren: 0.2 },
  },
};

const chip: Variants = {
  hidden: { opacity: 0, scale: 0.6, y: 20 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 18 },
  },
};

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: "easeOut" },
  },
};

const ChallengesSection = () => {
  return (
    <motion.div
      className="flex flex-col gap-5"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.3 }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.15 } },
      }}
    >
      <motion.h2
        variants={fadeUp}
        className="font-comic text-4xl tracking-wider text-[#1A1A1A] md:text-5xl"
      >
        If you're facing these challenges, don't worry!
      </motion.h2>

      <motion.div variants={container} className="flex flex-wrap gap-3">
        {challenges.map(({ label, emoji, bg, text, border }) => (
          <motion.span
            key={label}
            variants={chip}
            whileHover={{ scale: 1.08, rotate: -2, y: -3 }}
            whileTap={{ scale: 0.95 }}
            className={`font-comic-chip inline-flex cursor-default select-none items-center gap-2 rounded-full border-2 px-5 py-2.5 text-base tracking-wide shadow-sm transition-shadow hover:shadow-md ${bg} ${text} ${border}`}
          >
            <span aria-hidden="true">{emoji}</span>
            {label}
          </motion.span>
        ))}
      </motion.div>

      <motion.p
        variants={fadeUp}
        className="max-w-3xl text-base leading-relaxed text-[#4A4A4A]"
      >
        We understand what families go through in today's digital world. Our
        programs help children build emotional balance, creativity, and
        meaningful real-life relationships.
      </motion.p>
    </motion.div>
  );
};

export default ChallengesSection;
