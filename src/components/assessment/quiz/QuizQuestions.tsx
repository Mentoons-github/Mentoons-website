import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BackgroundIcons,
  containerVariants,
} from "@/utils/assessment/quizAndAssessment";
import { CircleHelp, Check, X, Volume2, VolumeX, Timer } from "lucide-react";

interface Option {
  text: string;
  score: number;
  isCorrect?: boolean;
}

interface Question {
  _id: string;
  question: string;
  image?: string;
  icon?: string;
  answer?: string;
  options: Option[];
}

interface QuizData {
  _id: string;
  category: string;
  quizType?: "score" | "knowledge";
  questions: Question[];
}

interface QuizQuestionProps {
  quiz: QuizData;
  backgroundIcons: Array<{
    id: number;
    x: number;
    y: number;
    rotation: number;
    scale: number;
    delay: number;
  }>;
  currentQuestion: number;
  answers: Record<number, number>;
  selectedOptionIndex?: Record<number, number>;
  progress: number;
  onAnswerSelect: (
    score: number,
    optionIndex: number,
    isCorrect: boolean,
  ) => void;
  onNext: () => void;
  onPaymentPrompt: () => void;
  hasPaid: boolean;
  showPaymentModal?: boolean;
  onClosePaymentModal?: () => void;
  timePerQuestion?: number;
}

const DEFAULT_TIME = 30;
const WARNING_AT = 5;
const MUSIC_START_EVENTS = ["pointerdown", "keydown", "touchend"] as const;
const TIMED_OUT_INDEX = -1;

const isOptionCorrect = (option: Option, question: Question): boolean => {
  if (option.isCorrect) return true;
  if (!question.answer) return false;
  return (
    option.text.trim().toLowerCase() === question.answer.trim().toLowerCase()
  );
};

/* ------------------------------ audio hook ------------------------------ */
// All sounds are synthesized with the Web Audio API, so no audio files are needed.
const NOTE_MS = 0.28; // seconds per step
const MELODY = [
  523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 523.25, 587.33, 698.46,
  880.0, 698.46, 783.99, 659.25, 587.33, 0,
];
const BASS = [130.81, 130.81, 146.83, 130.81];
const MUSIC_GAIN = 0.08;
const MUSIC_DUCKED_GAIN = 0.015;

const playTone = (
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType,
  vol: number,
) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(start);
  osc.stop(start + dur + 0.05);
};

