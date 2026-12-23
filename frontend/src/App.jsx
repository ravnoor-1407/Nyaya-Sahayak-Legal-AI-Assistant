import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import InstallPwaBanner from "./components/InstallPwaBanner";
import Home from "./pages/Home";

// Route-level code splitting for faster mobile loads on slow connections
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Assistant = lazy(() => import("./pages/Assistant"));
const CitizenHub = lazy(() => import("./pages/CitizenHub"));
const Acts = lazy(() => import("./pages/Acts"));
const LawSearch = lazy(() => import("./pages/LawSearch"));
const OfficialActs = lazy(() => import("./pages/OfficialActs"));
const SafetyCharter = lazy(() => import("./pages/SafetyCharter"));
const Helplines = lazy(() => import("./pages/Helplines"));
const LegalAid = lazy(() => import("./pages/LegalAid"));
const Contact = lazy(() => import("./pages/Contact"));
const Auth = lazy(() => import("./pages/Auth"));

function PageFallback() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 py-8" role="status" aria-label="Loading page">
      <div className="skeleton h-28 w-full rounded-3xl" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="skeleton h-32 rounded-2xl" />
        <div className="skeleton h-32 rounded-2xl" />
      </div>
    </div>
  );
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen flex-col">
      <div className="orbs" aria-hidden="true">
        <span className="orb orb-1" />
        <span className="orb orb-2" />
        <span className="orb orb-3" />
      </div>
      <a href="#main" className="skip-link">Skip to content</a>
      <Navbar />
      <ScrollTop />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6">
        <div key={pathname} className="page-in">
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/assistant" element={<Assistant />} />
              <Route path="/hub" element={<CitizenHub />} />
              <Route path="/drafting" element={<CitizenHub defaultTab="drafting" />} />
              <Route path="/bail-calculator" element={<CitizenHub defaultTab="bail" />} />
              <Route path="/scanner" element={<CitizenHub defaultTab="scanner" />} />
              <Route path="/flowcharts" element={<CitizenHub defaultTab="flowcharts" />} />
              <Route path="/converter" element={<CitizenHub defaultTab="converter" />} />
              <Route path="/deadlines" element={<CitizenHub defaultTab="limitation" />} />
              <Route path="/cases" element={<CitizenHub defaultTab="cases" />} />
              <Route path="/rights-card" element={<CitizenHub defaultTab="card" />} />
              <Route path="/acts" element={<Acts />} />
              <Route path="/search" element={<LawSearch />} />
              <Route path="/official" element={<OfficialActs />} />
              <Route path="/charter" element={<SafetyCharter />} />
              <Route path="/helplines" element={<Helplines />} />
              <Route path="/legal-aid" element={<LegalAid />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/auth" element={<Auth />} />
            </Routes>
          </Suspense>
        </div>
      </main>
      <Footer />
      <InstallPwaBanner />
    </div>
  );
}
