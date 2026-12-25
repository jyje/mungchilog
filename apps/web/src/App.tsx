import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getMe } from "./api";
import { TripListPage } from "./pages/TripListPage";
import { TripDayPage } from "./pages/TripDayPage";
import { ImportPage } from "./pages/ImportPage";
import { NewTripPage } from "./pages/NewTripPage";
import { LoginPage } from "./pages/LoginPage";
import { PendingPage } from "./pages/PendingPage";
import { AdminPage } from "./pages/AdminPage";
import { AppNav } from "./components/AppNav";
import { Toaster } from "./components/ui/sonner";
import { GalleryPage } from "./pages/GalleryPage";
import { canAccessCurrentGallery } from "./galleryAccess";

// Hand-rolled router: this app only ever has a handful of route shapes,
// so a real router dependency isn't worth the bytes (see PLAN.md's
// decision to skip the original TanStack Router plan).
export default function App() {
  const [path, setPath] = useState(window.location.pathname);
  const isGalleryRoute = path === "/gallery" && canAccessCurrentGallery();

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function navigate(next: string) {
    window.history.pushState({}, "", next);
    setPath(next);
  }

  // A client-side route change leaves focus on a control that no longer
  // exists, and says nothing to a screen reader. Move it to the new page.
  const previousPath = useRef(path);
  useEffect(() => {
    if (previousPath.current === path) return;
    previousPath.current = path;
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [path]);

  // /auth/* is real server-side navigation (OIDC redirect round-trip),
  // never an SPA route - never intercept it here.
  const { data: me, isLoading, isFetchedAfterMount } = useQuery({
    queryKey: ["me"],
    queryFn: getMe,
    enabled: !isGalleryRoute,
    // The query cache is persisted for offline itineraries. Authentication
    // itself must always be confirmed by this browser session before any of
    // that cache is allowed to render, especially after a user switch.
    staleTime: 0,
    refetchOnMount: "always",
  });

  // M6: gate every SPA route behind login + admin approval. Redirects run
  // as an effect (not during render) since they're a side effect of data
  // that just loaded, not something to compute inline.
  useEffect(() => {
    if (isGalleryRoute || isLoading || !isFetchedAfterMount) return;
    if (!me && path !== "/login") {
      navigate("/login");
    } else if (me) {
      if (me.status === "pending" && path !== "/pending") navigate("/pending");
      else if (me.status === "approved" && (path === "/login" || path === "/pending")) navigate("/trips");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, isGalleryRoute, isLoading, isFetchedAfterMount, path]);

  // Every branch below funnels through this single return so the toaster -
  // used by the auth pages' own error handling, and available to any page -
  // stays mounted no matter which route/loading state is showing.
  let content: ReactNode;
  if (isGalleryRoute) content = <GalleryPage />;
  else if (path === "/login") content = <LoginPage />;
  else if (isLoading || !isFetchedAfterMount) content = <p className="meta page" role="status">불러오는 중...</p>;
  else if (!me) content = null; // redirecting to /login
  else if (path === "/pending" || me.status === "pending") content = <PendingPage me={me} />;
  else {
    const dayMatch = path.match(/^\/trips\/([^/]+)$/);
    if (dayMatch) {
      // TripDayPage owns its own full-viewport layout (SplitMapShell) with a
      // floating header - it deliberately doesn't get the standard AppNav,
      // to keep the map as the dominant element there.
      content = (
        <main id="main" tabIndex={-1}>
          <TripDayPage key={dayMatch[1]} id={dayMatch[1]} navigate={navigate} me={me} />
        </main>
      );
    } else {
      let page;
      if (path === "/import") page = <ImportPage navigate={navigate} />;
      else if (path === "/new") page = <NewTripPage navigate={navigate} />;
      else if (path === "/admin") page = me.role === "admin" ? <AdminPage /> : <TripListPage navigate={navigate} />;
      else page = <TripListPage navigate={navigate} />;

      content = (
        <>
          <a className="skip-link" href="#main">본문으로 건너뛰기</a>
          <AppNav me={me} navigate={navigate} currentPath={path} />
          <main id="main" tabIndex={-1}>{page}</main>
        </>
      );
    }
  }

  return (
    <>
      {content}
      <Toaster />
    </>
  );
}
