import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth, useUser } from "@clerk/clerk-react";
import axios from "axios";

interface Plan {
  id: string;
  name: string;
  months: number;
  price: number;
  sessions?: number;
  originalPrice?: number;
}

interface FormState {
  parent: string;
  child: string;
  email: string;
  phone: string;
}

type FormErrors = Partial<Record<keyof FormState, string>>;
type LoadState = "loading" | "ready";

interface TimeSlot {
  label: string;
  endLabel: string;
  value: string;
  hour: number;
}

const API_URL: string =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";
const WORKSHOP_API = `${API_URL}/workshop`;
const PAYMENT_URL = `${import.meta.env.VITE_PROD_URL}/payment/initiate`;

const PLANS: Plan[] = [
  {
    id: "1-month-4-sessions",
    name: "1 Month",
    months: 1,
    sessions: 4,
    originalPrice: 1499,
    price: 1199,
  },
  {
    id: "1-month-8-sessions",
    name: "1 Month",
    months: 1,
    sessions: 8,
    originalPrice: 2499,
    price: 1999,
  },
  { id: "3-months", name: "3 Months", months: 3, price: 4999 },
  { id: "6-months", name: "6 Months", months: 6, price: 8999 },
];
const DEFAULT_PLAN_ID = "1-month-4-sessions";
const DURATIONS = [1, 3, 6];
const planLabel = (plan: Plan): string =>
  `${plan.name}${plan.sessions ? ` · ${plan.sessions} Sessions` : ""}`;

const FIRST_HOUR = 10;
const LAST_HOUR = 11;
const MONTHS_AHEAD = 3;
const MIN_LEAD_HOURS = 1;

const STICKY_TOP = 100;
const MOBILE_BREAKPOINT = 820;

const WORKSHOPS: Record<string, { title: string; color: string }> = {
  Hasyaras: { title: "Laughter Workshop", color: "#e63b2e" },
  "Instant Katha": { title: "Story Telling Workshop", color: "#1f5fff" },
  Kalakriti: { title: "Art, Paint & DIY Workshop", color: "#f26a1b" },
  Swar: { title: "Music Workshop", color: "#2bb673" },
  "Comic Making": { title: "Comic Making Workshop", color: "#e6a117" },
};
const AGES: Record<string, string> = {
  "6-12": "Ages 6–12",
  "13-19": "Ages 13–19",
};
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const has = (obj: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);

const inr = (n: number): string =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);

const pad = (n: number): string => String(n).padStart(2, "0");

const toISODate = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const fromISODate = (iso: string): Date => new Date(`${iso}T00:00:00`);

const startOfDay = (d: Date): Date =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());

const isWeekend = (d: Date): boolean => d.getDay() === 0 || d.getDay() === 6;

const formatLongDay = (iso: string): string =>
  fromISODate(iso).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });

