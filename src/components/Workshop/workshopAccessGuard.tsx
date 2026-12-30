import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";
import { useAuth } from "@clerk/clerk-react";
import { checkWorkshopAccess } from "@/api/workshop/workshopPayment";

type State = "checking" | "allowed" | "denied" | "error";

const Centered = ({ children }: { children: ReactNode }) => (
  <div className="grid min-h-[60vh] place-items-center p-6 text-center">
    {children}
  </div>
);

const WorkshopAccessGuard = ({ children }: { children: ReactNode }) => {
  const { workshop = "" } = useParams<{ workshop: string }>();
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const location = useLocation();
  const [state, setState] = useState<State>("checking");

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;
    setState("checking");
    (async () => {
      try {
        const { hasAccess } = await checkWorkshopAccess(workshop);
        if (!cancelled) setState(hasAccess ? "allowed" : "denied");
      } catch (err) {
        console.error("Workshop access check failed:", err);
        if (!cancelled) setState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, getToken, workshop]);

  if (!isLoaded) return <Centered>Loading…</Centered>;

  if (!isSignedIn) {
    return (
      <Navigate
        to="/sign-in"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  if (state === "checking") return <Centered>Checking your access…</Centered>;

  if (state === "error") {
    return (
      <Centered>
        <div>
          <p className="font-bold">We couldn't verify your access.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-3 rounded-xl border-[3px] border-[#1f1308] bg-[#ffd23f] px-6 py-2 font-bold shadow-[4px_4px_0_#1f1308]"
          >
            Try again
          </button>
        </div>
      </Centered>
    );
  }

  if (state === "denied") {
    // Not enrolled (or plan expired): send them to the workshops page
    return (
      <Navigate
        to={`/mentoons-workshops?workshop=${encodeURIComponent(workshop)}`}
        replace
      />
    );
  }

  return <>{children}</>;
};

export default WorkshopAccessGuard;
