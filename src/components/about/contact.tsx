import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import EnquiryModal from "@/components/modals/EnquiryModal";
import ErrorModal from "@/components/adda/modal/error";
import { ModalMessage } from "@/utils/enum";

const MIN_MESSAGE_LENGTH = 50;

const fieldBase =
  "w-full rounded-2xl border-2 border-[#E9E9E9] bg-white/90 text-sm text-[#1A1A1A] placeholder:text-[#9A9A9A] outline-none transition-all duration-200 focus:border-[#FF7A00] focus:bg-white focus:shadow-[0_0_0_4px_rgba(255,122,0,0.15)]";

const formVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1, delayChildren: 0.15 } },
};

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: "easeOut" },
  },
};

const perks = [
  { emoji: "⚡", label: "Quick replies", bg: "#FFF3BF", color: "#B25E00" },
  { emoji: "💬", label: "Friendly team", bg: "#D0EBFF", color: "#1864AB" },
  { emoji: "🎯", label: "Real answers", bg: "#D3F9D8", color: "#2B8A3E" },
];

const ContactSupportSection = () => {
  const reduceMotion = useReducedMotion() ?? false;

  const [form, setForm] = useState({
    name: "",
    email: "",
    doubt: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showEnquiryModal, setShowEnquiryModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showErrorMessage, setShowErrorMessage] = useState("");

  const messageLength = form.doubt.trim().length;
  const progress = Math.min(messageLength / MIN_MESSAGE_LENGTH, 1);
  const isMessageValid = messageLength >= MIN_MESSAGE_LENGTH;
  const progressColor = isMessageValid
    ? "#40C057"
    : progress > 0.5
      ? "#FFB400"
      : "#FF6B6B";

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (form.doubt.trim().length < MIN_MESSAGE_LENGTH) {
      toast.error("Message must be at least 50 characters long.");
      return;
    }

    setIsSubmitting(true);

    try {
      const queryResponse = await axios.post(
        `${import.meta.env.VITE_PROD_URL}/query`,
        {
          message: form.doubt,
          name: form.name,
          email: form.email,
          queryType: "workshop",
        },
      );

      if (queryResponse.status === 201) {
        setForm({ name: "", email: "", doubt: "" });
        setShowEnquiryModal(true);
      }
    } catch (error: any) {
      setShowErrorModal(true);
      setShowErrorMessage(
        error?.response?.data?.message || "Failed to submit message",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <section className="relative overflow-hidden px-4 py-8 md:px-8 lg:px-12 lg:py-10">
        {/* Decorative background */}
        <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-[#A5D8FF]/30 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-[#FFE066]/30 blur-3xl" />
        <div className="pointer-events-none absolute right-1/3 top-0 h-56 w-56 rounded-full bg-[#FFC9DE]/25 blur-3xl" />

        <div className="relative mx-auto grid w-full max-w-[1700px] grid-cols-1 items-center gap-6 md:grid-cols-[1.15fr_1fr] lg:gap-10">
          {/* Support Illustration */}
          <motion.div
            className="relative flex w-full flex-col items-center justify-center gap-4"
            initial={{ opacity: 0, x: -40, scale: 0.92 }}
            whileInView={{ opacity: 1, x: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            <motion.img
              src="/assets/v3/about/mentoons-support.avif"
              alt="Mentoons characters helping with questions and enquiries"
              loading="lazy"
              decoding="async"
              className="h-auto w-full max-w-[820px] object-contain drop-shadow-xl"
              animate={reduceMotion ? undefined : { y: [0, -12, 0] }}
              transition={
                reduceMotion
                  ? undefined
                  : { duration: 4, repeat: Infinity, ease: "easeInOut" }
              }
            />

            <div className="flex flex-wrap justify-center gap-3">
              {perks.map(({ emoji, label, bg, color }, index) => (
                <motion.span
                  key={label}
                  initial={{ opacity: 0, scale: 0.6, y: 20 }}
                  whileInView={{ opacity: 1, scale: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{
                    type: "spring",
                    stiffness: 260,
                    damping: 18,
                    delay: 0.4 + index * 0.1,
                  }}
                  whileHover={{ scale: 1.08, rotate: -2, y: -3 }}
                  className="font-comic-chip inline-flex cursor-default select-none items-center gap-2 rounded-full px-4 py-2 text-sm tracking-wide shadow-sm"
                  style={{ backgroundColor: bg, color }}
                >
                  <span aria-hidden="true">{emoji}</span>
                  {label}
                </motion.span>
              ))}
            </div>
          </motion.div>

          {/* Content */}
          <motion.div
            className="flex w-full flex-col"
            variants={formVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
          >
            <motion.span
              variants={fadeUp}
              className="font-comic-chip mb-3 inline-flex w-fit items-center gap-2 rounded-full border-2 border-[#FFC078] bg-[#FFF3E0] px-5 py-2 text-sm tracking-wide text-[#D9480F]"
            >
              🙋 We're here for you
            </motion.span>

            <motion.h2
              variants={fadeUp}
              className="font-comic text-4xl tracking-wider text-[#1A1A1A] md:text-5xl"
            >
              Having Doubts?{" "}
              <span className="font-comic-chip relative inline-block text-[#FF7A00]">
                Let us help you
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
              </span>
            </motion.h2>

            <motion.p
              variants={fadeUp}
              className="mt-4 max-w-xl text-base leading-relaxed text-[#4A4A4A]"
            >
              Contact us for additional help regarding your workshop or purchase
              made on this platform. We will help you!
            </motion.p>

            {/* Form card */}
            <motion.form
              variants={fadeUp}
              onSubmit={handleSubmit}
              className="mt-5 flex flex-col gap-3 rounded-[2rem] border-2 border-[#FFE0C2] bg-white/70 p-5 shadow-[0_20px_50px_-20px_rgba(255,122,0,0.35)] backdrop-blur-sm md:p-6"
            >
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg"
                >
                  🧑
                </span>
                <input
                  type="text"
                  name="name"
                  placeholder="Your name"
                  value={form.name}
                  onChange={handleChange}
                  required
                  autoComplete="name"
                  className={`${fieldBase} h-12 pl-12 pr-4`}
                />
              </div>

              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg"
                >
                  ✉️
                </span>
                <input
                  type="email"
                  name="email"
                  placeholder="Your email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  autoComplete="email"
                  className={`${fieldBase} h-12 pl-12 pr-4`}
                />
              </div>

              <div>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-3.5 text-lg"
                  >
                    💭
                  </span>
                  <textarea
                    name="doubt"
                    placeholder="Write your doubt here"
                    value={form.doubt}
                    onChange={handleChange}
                    rows={4}
                    required
                    className={`${fieldBase} resize-none py-3 pl-12 pr-4`}
                  />
                </div>

                {/* Character progress */}
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EFEFEF]">
                    <motion.div
                      className="h-full rounded-full"
                      animate={{
                        width: `${progress * 100}%`,
                        backgroundColor: progressColor,
                      }}
                      transition={{ duration: 0.3, ease: "easeOut" }}
                    />
                  </div>
                  <span
                    className="font-comic-chip min-w-[88px] text-right text-xs tracking-wide"
                    style={{ color: progressColor }}
                  >
                    {isMessageValid
                      ? "Looks good ✓"
                      : `${messageLength}/${MIN_MESSAGE_LENGTH} min`}
                  </span>
                </div>
              </div>

              <motion.button
                type="submit"
                disabled={isSubmitting}
                whileHover={isSubmitting ? undefined : { scale: 1.02, y: -2 }}
                whileTap={isSubmitting ? undefined : { scale: 0.97 }}
                className={`font-comic-chip mt-1 inline-flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#FF7A00] to-[#FF9F1C] py-3.5 text-lg tracking-wider text-white shadow-[0_12px_28px_-8px_rgba(255,122,0,0.6)] transition-shadow hover:shadow-[0_16px_34px_-8px_rgba(255,122,0,0.75)] ${
                  isSubmitting ? "cursor-not-allowed opacity-70" : ""
                }`}
              >
                {isSubmitting ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                    />
                    Submitting...
                  </>
                ) : (
                  <>
                    Submit
                    <span aria-hidden="true">🚀</span>
                  </>
                )}
              </motion.button>

              <p className="text-center text-xs text-[#8A8A8A]">
                We'll get back to you on the email you provide.
              </p>
            </motion.form>
          </motion.div>
        </div>
      </section>

      {showEnquiryModal && (
        <EnquiryModal
          isOpen={showEnquiryModal}
          onClose={() => setShowEnquiryModal(false)}
          message={ModalMessage.ENQUIRY_MESSAGE}
        />
      )}

      {showErrorModal && (
        <ErrorModal
          open={showErrorModal}
          message={showErrorMessage}
          onClose={() => setShowErrorModal(false)}
        />
      )}
    </>
  );
};

export default ContactSupportSection;