const useQuizAudio = () => {
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const musicGainRef = useRef<GainNode | null>(null);
  const schedulerRef = useRef<number | null>(null);
  const nextNoteTimeRef = useRef(0);
  const stepRef = useRef(0);

  const getCtx = useCallback((): AudioContext | null => {
    if (ctxRef.current) return ctxRef.current;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor();
    const musicGain = ctx.createGain();
    musicGain.gain.value = MUSIC_GAIN;
    musicGain.connect(ctx.destination);
    ctxRef.current = ctx;
    musicGainRef.current = musicGain;
    return ctx;
  }, []);

  const startMusic = useCallback(() => {
    if (schedulerRef.current !== null) return;
    const ctx = getCtx();
    const musicGain = musicGainRef.current;
    if (!ctx || !musicGain) return;

    nextNoteTimeRef.current = ctx.currentTime + 0.1;
    schedulerRef.current = window.setInterval(() => {
      // schedule notes slightly ahead so playback stays smooth
      while (nextNoteTimeRef.current < ctx.currentTime + 0.4) {
        const step = stepRef.current;
        const t = nextNoteTimeRef.current;
        const note = MELODY[step % MELODY.length];
        if (note > 0) {
          playTone(ctx, musicGain, note, t, NOTE_MS * 0.9, "triangle", 0.9);
        }
        if (step % 4 === 0) {
          const bass = BASS[(step / 4) % BASS.length];
          playTone(ctx, musicGain, bass, t, NOTE_MS * 3.6, "sine", 0.9);
        }
        stepRef.current += 1;
        nextNoteTimeRef.current += NOTE_MS;
      }
    }, 100);
  }, [getCtx]);

  useEffect(() => {
    // Browsers block audio until the user interacts, so start on first interaction
    const start = () => {
      if (mutedRef.current) return;
      const ctx = getCtx();
      if (!ctx) return;
      ctx
        .resume()
        .then(() => {
          if (ctx.state !== "running") return;
          startMusic();
          MUSIC_START_EVENTS.forEach((e) =>
            window.removeEventListener(e, start),
          );
        })
        .catch(() => {});
    };
    MUSIC_START_EVENTS.forEach((e) => window.addEventListener(e, start));
    start();

    const onVisibility = () => {
      const ctx = ctxRef.current;
      if (!ctx || mutedRef.current) return;
      if (document.hidden) ctx.suspend().catch(() => {});
      else ctx.resume().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      MUSIC_START_EVENTS.forEach((e) => window.removeEventListener(e, start));
      document.removeEventListener("visibilitychange", onVisibility);
      if (schedulerRef.current !== null) {
        window.clearInterval(schedulerRef.current);
        schedulerRef.current = null;
      }
      ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
      musicGainRef.current = null;
    };
  }, [getCtx, startMusic]);

  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    const ctx = getCtx();
    if (!ctx) return;
    if (next) {
      ctx.suspend().catch(() => {});
    } else {
      ctx
        .resume()
        .then(startMusic)
        .catch(() => {});
    }
  }, [getCtx, startMusic]);

  const playTick = useCallback(() => {
    if (mutedRef.current) return;
    const ctx = getCtx();
    if (!ctx) return;
    ctx.resume().catch(() => {});
    playTone(ctx, ctx.destination, 1200, ctx.currentTime, 0.08, "square", 0.12);
  }, [getCtx]);

  const playTimeUp = useCallback(() => {
    if (mutedRef.current) return;
    const ctx = getCtx();
    if (!ctx) return;
    ctx.resume().catch(() => {});
    const t = ctx.currentTime;
    // descending buzzer: three falling tones
    [440, 330, 220].forEach((freq, i) =>
      playTone(ctx, ctx.destination, freq, t + i * 0.28, 0.26, "sawtooth", 0.2),
    );
    // duck the music while the buzzer plays
    const g = musicGainRef.current?.gain;
    if (g) {
      g.cancelScheduledValues(t);
      g.setValueAtTime(MUSIC_DUCKED_GAIN, t);
      g.setValueAtTime(MUSIC_DUCKED_GAIN, t + 1.0);
      g.linearRampToValueAtTime(MUSIC_GAIN, t + 1.4);
    }
  }, [getCtx]);

  return { muted, toggleMute, playTick, playTimeUp };
};

