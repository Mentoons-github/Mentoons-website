import { useEffect, useRef } from "react";
import "./santaAnimation.css";

type Props = {
  /** Master volume, 0 to 1 */
  volume?: number;
  /** Turn all sound on or off */
  sound?: boolean;
  /** Optional sleigh-bell loop file (plays under the tune) */
  audioSrc?: string;
  /** Play the Jingle Bells tune, synthesized in the browser (no file needed) */
  melody?: boolean;
  /** Flight height as a fraction of the screen height: 0 = top, 0.5 = middle */
  top?: number;
};

const PLAYED_KEY = "flyingSantaPlayed";

/* Jingle Bells chorus (public domain): [frequency Hz, start beat, length in beats] */
const E = 659.25,
  G = 783.99,
  C = 1046.5,
  D = 587.33,
  F = 698.46;
const BEAT = 0.27;
const NOTES: [number, number, number][] = [
  [E, 0, 1],
  [E, 1, 1],
  [E, 2, 2],
  [E, 4, 1],
  [E, 5, 1],
  [E, 6, 2],
  [E, 8, 1],
  [G, 9, 1],
  [C, 10, 1.5],
  [D, 11.5, 0.5],
  [E, 12, 4],
  [F, 16, 1],
  [F, 17, 1],
  [F, 18, 1.5],
  [F, 19.5, 0.5],
  [F, 20, 1],
  [E, 21, 1],
  [E, 22, 1],
  [E, 23, 0.5],
  [E, 23.5, 0.5],
  [E, 24, 1],
  [D, 25, 1],
  [D, 26, 1],
  [E, 27, 1],
  [D, 28, 2],
  [G, 30, 2],
];

/* ---------- artwork ---------- */

function Leg({
  x,
  y,
  delay,
  color,
}: {
  x: number;
  y: number;
  delay: number;
  color: string;
}) {
  return (
    <g className="fs-thigh" style={{ animationDelay: `${delay}s` }}>
      <rect x={x} y={y} width={7} height={17} rx={3.5} fill={color} />
      <g className="fs-shin" style={{ animationDelay: `${delay - 0.1}s` }}>
        <rect
          x={x + 0.6}
          y={y + 14}
          width={5.8}
          height={18}
          rx={2.6}
          fill={color}
        />
        <rect
          x={x + 0.2}
          y={y + 30}
          width={6.6}
          height={4.5}
          rx={2}
          fill="#2a1a10"
        />
      </g>
    </g>
  );
}

function Deer({ lead = false }: { lead?: boolean }) {
  return (
    <>
      {/* far legs */}
      <Leg x={10} y={14} delay={0} color="#5b371c" />
      <Leg x={56} y={14} delay={0.27} color="#5b371c" />
      {/* body, belly, tail */}
      <path
        d="M-4 0C-4-15 12-21 34-20C54-19 66-10 64 3C62 15 48 21 30 21C10 21-4 15-4 0Z"
        fill="url(#fs-body)"
      />
      <ellipse cx={34} cy={15} rx={20} ry={5} fill="#ecd6b0" opacity={0.85} />
      <path d="M-3-8q-10-4-9 5q3 6 9 3z" fill="#fff" />
      {/* near legs */}
      <Leg x={2} y={14} delay={0.27} color="#7d4b27" />
      <Leg x={48} y={14} delay={0} color="#7d4b27" />
      {/* neck, collar, bell */}
      <path
        d="M50-12C58-34 70-44 82-44L92-31C80-28 72-16 68 2Z"
        fill="url(#fs-body)"
      />
      <path
        d="M58-22q10 5 15 15"
        stroke="#ffd56a"
        strokeWidth={3}
        fill="none"
      />
      <circle cx={71} cy={-6} r={3.4} fill="#ffd56a" />
      {/* antlers */}
      <path
        d="M86-45C82-62 74-68 71-78M79-60C72-60 68-64 65-68M85-53C91-61 99-63 103-71M91-58C97-58 101-56 105-57"
        stroke="#e8cf9f"
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
      {/* head */}
      <ellipse
        cx={91}
        cy={-37}
        rx={11}
        ry={8}
        transform="rotate(25 91 -37)"
        fill="#b07a45"
      />
      <ellipse
        cx={102}
        cy={-31}
        rx={8}
        ry={6}
        transform="rotate(25 102 -31)"
        fill="#c99560"
      />
      <path d="M84-43l-10-7l2 11z" fill="#8a5a33" />
      <circle cx={93} cy={-39} r={2} fill="#1a0f08" />
      <circle cx={93.7} cy={-39.8} r={0.7} fill="#fff" />
      {lead ? (
        <>
          <circle
            className="fs-nose"
            cx={109}
            cy={-29}
            r={11}
            fill="url(#fs-glow)"
          />
          <circle cx={109} cy={-29} r={3.4} fill="#ff3b3b" />
        </>
      ) : (
        <circle cx={109} cy={-29} r={3} fill="#2a1a10" />
      )}
    </>
  );
}

