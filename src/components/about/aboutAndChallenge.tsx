import { motion, useReducedMotion } from "framer-motion";
import AboutHeroSection from "./hero";
import ChallengesSection from "./challenge";

const AboutAndChallengesSection = () => {
  const reduceMotion = useReducedMotion();

  return (
    <section className="relative grid grid-cols-1 gap-10 overflow-hidden px-6 py-12 md:grid-cols-2 md:px-16">
      {/* soft decorative blobs */}
      <div className="pointer-events-none absolute -left-20 top-10 h-64 w-64 rounded-full bg-[#FFE066]/30 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-[#A5D8FF]/30 blur-3xl" />

      <div className="relative flex flex-col justify-center gap-10">
        <AboutHeroSection />
        <ChallengesSection />
      </div>

      <motion.div
        className="relative flex items-center justify-center"
        initial={{ opacity: 0, scale: 0.9, x: 40 }}
        whileInView={{ opacity: 1, scale: 1, x: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        <motion.img
          src="/assets/v3/about/about.avif"
          alt="Mentoons characters exploring creativity and learning"
          className="h-auto w-full object-contain drop-shadow-xl"
          loading="lazy"
          decoding="async"
          animate={reduceMotion ? undefined : { y: [0, -14, 0] }}
          transition={
            reduceMotion
              ? undefined
              : { duration: 4, repeat: Infinity, ease: "easeInOut" }
          }
        />
      </motion.div>
    </section>
  );
};

export default AboutAndChallengesSection;
