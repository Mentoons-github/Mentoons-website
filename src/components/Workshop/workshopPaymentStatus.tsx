import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

import { workshopLearnPath } from "@/utils/workshopSlug";
import {
  fetchWorkshopOrder,
  type WorkshopEnrollment,
} from "@/api/workshop/workshopPayment";

const WorkshopPaymentStatus = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { isLoaded, isSignedIn, getToken } = useAuth();

  const orderId = params.get("orderId") ?? "";
  const urlStatus = (params.get("status") ?? "").toUpperCase();

  const [enrollment, setEnrollment] = useState<WorkshopEnrollment | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn || !orderId) {
      setLoading(false);
      return;
    }
    (async () => {
      try {
        setEnrollment(await fetchWorkshopOrder(orderId));
      } catch (err) {
        console.error("Failed to load workshop order:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, [isLoaded, isSignedIn, orderId, getToken]);

  const success = enrollment?.status === "SUCCESS";
  const learnPath = enrollment
    ? `${workshopLearnPath(enrollment.workshop)}?ageGroup=${encodeURIComponent(enrollment.ageGroup)}`
    : "";

  useEffect(() => {
    if (!success || !enrollment) return;
    const t = setTimeout(() => navigate(learnPath, { replace: true }), 4000);
    return () => clearTimeout(t);
  }, [success, enrollment, learnPath, navigate]);

  const failureText =
    urlStatus === "ABORTED"
      ? "You cancelled the payment."
      : urlStatus === "INVALID"
        ? "We couldn't verify the payment amount. If money was deducted, please contact support."
        : params.get("message") || "Your payment didn't go through.";

  return (
    <section className="grid min-h-[70vh] place-items-center bg-white p-6">
      <div className="w-full max-w-md rounded-3xl border-4 border-[#1f1308] bg-[#fff7df] p-8 text-center shadow-[8px_8px_0_#1f1308]">
        {loading ? (
          <>
            <Loader2 className="mx-auto animate-spin" size={48} />
            <p className="mt-4 font-bold">Confirming your payment…</p>
          </>
        ) : success && enrollment ? (
          <>
            <div className="mx-auto grid h-20 w-20 place-items-center rounded-full border-[3px] border-[#1f1308] bg-[#7fe3ae] shadow-[4px_4px_0_#1f1308]">
              <CheckCircle2 size={44} strokeWidth={2.5} />
            </div>
            <h1 className="mt-4 text-3xl font-black text-[#e63b2e]">
              PAYMENT SUCCESSFUL!
            </h1>
            <p className="mt-2 font-semibold">
              {enrollment.childName} is enrolled in <b>{enrollment.workshop}</b>{" "}
              (ages {enrollment.ageGroup}).
            </p>
            {enrollment.slotDate && (
              <p className="mt-1 text-sm font-semibold">
                First session: {enrollment.slotDate} at {enrollment.slotTime}
              </p>
            )}
            {enrollment.expiresAt && (
              <p className="mt-1 text-sm text-gray-600">
                Access until {new Date(enrollment.expiresAt).toDateString()}
              </p>
            )}
            <Link
              to={learnPath}
              className="mt-6 inline-block rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] px-8 py-3 text-lg font-black shadow-[4px_4px_0_#1f1308]"
            >
              START LEARNING →
            </Link>
            <p className="mt-3 text-xs text-gray-600">
              Redirecting automatically…
            </p>
          </>
        ) : (
          <>
            <div className="mx-auto grid h-20 w-20 place-items-center rounded-full border-[3px] border-[#1f1308] bg-[#ff8f85] shadow-[4px_4px_0_#1f1308]">
              <XCircle size={44} strokeWidth={2.5} />
            </div>
            <h1 className="mt-4 text-3xl font-black text-[#e63b2e]">
              PAYMENT NOT COMPLETED
            </h1>
            <p className="mt-2 font-semibold">{failureText}</p>
            <Link
              to="/mentoons-workshops"
              className="mt-6 inline-block rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] px-8 py-3 text-lg font-black shadow-[4px_4px_0_#1f1308]"
            >
              BACK TO WORKSHOPS
            </Link>
          </>
        )}
      </div>
    </section>
  );
};

export default WorkshopPaymentStatus;
