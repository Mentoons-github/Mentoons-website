import { motion, type Variants } from "framer-motion";

const container: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.15 },
  },
};

const item: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: "easeOut" },
  },
};

const AboutHeroSection = () => {
  return (
    <motion.div
      className="flex flex-col gap-5"
      variants={container}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.4 }}
    >
      <motion.h1
        variants={item}
        className="font-comic text-5xl tracking-wider text-[#1A1A1A] md:text-6xl"
      >
        About <span className="font-comic-chip text-[#FF7A00]">Mentoons</span>
      </motion.h1>

      <motion.p
        variants={item}
        className="max-w-3xl text-base leading-relaxed text-[#4A4A4A]"
      >
        We're on a mission to help children belonging to Gen A to Z and families
        rediscover balance between digital play and real-life values through our
        engaging workshops, stories and community-led programs.
      </motion.p>

      <motion.p
        variants={item}
        className="max-w-3xl text-base leading-relaxed text-[#4A4A4A]"
      >
        We empower kids to be tech-smart, emotionally resilient and culturally
        rooted.
      </motion.p>
    </motion.div>
  );
};

export default AboutHeroSection;
