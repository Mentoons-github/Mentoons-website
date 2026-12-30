import { useEffect, useRef, useState } from "react";

const BackgroundMusic = () => {
  const audioRef = useRef<HTMLAudioElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;

    if (!audio) return;

    audio.volume = 0.12;

    return () => {
      audio.pause();
    };
  }, []);

  const toggleMusic = async () => {
    const audio = audioRef.current;

    if (!audio || isLoading) return;

    if (!audio.paused) {
      audio.pause();
      return;
    }

    try {
      setIsLoading(true);
      await audio.play();
    } catch (error) {
      console.error("Music playback failed:", error);
      setIsPlaying(false);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Background audio */}
      <audio
        ref={audioRef}
        src="/assets/v3/bg/bg-music.ogg"
        loop
        preload="none"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onError={() => setIsPlaying(false)}
      />

      {/* Floating music dial */}
      <div
        className="
          fixed bottom-2 right-4 md:right-8
          z-50 flex flex-col items-center group
        "
      >
        <button
          type="button"
          onClick={toggleMusic}
          disabled={isLoading}
          aria-pressed={isPlaying}
          aria-label={
            isPlaying ? "Turn off background music" : "Turn on background music"
          }
          className="
            relative h-12 w-12
            md:h-16 md:w-16
            cursor-pointer rounded-full
            transition-transform duration-300
            hover:scale-105 active:scale-95
            focus-visible:outline
            focus-visible:outline-2
            focus-visible:outline-offset-4
            focus-visible:outline-orange-500
            disabled:cursor-wait
          "
        >
          <svg
            viewBox="6 6 88 88"
            className="
              h-full w-full
              overflow-visible drop-shadow-lg
            "
            aria-hidden="true"
          >
            {/* Outer metallic dial */}
            <circle
              cx="50"
              cy="50"
              r="43"
              fill="#c4b9a9"
              stroke="#756c60"
              strokeWidth="2"
            />

            {/* Dial markings */}
            {Array.from({ length: 11 }, (_, i) => (
              <path
                key={i}
                d="M50 10V16"
                stroke="#756c60"
                strokeWidth="2"
                strokeLinecap="round"
                transform={`rotate(${i * 27 - 135} 50 50)`}
              />
            ))}

            {/* Rotating knob */}
            <g
              className="motion-reduce:!transition-none"
              style={{
                transformOrigin: "50px 50px",
                transform: `rotate(${isPlaying ? 120 : -120}deg)`,
                transition: "transform 650ms cubic-bezier(0.2, 1.5, 0.5, 1)",
              }}
            >
              {/* Knob body */}
              <circle
                cx="50"
                cy="50"
                r="29"
                fill="#494b4d"
                stroke="#303234"
                strokeWidth="3"
              />

              {/* Inner metallic ring */}
              <circle
                cx="50"
                cy="50"
                r="24"
                fill="none"
                stroke="#66686a"
                strokeWidth="1"
              />

              {/* Knob position indicator */}
              <path
                d="M50 26V36"
                stroke="#fff2ce"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </g>

            {/* Animated LED glow */}
            <circle
              cx="50"
              cy="88"
              r="7"
              fill="#50ce81"
              className={`
                transition-opacity duration-500
                ${
                  isPlaying
                    ? "opacity-30 animate-pulse motion-reduce:animate-none"
                    : "opacity-0"
                }
              `}
            />

            {/* LED indicator */}
            <circle
              cx="50"
              cy="88"
              r="4"
              fill={isPlaying ? "#50ce81" : "#8d6b62"}
              style={{
                transition: "fill 300ms ease",
                filter: isPlaying ? "drop-shadow(0 0 4px #50ce81)" : "none",
              }}
            />
          </svg>

          {/* Loading animation */}
          {isLoading && (
            <span
              className="
                absolute inset-0 rounded-full
                border-2 border-transparent
                border-t-orange-500
                animate-spin
                motion-reduce:animate-none
              "
            />
          )}
        </button>

        {/* Left-side hover tooltip */}
        <div
          className="
            pointer-events-none absolute
            right-full mr-3 top-1/2
            -translate-y-1/2 translate-x-2
            whitespace-nowrap rounded-lg
            bg-[#303234] px-3 py-2
            text-xs font-medium text-white
            shadow-lg opacity-0
            transition-all duration-300
            group-hover:translate-x-0
            group-hover:opacity-100
          "
        >
          {isLoading
            ? "Loading music..."
            : isPlaying
              ? "Turn music off"
              : "Turn music on"}

          {/* Tooltip arrow */}
          <span
            className="
              absolute left-full top-1/2
              -translate-y-1/2
              border-[6px] border-transparent
              border-l-[#303234]
            "
          />
        </div>
      </div>
    </>
  );
};

export default BackgroundMusic;