const hourLabel = (hour: number): string => {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:00 ${hour < 12 ? "AM" : "PM"}`;
};

const buildTimeSlots = (): TimeSlot[] => {
  const slots: TimeSlot[] = [];
  for (let hour = FIRST_HOUR; hour < LAST_HOUR; hour += 1) {
    slots.push({
      label: hourLabel(hour),
      endLabel: hourLabel(hour + 1),
      value: `${pad(hour)}:00`,
      hour,
    });
  }
  return slots;
};

const TIME_SLOTS = buildTimeSlots();

const buildMonthCells = (month: Date): (Date | null)[] => {
  const days: Date[] = [];
  const total = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  for (let day = 1; day <= total; day += 1) {
    const d = new Date(month.getFullYear(), month.getMonth(), day);
    days.push(d);
  }
  const leading = (days[0].getDay() + 6) % 7;
  return [...Array<null>(leading).fill(null), ...days];
};

const perMonth = (plan: Plan): number => Math.round(plan.price / plan.months);

const savingPercent = (plan: Plan): number =>
  plan.originalPrice
    ? Math.round((1 - plan.price / plan.originalPrice) * 100)
    : 0;

const BookSlot = () => {
  const [params, setParams] = useSearchParams();
  const { getToken } = useAuth();
  const { user } = useUser();

  const workshopParam = params.get("workshop") ?? "";
  const ageParam = params.get("age") ?? "";
  const workshop = has(WORKSHOPS, workshopParam) ? workshopParam : "Hasyaras";
  const age = has(AGES, ageParam) ? ageParam : "6-12";
  const accent = WORKSHOPS[workshop].color;

  const [step, setStep] = useState<1 | 2>(1);
  const [planId, setPlanId] = useState<string>(DEFAULT_PLAN_ID);

  const today = useMemo(() => startOfDay(new Date()), []);
  const [viewMonth, setViewMonth] = useState<Date>(
    new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<TimeSlot | null>(null);
  const [bookedTimes, setBookedTimes] = useState<string[]>([]);
  const [slotsState, setSlotsState] = useState<LoadState>("ready");

  const [form, setForm] = useState<FormState>({
    parent: "",
    child: "",
    email: "",
    phone: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");

  useEffect(() => {
    const clerkEmail = user?.primaryEmailAddress?.emailAddress;
    if (clerkEmail) {
      setForm((f) => (f.email ? f : { ...f, email: clerkEmail }));
    }
  }, [user]);

  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    setSlotsState("loading");
    setBookedTimes([]);

    const query = new URLSearchParams({ workshop, ageGroup: age, date });
    fetch(`${WORKSHOP_API}/slots?${query.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("slots");
        const json = (await res.json()) as {
          data?: { bookedTimes?: string[] } | string[];
          bookedTimes?: string[];
        };
        const booked = Array.isArray(json.data)
          ? json.data
          : (json.data?.bookedTimes ?? json.bookedTimes ?? []);
        setBookedTimes(booked);
        setSlotsState("ready");
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setSlotsState("ready");
      });

    return () => controller.abort();
  }, [date, workshop, age]);

  const plan = PLANS.find((p) => p.id === planId) ?? PLANS[0];
  const slotReady = Boolean(date && time);
  const cells = useMemo(() => buildMonthCells(viewMonth), [viewMonth]);

  const lastBookable = useMemo(
    () => new Date(today.getFullYear(), today.getMonth() + MONTHS_AHEAD + 1, 0),
    [today],
  );
  const canGoPrev =
    viewMonth.getFullYear() > today.getFullYear() ||
    viewMonth.getMonth() > today.getMonth();
  const canGoNext =
    new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1) <=
    lastBookable;

  const isDayDisabled = (d: Date): boolean => {
    if (!isWeekend(d) || d < today || d > lastBookable) return true;
    if (d.getTime() === today.getTime()) {
      const cutoff = new Date().getHours() + MIN_LEAD_HOURS;
      return TIME_SLOTS.every((s) => s.hour < cutoff);
    }
    return false;
  };

  const isTimeDisabled = (slot: TimeSlot): boolean => {
    if (bookedTimes.includes(slot.value) || bookedTimes.includes(slot.label)) {
      return true;
    }
    if (date && fromISODate(date).getTime() === today.getTime()) {
      return slot.hour < new Date().getHours() + MIN_LEAD_HOURS;
    }
    return false;
  };

  const availableCount = TIME_SLOTS.filter((s) => !isTimeDisabled(s)).length;

  const chooseOption = (key: "workshop" | "age", value: string) => {
    const next = new URLSearchParams(params);
    next.set("workshop", key === "workshop" ? value : workshop);
    next.set("age", key === "age" ? value : age);
    setParams(next, { replace: true });
    setTime(null);
  };

  const pickDate = (d: Date) => {
    setDate(toISODate(d));
    setTime(null);
  };

  const changeMonth = (delta: number) => {
    setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));
  };

  const setField =
    (name: keyof FormState) => (e: ChangeEvent<HTMLInputElement>) => {
      const { value } = e.target;
      setForm((f) => ({ ...f, [name]: value }));
      setErrors((er) => ({ ...er, [name]: undefined }));
    };

  const cleanPhone = (): string =>
    form.phone
      .replace(/\D/g, "")
      .replace(/^91(?=\d{10}$)/, "")
      .slice(-10);

  const validate = (): boolean => {
    const er: FormErrors = {};
    if (!form.parent.trim()) er.parent = "Enter the parent or guardian's name";
    if (!form.child.trim()) er.child = "Enter your child's name";
    if (!EMAIL_REGEX.test(form.email.trim()))
      er.email = "Enter a valid email address";
    if (cleanPhone().length !== 10) er.phone = "Enter a 10-digit mobile number";
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const pay = async () => {
    if (!validate() || !date || !time) return;
    setPaying(true);
    setPayError("");

    try {
      const token = await getToken();
      if (!token) {
        setPayError("Please log in to continue");
        setPaying(false);
        return;
      }

      const parent = form.parent.trim();
      const child = form.child.trim();
      const email = form.email.trim().toLowerCase();

      const paymentData = {
        orderId: `WS-${Date.now()}`,
        amount: plan.price,
        totalAmount: plan.price,
        currency: "INR",
        productInfo: `${workshop} Weekend Workshop (${AGES[age]}) - ${planLabel(plan)}`,
        customerName: parent,
        firstName: parent,
        lastName: "",
        email,
        phone: cleanPhone(),
        status: "PENDING",
        user: user?.id,
        order_type: "workshop_purchase",
        platform: "workshop",
        workshopBooking: {
          workshop,
          ageGroup: age,
          planId: plan.id,
          planName: planLabel(plan),
          sessions: plan.sessions,
          months: plan.months,
          date,
          time: time.value,
          timeLabel: time.label,
          parentName: parent,
          childName: child,
        },
      };

      const response = await axios.post(PAYMENT_URL, paymentData, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.data) {
        throw new Error("Failed to initiate payment");
      }

      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = response.data;

      const gatewayForm = tempDiv.querySelector("form");
      if (gatewayForm) {
        document.body.appendChild(gatewayForm);
        gatewayForm.submit();
      } else {
        throw new Error("Payment form not found in response");
      }
    } catch (err) {
      console.error("Payment error:", err);
      if (axios.isAxiosError(err) && err.response) {
        setPayError(err.response.data?.message || "Failed to process payment");
      } else {
        setPayError(
          err instanceof Error
            ? err.message
            : "Failed to process payment. Please try again later.",
        );
      }
      setPaying(false);
    }
  };

  const gridRef = useRef<HTMLDivElement>(null);
  const colRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const place = () => {
      const grid = gridRef.current;
      const col = colRef.current;
      const card = cardRef.current;
      if (!grid || !col || !card) return;

      const release = () => {
        card.style.position = "";
        card.style.top = "";
        card.style.left = "";
        card.style.width = "";
        card.style.maxHeight = "";
        card.style.overflowY = "";
        col.style.minHeight = "";
      };

      if (window.innerWidth <= MOBILE_BREAKPOINT) {
        release();
        return;
      }
      const colRect = col.getBoundingClientRect();
      if (colRect.top >= STICKY_TOP) {
        release();
        return;
      }

      const cardHeight = card.offsetHeight;
      const gridBottom = grid.getBoundingClientRect().bottom;
      const top = Math.min(STICKY_TOP, gridBottom - cardHeight);

      col.style.minHeight = `${cardHeight}px`;
      card.style.position = "fixed";
      card.style.top = `${top}px`;
      card.style.left = `${colRect.left}px`;
      card.style.width = `${colRect.width}px`;
      card.style.maxHeight = `calc(100vh - ${top}px - 16px)`;
      card.style.overflowY = "auto";
    };

    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  });

  const headRef = useRef<HTMLElement>(null);
  const prevStep = useRef(step);

  useEffect(() => {
    if (prevStep.current === step) return;
    prevStep.current = step;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    headRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }, [step]);

  const rootStyle = { "--accent": accent } as CSSProperties;

  return (
    <main className="bs" style={rootStyle}>
      <Styles />

      <header
        className="bs-head"
        ref={headRef}
        style={{ scrollMarginTop: STICKY_TOP }}
      >
        <h1>Book a weekend workshop</h1>
        <p>Pick a workshop and weekend date, then pay to confirm your seat.</p>
      </header>

      <ol className="bs-steps" aria-label="Progress">
        <li
          className={step === 1 ? "on" : "past"}
          aria-current={step === 1 ? "step" : undefined}
        >
          Choose slot
        </li>
        <li
          className={step === 2 ? "on" : ""}
          aria-current={step === 2 ? "step" : undefined}
        >
          Your details and payment
        </li>
      </ol>

      <div className="bs-grid" ref={gridRef}>
        <div>
          {step === 1 && (
            <>
              <section className="bs-card">
                <h2>Workshop</h2>
                <div className="bs-chips" role="group" aria-label="Workshop">
                  {Object.entries(WORKSHOPS).map(([key, w]) => (
                    <button
                      key={key}
                      type="button"
                      className="bs-chip"
                      aria-pressed={workshop === key}
                      style={{ "--chip": w.color } as CSSProperties}
                      onClick={() => chooseOption("workshop", key)}
                    >
                      {key}
                    </button>
                  ))}
                </div>
                <p className="bs-sub">{WORKSHOPS[workshop].title}</p>

                <h2>Age group</h2>
                <div className="bs-chips" role="group" aria-label="Age group">
                  {Object.entries(AGES).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className="bs-chip"
                      aria-pressed={age === key}
                      onClick={() => chooseOption("age", key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="bs-card">
                <h2>Select duration</h2>
                <div className="bs-chips" role="group" aria-label="Duration">
                  {DURATIONS.map((months) => (
                    <button
                      key={months}
                      type="button"
                      className="bs-chip"
                      aria-pressed={plan.months === months}
                      onClick={() => {
                        if (plan.months !== months) {
                          const next = PLANS.find((p) => p.months === months);
                          if (next) setPlanId(next.id);
                        }
                      }}
                    >
                      {months} {months === 1 ? "Month" : "Months"}
                    </button>
                  ))}
                </div>
                <h2>
                  {plan.months === 1 ? "Select sessions" : "Plan details"}
                </h2>
                <div
                  className="bs-plans"
                  role="group"
                  aria-label="Session package"
                >
                  {PLANS.filter((p) => p.months === plan.months).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="bs-plan"
                      aria-pressed={planId === p.id}
                      onClick={() => setPlanId(p.id)}
                    >
                      <span className="bs-plan-name">
                        {p.sessions ? `${p.sessions} Sessions` : p.name}
                      </span>
                      {p.originalPrice && (
                        <del className="bs-original-price">
                          {inr(p.originalPrice)}
                        </del>
                      )}
                      <span className="bs-plan-price">{inr(p.price)}</span>
                      <span className="bs-plan-note">
                        {p.sessions
                          ? `${p.sessions / 4} session${p.sessions === 4 ? "" : "s"} per week · 4 weeks`
                          : `${inr(perMonth(p))} a month`}
                      </span>
                      {p.originalPrice && (
                        <span className="bs-plan-save">
                          Save {savingPercent(p)}%
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </section>

              <section className="bs-card">
                <h2>Date and time</h2>
                <p className="bs-sub bs-tight">
                  Weekend workshops run Saturday and Sunday, 10 AM to 11 AM.
                </p>

                <div className="bs-cal">
                  <div className="bs-cal-top">
                    <button
                      type="button"
                      className="bs-nav"
                      onClick={() => changeMonth(-1)}
                      disabled={!canGoPrev}
                      aria-label="Previous month"
                    >
                      ‹
                    </button>
                    <div className="bs-cal-title" aria-live="polite">
                      <strong>
                        {viewMonth.toLocaleDateString("en-IN", {
                          month: "long",
                        })}
                      </strong>
                      <span>{viewMonth.getFullYear()}</span>
                    </div>
                    <button
                      type="button"
                      className="bs-nav"
                      onClick={() => changeMonth(1)}
                      disabled={!canGoNext}
                      aria-label="Next month"
                    >
                      ›
                    </button>
                  </div>

                  <div className="bs-cal-grid" role="grid">
                    {WEEKDAYS.map((d) => (
                      <span key={d} className="bs-cal-dow" role="columnheader">
                        {d}
                      </span>
                    ))}
                    {cells.map((d, i) =>
                      d === null ? (
                        <span key={`blank-${i}`} aria-hidden="true" />
                      ) : (
                        <button
                          key={toISODate(d)}
                          type="button"
                          role="gridcell"
                          className={`bs-day${
                            d.getTime() === today.getTime() ? " today" : ""
                          }`}
                          aria-pressed={date === toISODate(d)}
                          aria-label={formatLongDay(toISODate(d))}
                          disabled={isDayDisabled(d)}
                          onClick={() => pickDate(d)}
                        >
                          {d.getDate()}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                <h2>Time</h2>
                {!date && (
                  <p className="bs-sub bs-tight">
                    Pick a date to see the open slot.
                  </p>
                )}
                {date && (
                  <>
                    <p className="bs-sub bs-tight" aria-live="polite">
                      {slotsState === "loading"
                        ? "Checking availability…"
                        : availableCount > 0
                          ? `${availableCount} open on ${formatLongDay(date)}`
                          : `Nothing open on ${formatLongDay(date)}. Try another date.`}
                    </p>
                    <div className="bs-times" role="group" aria-label="Time">
                      {TIME_SLOTS.map((slot) => (
                        <button
                          key={slot.value}
                          type="button"
                          className="bs-time"
                          aria-pressed={time?.value === slot.value}
                          disabled={
                            slotsState === "loading" || isTimeDisabled(slot)
                          }
                          onClick={() => setTime(slot)}
                        >
                          <strong>{slot.label}</strong>
                          <span>to {slot.endLabel}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </section>
            </>
          )}

          {step === 2 && (
            <section className="bs-card">
              <button
                type="button"
                className="bs-back"
                onClick={() => setStep(1)}
                disabled={paying}
              >
                ‹ Change slot
              </button>
              <h2>Your details</h2>
              <Field label="Parent or guardian name" error={errors.parent}>
                <input
                  value={form.parent}
                  onChange={setField("parent")}
                  autoComplete="name"
                />
              </Field>
              <Field label="Child’s name" error={errors.child}>
                <input value={form.child} onChange={setField("child")} />
              </Field>
              <Field label="Email" error={errors.email}>
                <input
                  type="email"
                  value={form.email}
                  onChange={setField("email")}
                  autoComplete="email"
                />
              </Field>
              <Field label="Mobile number" error={errors.phone}>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={form.phone}
                  onChange={setField("phone")}
                  autoComplete="tel"
                />
              </Field>
              {payError && (
                <p className="bs-error" role="alert">
                  {payError}
                </p>
              )}
            </section>
          )}
        </div>

        <div className="bs-side" ref={colRef}>
          <aside
            ref={cardRef}
            className="bs-card bs-summary"
            aria-label="Booking summary"
          >
            <h2>Your booking</h2>
            <dl>
              <dt>Workshop</dt>
              <dd>{workshop}</dd>
              <dt>Age group</dt>
              <dd>{AGES[age]}</dd>
              <dt>Plan</dt>
              <dd>{planLabel(plan)}</dd>
              <dt>First session</dt>
              <dd>
                {date && time
                  ? `${formatLongDay(date)}, ${time.label}`
                  : "Not chosen"}
              </dd>
            </dl>
            <p className="bs-bar-line">
              {planLabel(plan)}:{" "}
              {date && time
                ? `${formatLongDay(date)}, ${time.label}`
                : "pick a date and time"}
            </p>
            <p className="bs-total">
              <span>Total</span>
              <span className="bs-total-prices">
                {plan.originalPrice && (
                  <del className="bs-original-price">
                    {inr(plan.originalPrice)}
                  </del>
                )}
                <strong>{inr(plan.price)}</strong>
              </span>
            </p>

            {step === 1 ? (
              <button
                type="button"
                className="bs-cta"
                disabled={!slotReady}
                onClick={() => setStep(2)}
              >
                Continue
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="bs-cta"
                  disabled={paying}
                  onClick={() => void pay()}
                >
                  {paying
                    ? "Redirecting to payment…"
                    : `Pay ${inr(plan.price)}`}
                </button>
                <button
                  type="button"
                  className="bs-link"
                  onClick={() => setStep(1)}
                  disabled={paying}
                >
                  Change slot
                </button>
              </>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
};

interface FieldProps {
  label: string;
  error?: string;
  children: ReactNode;
}

const Field = ({ label, error, children }: FieldProps) => (
  <label className="bs-field">
    <span>{label}</span>
    {children}
    {error && <em role="alert">{error}</em>}
  </label>
);

const Styles = () => (
  <style>{`
@import url("https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;800&family=Nunito:wght@400;600;700&display=swap");

.bs { --ink:#1f1308; --paper:#fff8f0; --sun:#ffd23f;
  font-family:"Nunito",system-ui,sans-serif; color:var(--ink); background:var(--paper);
  min-height:100vh; padding:32px 20px 64px; box-sizing:border-box; }
.bs *, .bs *::before, .bs *::after { box-sizing:border-box; }
.bs h1, .bs h2 { font-family:"Baloo 2",system-ui,sans-serif; margin:0; line-height:1.1; }
.bs-head, .bs-steps, .bs-grid { max-width:980px; margin-left:auto; margin-right:auto; }
.bs-head h1 { font-size:clamp(2rem,5vw,3rem); font-weight:800; }
.bs-head p { margin:8px 0 0; font-size:1.05rem; }

.bs-steps { list-style:none; display:flex; gap:10px; padding:0; margin-top:22px; margin-bottom:22px; flex-wrap:wrap; }
.bs-steps li { padding:6px 16px; border:3px solid var(--ink); border-radius:999px; background:#fff; font-weight:700; opacity:.6; }
.bs-steps li.on { background:var(--accent); color:#fff; opacity:1; }
.bs-steps li.past { background:var(--sun); opacity:1; }

.bs-grid { display:grid; grid-template-columns:minmax(0,1fr) 300px; gap:22px; align-items:start; }
.bs-card { background:#fff; border:3px solid var(--ink); border-radius:14px; padding:22px;
  box-shadow:5px 5px 0 var(--ink); margin-bottom:22px; }
.bs-grid > div > .bs-card:last-child { margin-bottom:0; }
.bs-card h2 { font-size:1.35rem; font-weight:800; margin-bottom:12px; }
.bs-card h2:not(:first-child) { margin-top:24px; }
.bs-sub { margin:10px 0 0; color:#6b5a48; }
.bs-tight { margin:-4px 0 14px; }

.bs-chips { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:12px; }
.bs-chip { font:inherit; font-weight:700; padding:8px 16px; border:3px solid var(--ink); border-radius:999px;
  background:#fff; color:var(--ink); cursor:pointer; }
.bs-chip[aria-pressed="true"] { background:var(--chip, var(--accent)); color:#fff; }

.bs-plans { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:14px; }
.bs-plan { font:inherit; text-align:left; display:flex; flex-direction:column; gap:6px; padding:16px;
  border:3px solid var(--ink); border-radius:12px; background:#fff; color:var(--ink); cursor:pointer; }
.bs-plan[aria-pressed="true"] { background:#fff8e1; outline:4px solid var(--accent); outline-offset:2px; }
.bs-plan-name { font-family:"Baloo 2",sans-serif; font-weight:800; font-size:1.15rem; }
.bs-original-price { color:#6b5a48; font-size:.95rem; text-decoration:line-through; }
.bs-total-prices { display:flex; align-items:baseline; flex-wrap:wrap; gap:6px; }
.bs-plan-price { font-size:1.6rem; font-weight:800; color:var(--accent); }
.bs-plan-note { font-size:.92rem; color:#6b5a48; }
.bs-plan-save { align-self:flex-start; padding:2px 10px; border:2px solid var(--ink); border-radius:999px;
  background:var(--sun); font-size:.85rem; font-weight:800; }

.bs-cal { max-width:440px; border:3px solid var(--ink); border-radius:16px; background:#fff;
  box-shadow:4px 4px 0 var(--ink); margin-top:8px; }
.bs-cal-top { position:relative; display:flex; align-items:center; justify-content:space-between;
  padding:26px 16px 16px; background:var(--accent); color:#fff; border-bottom:3px solid var(--ink);
  border-radius:12px 12px 0 0; }
.bs-cal-top::before, .bs-cal-top::after { content:""; position:absolute; top:-12px; width:14px; height:26px;
  background:#fff; border:3px solid var(--ink); border-radius:8px; }
.bs-cal-top::before { left:22%; }
.bs-cal-top::after { right:22%; }
.bs-cal-title { display:flex; flex-direction:column; align-items:center; line-height:1.05; }
.bs-cal-title strong { font-family:"Baloo 2",sans-serif; font-size:1.7rem; font-weight:800; }
.bs-cal-title span { font-weight:700; opacity:.9; }
.bs-nav { font:inherit; font-size:1.5rem; line-height:1; width:40px; height:40px; border:3px solid var(--ink);
  border-radius:50%; background:#fff; color:var(--ink); cursor:pointer; }
.bs-nav:disabled { opacity:.35; cursor:not-allowed; }
.bs-cal-grid { display:grid; grid-template-columns:repeat(7,1fr); gap:8px 4px; padding:16px; }
.bs-cal-dow { text-align:center; font-weight:700; font-size:.88rem; color:#6b5a48; padding-bottom:6px;
  border-bottom:2px dotted #cdbfae; margin-bottom:2px; }
.bs-day { position:relative; padding:0; font:inherit; font-weight:700; font-size:1.02rem; aspect-ratio:1; max-width:56px;
  width:100%; justify-self:center; border:3px solid transparent; border-radius:50%; background:transparent;
  color:var(--ink); cursor:pointer; }
.bs-day:hover:not(:disabled):not([aria-pressed="true"]) { background:#fff1d6; }
.bs-day.today::after { content:""; position:absolute; left:50%; bottom:5px; width:5px; height:5px;
  margin-left:-2.5px; border-radius:50%; background:var(--accent); }
.bs-day[aria-pressed="true"] { background:var(--sun); border-color:var(--ink); font-weight:800;
  box-shadow:2px 2px 0 var(--ink); }
.bs-day:disabled { color:#c4b7a7; cursor:not-allowed; }

.bs-times { display:grid; grid-template-columns:repeat(auto-fill,minmax(120px,1fr)); gap:10px; }
.bs-time { font:inherit; display:flex; flex-direction:column; align-items:flex-start; gap:2px; padding:10px 12px;
  border:3px solid var(--ink); border-radius:10px; background:#fff; color:var(--ink); cursor:pointer; text-align:left; }
.bs-time span { font-size:.85rem; color:#6b5a48; }
.bs-time[aria-pressed="true"] { background:var(--accent); color:#fff; }
.bs-time[aria-pressed="true"] span { color:#fff; opacity:.9; }
.bs-time:disabled { opacity:.35; cursor:not-allowed; background:repeating-linear-gradient(45deg,#fff,#fff 6px,#f1e8dc 6px,#f1e8dc 12px); }
.bs-time:disabled strong { text-decoration:line-through; }

.bs-field { display:block; margin-bottom:16px; }
.bs-field span { display:block; font-weight:700; margin-bottom:6px; }
.bs-field input { width:100%; font:inherit; padding:11px 12px; border:3px solid var(--ink); border-radius:10px; background:#fff; color:var(--ink); }
.bs-field em { display:block; margin-top:6px; color:#b3261e; font-style:normal; font-size:.92rem; }

.bs-summary { margin-bottom:0; }
.bs-bar-line, .bs-back { display:none; }
.bs-summary dl { margin:0 0 14px; }
.bs-summary dt { font-size:.9rem; color:#6b5a48; }
.bs-summary dd { margin:0 0 10px; font-weight:700; }
.bs-total { display:flex; justify-content:space-between; align-items:baseline; margin:0 0 16px; padding-top:12px; border-top:3px dashed var(--ink); }
.bs-total strong { font-family:"Baloo 2",sans-serif; font-size:1.7rem; }

.bs-cta { width:100%; font:inherit; font-weight:800; font-size:1.05rem; padding:13px 16px; background:var(--sun);
  color:var(--ink); border:3px solid var(--ink); border-radius:10px; cursor:pointer; box-shadow:3px 3px 0 var(--ink); }
.bs-cta:disabled { opacity:.5; cursor:not-allowed; box-shadow:none; }
.bs-link { display:block; margin:12px auto 0; background:none; border:0; font:inherit; font-weight:700;
  color:var(--ink); text-decoration:underline; cursor:pointer; padding:0; }
.bs-error { color:#b3261e; font-weight:600; margin:8px 0 0; }

.bs button:focus-visible, .bs input:focus-visible { outline:4px solid var(--accent); outline-offset:2px; }

@media (max-width:820px) {
  .bs { padding-bottom:170px; }
  .bs-grid { grid-template-columns:1fr; }

  .bs-summary { position:fixed; left:0; right:0; bottom:0; top:auto; z-index:50; width:auto; max-height:none;
    margin:0; border-width:3px 0 0; border-radius:0; box-shadow:none;
    padding:12px 16px calc(12px + env(safe-area-inset-bottom));
    display:grid; grid-template-columns:1fr auto; gap:6px 14px; align-items:center; }
  .bs-summary h2, .bs-summary dl, .bs-summary .bs-link { display:none; }
  .bs-bar-line { display:block; grid-column:1 / -1; margin:0; font-size:.9rem; color:#6b5a48; }
  .bs-summary .bs-total { margin:0; padding:0; border:0; flex-direction:column; align-items:flex-start; gap:0; }
  .bs-summary .bs-total strong { font-size:1.4rem; }
  .bs-summary .bs-cta { width:auto; min-width:150px; }
  .bs-back { display:inline-block; margin:0 0 14px; padding:0; background:none; border:0; font:inherit;
    font-weight:700; color:var(--ink); text-decoration:underline; cursor:pointer; }
}
`}</style>
);

export default BookSlot;
