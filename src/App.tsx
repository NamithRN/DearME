import { Suspense, lazy } from "react";
import { AppProvider } from "@/context/AppContext";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { DataProvider, useData } from "@/context/DataContext";
import { AuthScreen } from "@/components/AuthScreen";
import { Shell } from "@/components/Shell";
import { Logo } from "@/components/Logo";
import { Spinner } from "@/components/ui";
import { useRoute } from "@/lib/router";
import { TriangleAlert } from "lucide-react";

import Dashboard from "@/pages/Dashboard";
import Identity from "@/pages/Identity";
import Vault from "@/pages/Vault";
import Projects from "@/pages/Projects";
import GitHub from "@/pages/GitHub";
import Notes from "@/pages/Notes";
import Productivity from "@/pages/Productivity";
import About from "@/pages/About";
const Settings = lazy(() => import("@/pages/Settings"));

function Routes() {
  const route = useRoute();
  const { ready, corrupt } = useData();
  if (!ready) return <Spinner label="Decrypting your data" />;
  return (
    <>
      {corrupt > 0 && (
        <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          {corrupt} stored record{corrupt === 1 ? " is" : "s are"} unreadable (corrupted or encrypted with a different key) and was skipped.
        </div>
      )}
      <Suspense fallback={<Spinner />}>
        {route === "dashboard" && <Dashboard />}
        {route === "identity" && <Identity />}
        {route === "vault" && <Vault />}
        {route === "projects" && <Projects />}
        {route === "github" && <GitHub />}
        {route === "notes" && <Notes />}
        {route === "productivity" && <Productivity />}
        {route === "settings" && <Settings />}
        {route === "about" && <About />}
      </Suspense>
    </>
  );
}

function Gate() {
  const { status } = useAuth();
  if (status === "loading")
    return (
      <div className="flex min-h-dvh items-center justify-center"><Logo size={64} className="animate-pulse" /></div>
    );
  if (status !== "unlocked") return <AuthScreen />;
  return (
    <Shell>
      <Routes />
    </Shell>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AuthProvider>
        <DataProvider>
          <Gate />
        </DataProvider>
      </AuthProvider>
    </AppProvider>
  );
}