/* ------------------------------- timer UI -------------------------------- */
// Rendered with key={currentQuestion}, so it starts fresh for every question.
const QuestionTimer = ({
  duration,
  active,
  onTick,
  onTimeUp,
}: {
  duration: number;
  active: boolean;
  onTick: () => void;
  onTimeUp: () => void;
}) => {
  const [timeLeft, setTimeLeft] = useState(duration);
  const onTickRef = useRef(onTick);
  const onTimeUpRef = useRef(onTimeUp);
  const firedRef = useRef(false);

  useEffect(() => {
    onTickRef.current = onTick;
    onTimeUpRef.current = onTimeUp;
  });

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (!active) return;
    if (timeLeft === 0) {
      if (!firedRef.current) {
        firedRef.current = true;
        onTimeUpRef.current();
      }
    } else if (timeLeft <= WARNING_AT) {
      onTickRef.current();
    }
  }, [timeLeft, active]);

  const danger = timeLeft <= WARNING_AT;
  const percent = (timeLeft / duration) * 100;

  return (
    <div className="flex items-center gap-3">
      <Timer
        className={`w-5 h-5 ${danger ? "text-red-500" : "text-gray-500"}`}
      />
      <div className="w-28 h-2 rounded-full bg-gray-200 overflow-hidden">
        <div
          className={`h-full transition-all duration-1000 ease-linear ${
            danger ? "bg-red-500" : "bg-blue-600"
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <motion.span
        key={danger ? timeLeft : "normal"}
        initial={danger ? { scale: 1.4 } : false}
        animate={{ scale: 1 }}
        className={`w-8 text-right text-sm font-bold tabular-nums ${
          danger ? "text-red-500" : "text-gray-700"
        }`}
      >
        {timeLeft}s
      </motion.span>
    </div>
  );
};

/* ------------------------------- component ------------------------------- */
const QuizQuestions: React.FC<QuizQuestionProps> = ({
  quiz,
  backgroundIcons,
  currentQuestion,
  answers,
  selectedOptionIndex,
  progress,
  onAnswerSelect,
  onNext,
  onPaymentPrompt,
  hasPaid,
  showPaymentModal,
  onClosePaymentModal,
  timePerQuestion = DEFAULT_TIME,
}) => {
  const question = quiz.questions[currentQuestion];
  const isKnowledge = quiz.quizType === "knowledge";
  const { muted, toggleMute, playTick, playTimeUp } = useQuizAudio();

  if (!question) return null;

  const progressVariants = {
    hidden: { width: 0 },
    visible: {
      width: `${progress}%`,
      transition: { type: "spring", stiffness: 100, damping: 15 },
    },
  };

  const hasAnswered = answers[currentQuestion] !== undefined;
  const pickedIndex = selectedOptionIndex?.[currentQuestion];
  const timedOut = hasAnswered && pickedIndex === TIMED_OUT_INDEX;
  const timerActive = !hasAnswered && !showPaymentModal;

  const handleSelect = (option: Option, index: number) => {
    if (hasAnswered) return;
    const correct = isOptionCorrect(option, question);
    onAnswerSelect(correct ? 1 : 0, index, correct);
  };

  const handleScoreSelect = (option: Option, index: number) => {
    if (hasAnswered) return;
    onAnswerSelect(option.score, index, false);
  };

  const handleTimeUp = () => {
    if (hasAnswered) return;
    playTimeUp();
    onAnswerSelect(0, TIMED_OUT_INDEX, false);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4 relative"
    >
      <BackgroundIcons quizType={quiz._id} backgroundIcons={backgroundIcons} />
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-3xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden relative z-10"
      >
        <div className="h-2 bg-gray-200">
          <motion.div
            variants={progressVariants}
            initial="hidden"
            animate="visible"
            className="h-full bg-blue-600"
          />
        </div>
        <div className="p-6 border-b border-gray-100">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {question.icon ? (
                <img
                  src={question.icon}
                  alt="quiz icon"
                  className="w-8 h-8 rounded-lg object-cover"
                />
              ) : (
                <CircleHelp className="w-8 h-8 text-blue-600" />
              )}
              <span className="font-semibold text-gray-800">
                {quiz.category}
              </span>
            </div>
            <div className="flex items-center gap-4">
              <QuestionTimer
                key={currentQuestion}
                duration={timePerQuestion}
                active={timerActive}
                onTick={playTick}
                onTimeUp={handleTimeUp}
              />
              <span className="text-sm text-gray-500">
                {currentQuestion + 1} of {hasPaid ? quiz.questions.length : 5}
              </span>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? "Unmute quiz sounds" : "Mute quiz sounds"}
                className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 transition"
              >
                {muted ? (
                  <VolumeX className="w-5 h-5" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>
        <div className="p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentQuestion}
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -50 }}
              transition={{ duration: 0.3 }}
            >
              {question.image && (
                <div className="flex justify-center mb-6">
                  <img
                    src={question.image}
                    alt="question visual"
                    className="max-h-56 w-full max-w-md object-cover rounded-2xl shadow-md"
                  />
                </div>
              )}

              <h2 className="text-2xl font-bold text-gray-800 mb-8 text-center">
                {question.question}
              </h2>

              <AnimatePresence>
                {timedOut && (
                  <motion.div
                    role="alert"
                    initial={{ opacity: 0, scale: 0.8, y: -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 300, damping: 18 }}
                    className="mb-6 flex items-center justify-center gap-3 rounded-2xl border-2 border-red-400 bg-red-50 px-4 py-3 text-red-600"
                  >
                    <motion.span
                      aria-hidden="true"
                      className="text-2xl"
                      animate={{ rotate: [-12, 12, -12] }}
                      transition={{ duration: 0.5, repeat: 3 }}
                    >
                      ⏰
                    </motion.span>
                    <span className="text-lg font-bold">
                      Time&apos;s up! Click Next to continue.
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="grid grid-cols-1 gap-4 mb-8">
                {question.options.map((option, index) => {
                  if (isKnowledge) {
                    const correct = isOptionCorrect(option, question);
                    const isPicked = pickedIndex === index;
                    let stateClasses =
                      "border-gray-200 hover:border-gray-300 hover:bg-gray-50 hover:shadow-md";

                    if (hasAnswered) {
                      if (correct) {
                        stateClasses =
                          "border-emerald-400 bg-emerald-50 shadow-lg";
                      } else if (isPicked) {
                        stateClasses = "border-red-400 bg-red-50 shadow-lg";
                      } else {
                        stateClasses = "border-gray-200 opacity-60";
                      }
                    }

                    return (
                      <motion.button
                        key={index}
                        onClick={() => handleSelect(option, index)}
                        disabled={hasAnswered}
                        className={`p-6 text-left rounded-xl border-2 transition-all min-h-[80px] flex items-center justify-between ${stateClasses} ${
                          hasAnswered ? "cursor-not-allowed" : ""
                        }`}
                        whileHover={hasAnswered ? {} : { scale: 1.02 }}
                        whileTap={hasAnswered ? {} : { scale: 0.98 }}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                      >
                        <div className="font-medium text-gray-800">
                          {option.text}
                        </div>
                        {hasAnswered && correct && (
                          <span className="flex-shrink-0 w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                            <Check className="w-4 h-4" />
                          </span>
                        )}
                        {hasAnswered && !correct && isPicked && (
                          <span className="flex-shrink-0 w-7 h-7 rounded-full bg-red-500 text-white flex items-center justify-center">
                            <X className="w-4 h-4" />
                          </span>
                        )}
                      </motion.button>
                    );
                  }

                  return (
                    <motion.button
                      key={index}
                      onClick={() => handleScoreSelect(option, index)}
                      disabled={hasAnswered}
                      className={`p-6 text-left rounded-xl border-2 transition-all min-h-[80px] flex items-center ${
                        pickedIndex === index
                          ? "border-blue-500 bg-blue-50 shadow-lg"
                          : "border-gray-200 hover:border-gray-300 hover:bg-gray-50 hover:shadow-md"
                      } ${hasAnswered ? "cursor-not-allowed" : ""} ${
                        timedOut ? "opacity-60" : ""
                      }`}
                      whileHover={hasAnswered ? {} : { scale: 1.02 }}
                      whileTap={hasAnswered ? {} : { scale: 0.98 }}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                    >
                      <div className="font-medium text-gray-800">
                        {option.text}
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {isKnowledge && hasAnswered && question.answer && (
                <div className="mb-6 text-center text-sm text-gray-500">
                  Correct answer:{" "}
                  <span className="font-semibold text-gray-700">
                    {question.answer}
                  </span>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="flex justify-end mt-8">
            <button
              onClick={onNext}
              disabled={!hasAnswered}
              className="py-3 px-8 bg-blue-600 text-white rounded-xl font-semibold hover:shadow-lg transform hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              {currentQuestion === (hasPaid ? quiz.questions.length - 1 : 5) - 1
                ? "Finish"
                : "Next"}
            </button>
          </div>
        </div>
      </motion.div>

      {showPaymentModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            className="bg-white rounded-2xl p-8 max-w-md w-full text-center"
          >
            <h2 className="text-2xl font-bold text-yellow-600 mb-4">
              Free Limit Reached
            </h2>
            <p className="text-gray-700 mb-6">
              Pay ₹9 to unlock all {quiz.questions.length} questions!
            </p>
            <button
              onClick={onPaymentPrompt}
              className="py-3 px-8 bg-green-500 text-white rounded-xl font-semibold hover:shadow-lg transform hover:scale-105 transition-all"
            >
              Pay ₹9 to Continue
            </button>
            <button
              onClick={onClosePaymentModal}
              className="mt-4 ml-4 py-2 px-4 bg-gray-200 rounded-xl"
            >
              Cancel
            </button>
          </motion.div>
        </motion.div>
      )}
    </motion.div>
  );
};

export default QuizQuestions;