export default function FlyingSanta({
  volume = 0.15,
  sound = true,
  audioSrc = "/sleigh-bells.mp3",
  melody = true,
  top = 0.2,
}: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const sleigh = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = layer.current,
      ship = sleigh.current;
    if (
      !root ||
      !ship ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    // Already shown in this browser session: do nothing (delete these 3 lines to allow replay after refresh)
    try {
      if (sessionStorage.getItem(PLAYED_KEY)) return;
    } catch {
      /* storage unavailable, fall through */
    }

    const audio = new Audio(audioSrc);
    audio.loop = true;
    audio.volume = 0;

    let ctx: AudioContext | null = null;
    let master: GainNode | null = null;
    let enabled = false,
      frame = 0,
      timer = 0,
      stopped = false;
    const particles = new Set<HTMLElement>();

    // Browsers only allow sound after a click or key press
    const unlock = () => {
      enabled = true;
      if (melody && sound && !ctx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AC) {
          ctx = new AC();
          master = ctx.createGain();
          master.gain.value = 0;
          master.connect(ctx.destination);
        }
      }
      ctx?.resume().catch(() => {});
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    // Soft bell-like notes: a sine plus two quieter overtones
    const playMelody = () => {
      if (!ctx || !master) return;
      const c = ctx,
        out = master,
        t0 = c.currentTime + 0.1;
      NOTES.forEach(([freq, beat, len]) => {
        const start = t0 + beat * BEAT,
          dur = len * BEAT * 0.8;
        (
          [
            [1, 1],
            [2, 0.35],
            [3, 0.14],
          ] as const
        ).forEach(([mult, level]) => {
          const osc = c.createOscillator(),
            env = c.createGain();
          osc.type = "sine";
          osc.frequency.value = freq * mult;
          env.gain.setValueAtTime(0, start);
          env.gain.linearRampToValueAtTime(0.22 * level, start + 0.006);
          env.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.45);
          osc.connect(env);
          env.connect(out);
          osc.start(start);
          osc.stop(start + dur + 0.5);
        });
      });
    };

    const remove = (el: HTMLElement) => {
      el.remove();
      particles.delete(el);
    };

    const spawn = (x: number, y: number, gift: boolean, index = 0) => {
      const el = document.createElement("span");
      el.className = gift ? "fs-gift" : "fs-spark";
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      if (gift) {
        el.style.setProperty(
          "--gift-color",
          ["#d83c49", "#2a8fe8", "#29966e"][index],
        );
        el.style.setProperty("--fall", `${window.innerHeight - y + 100}px`);
        el.innerHTML = "<i></i><b></b>";
      }
      root.appendChild(el);
      particles.add(el);
      el.addEventListener("animationend", () => remove(el), { once: true });
    };

    // Position is set here, so the flight height does not depend on the CSS file
    ship.style.position = "fixed";
    ship.style.left = "0px";
    ship.style.top = "0px";
    ship.style.bottom = "auto";

    const fly = () => {
      if (stopped) return;
      if (document.hidden) {
        timer = window.setTimeout(fly, 5000);
        return;
      }

      // Mark as played once the flight actually begins
      try {
        sessionStorage.setItem(PLAYED_KEY, "1");
      } catch {
        /* ignore */
      }

      const duration = 13000,
        start = performance.now();
      let dropped = 0,
        lastSpark = 0,
        playing = false;
      ship.style.visibility = "visible";

      const tick = (now: number) => {
        if (stopped) return;
        const elapsed = now - start,
          t = Math.min(elapsed / duration, 1);
        const width = ship.offsetWidth,
          vw = window.innerWidth;

        const x = -width + (vw + width + 30) * t;
        const base = Math.max(72, window.innerHeight * top);
        const y = base + 16 * Math.sin(t * Math.PI * 2);
        ship.style.transform = `translate3d(${x}px,${y}px,0) rotate(${Math.sin(t * 6) * 3}deg)`;

        if (sound && enabled && !playing && t < 0.8) {
          playing = true;
          audio.currentTime = 0;
          audio.play().catch(() => {});
          if (melody) playMelody();
        }

        // Fade in at the start and out at the end
        const level = Math.max(
          0,
          Math.min(
            1,
            volume * Math.min(1, elapsed / 1500, (duration - elapsed) / 2000),
          ),
        );
        audio.volume = level;
        if (master) master.gain.value = Math.min(1, level * 2.5);

        // Gifts leave the sack, sparkles trail from the back of the sleigh
        const gx = x + width * 0.13;
        if (dropped < 3 && gx > vw * [0.18, 0.46, 0.74][dropped]) {
          spawn(gx, y + width * 0.1, true, dropped);
          dropped++;
        }
        if (now - lastSpark > 70 && x + width * 0.04 > 0 && x < vw) {
          spawn(x + width * 0.03, y + width * 0.24 + Math.random() * 14, false);
          lastSpark = now;
        }

        if (t < 1) {
          frame = requestAnimationFrame(tick);
        } else {
          // Finished: hide and do NOT schedule another flight
          ship.style.visibility = "hidden";
          audio.pause();
          if (master) master.gain.value = 0;
        }
      };
      frame = requestAnimationFrame(tick);
    };

    timer = window.setTimeout(fly, 4000);

    return () => {
      stopped = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      audio.pause();
      ctx?.close().catch(() => {});
      particles.forEach(remove);
      ship.style.visibility = "hidden";
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [volume, sound, audioSrc, melody, top]);

  return (
    <div ref={layer} className="fs-layer" aria-hidden="true">
      <div ref={sleigh} className="fs-sleigh">
        <svg viewBox="0 0 420 150" width="100%" style={{ overflow: "visible" }}>
          <defs>
            <linearGradient id="fs-red" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ff5d5d" />
              <stop offset="1" stopColor="#b01f2e" />
            </linearGradient>
            <linearGradient id="fs-gold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff0a8" />
              <stop offset="1" stopColor="#e0a526" />
            </linearGradient>
            <linearGradient id="fs-sack" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#c39655" />
              <stop offset="1" stopColor="#7a5529" />
            </linearGradient>
            <linearGradient id="fs-body" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#bd7f45" />
              <stop offset="1" stopColor="#7b4a27" />
            </linearGradient>
            <radialGradient id="fs-glow">
              <stop offset="0" stopColor="#ff4040" stopOpacity={0.95} />
              <stop offset="1" stopColor="#ff4040" stopOpacity={0} />
            </radialGradient>
          </defs>

          {/* reindeer (rear one is darker so it reads as further away) */}
          <g
            transform="translate(180,92) scale(.94)"
            style={{ filter: "brightness(.82)" }}
          >
            <Deer />
          </g>
          <g transform="translate(264,84)">
            <Deer lead />
          </g>

          {/* harness, reins and bells */}
          <path
            d="M156 100C190 106 220 106 238 100S300 98 332 90"
            stroke="#ffd56a"
            strokeWidth={1.6}
            fill="none"
          />
          <path
            d="M154 90C220 84 300 76 346 72"
            stroke="#5a3b22"
            strokeWidth={1.4}
            fill="none"
          />
          <circle cx={200} cy={105} r={3} fill="#ffd56a" />
          <circle cx={252} cy={103} r={3} fill="#ffd56a" />
          <circle cx={302} cy={96} r={3} fill="#ffd56a" />

          {/* sleigh and Santa */}
          <g transform="translate(0,16)">
            {/* runners */}
            <path
              d="M12 118C40 126 112 126 150 118C172 113 174 96 160 88"
              stroke="url(#fs-gold)"
              strokeWidth={5}
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M14 118C2 116 0 102 10 96"
              stroke="url(#fs-gold)"
              strokeWidth={5}
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M56 108V120M118 108V120"
              stroke="#e0a526"
              strokeWidth={3}
            />

            {/* sack of presents */}
            <path
              d="M30 60C22 34 44 20 64 26C82 32 82 50 80 60Z"
              fill="url(#fs-sack)"
            />
            <path
              d="M44 28q14-6 28 2"
              stroke="#ffd56a"
              strokeWidth={4}
              fill="none"
              strokeLinecap="round"
            />
            <rect x={40} y={12} width={16} height={15} rx={2} fill="#3a9bff" />
            <path d="M48 12v15M40 19.5h16" stroke="#fff" strokeWidth={2.5} />
            <rect
              x={58}
              y={9}
              width={14}
              height={14}
              rx={2}
              fill="#2fc07a"
              transform="rotate(10 65 16)"
            />
            <path
              d="M65 9v14"
              stroke="#ff6b8a"
              strokeWidth={2.5}
              transform="rotate(10 65 16)"
            />

            {/* Santa: coat, arm, mitten */}
            <ellipse cx={116} cy={52} rx={19} ry={21} fill="url(#fs-red)" />
            <path
              d="M126 42C140 44 148 50 152 56"
              stroke="#d62f3a"
              strokeWidth={9}
              strokeLinecap="round"
              fill="none"
            />
            <circle cx={150} cy={55} r={5.5} fill="#fff" />
            <circle cx={155} cy={58} r={5} fill="#3a2a22" />

            {/* head, face, beard */}
            <circle cx={116} cy={25} r={11} fill="#f6cfa8" />
            <circle cx={123} cy={29} r={3} fill="#ff8f9a" opacity={0.6} />
            <circle cx={122} cy={24} r={1.5} fill="#222" />
            <circle cx={127} cy={27} r={3} fill="#f2a08e" />
            <circle cx={111} cy={36} r={7} fill="#fff" />
            <circle cx={120} cy={38} r={7} fill="#fff" />
            <circle cx={127} cy={33} r={5} fill="#fff" />
            <ellipse
              cx={125}
              cy={30}
              rx={6.5}
              ry={3}
              fill="#fff"
              transform="rotate(-12 125 30)"
            />

            {/* hat with trailing tail and pom */}
            <path d="M106 14C106-2 124-4 132 8L130 14Z" fill="url(#fs-red)" />
            <path
              d="M108 8C96 6 88 14 88 26"
              stroke="#d62f3a"
              strokeWidth={9}
              strokeLinecap="round"
              fill="none"
            />
            <circle cx={88} cy={29} r={5.5} fill="#fff" />
            <rect x={104} y={12} width={27} height={8} rx={4} fill="#fff" />

            {/* sleigh body and gold trim */}
            <path
              d="M26 66C26 56 34 52 46 52H142C154 52 158 60 154 72C150 92 128 106 100 108H56C38 108 26 90 26 66Z"
              fill="url(#fs-red)"
            />
            <path
              d="M154 72C166 70 172 60 166 50"
              stroke="url(#fs-gold)"
              strokeWidth={4}
              fill="none"
              strokeLinecap="round"
            />
            <path d="M32 72H150" stroke="#ffd56a" strokeWidth={3} />
            <path
              d="M40 86C60 80 80 92 100 86S128 80 142 86"
              stroke="#ffd56a"
              strokeWidth={2}
              fill="none"
              opacity={0.85}
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
