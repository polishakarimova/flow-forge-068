import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { ThemeToggle } from "@/components/ThemeToggle";
import { BrowserRouter, Route, Routes, Navigate, Outlet, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DataStoreProvider, useDataStore } from "@/lib/dataStore";
import { ContextProvider, useContextStore } from "@/lib/contextStore";
import { AuthProvider, useAuth } from "@/lib/authContext";
import { BackNavigationProvider } from '@/lib/backNavigation';
import { OnboardingTour } from "@/components/OnboardingTour";
import { createContext, useContext, useState, useEffect } from "react";
import Index from "./pages/Index.tsx";
import Content from "./pages/Content.tsx";
import ContextPage from "./pages/ContextPage.tsx";
import Products from "./pages/Products.tsx";
import FunnelMapPage from "./pages/FunnelMapPage.tsx";
import Publications from "./pages/Publications.tsx";
import SocialInsights from "./pages/SocialInsights.tsx";
import Welcome from "./pages/Welcome.tsx";
import Home from "./pages/Home.tsx";
import { EditorialProvider } from "./lib/editorialContext";
import { EditorialCards } from "./components/content/EditorialCards";
import Profile from "./pages/Profile.tsx";
import Agents from "./pages/Agents.tsx";
import Register from "./pages/Register.tsx";
import Login from "./pages/Login.tsx";
import Admin from "./pages/Admin.tsx";
import UserDashboard from './pages/UserDashboard';
import NotFound from "./pages/NotFound.tsx";
import {LegalProvider,useLegal} from './lib/legalContext';
import {LegalEntry,LegalCentre} from './components/legal/LegalDocuments';

const queryClient = new QueryClient();

function RequireAuth() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const main = useDataStore();
  const context = useContextStore();
  if (isLoading) return <div role="status" className="p-5 text-sm text-muted-foreground">Проверяем вход…</div>;
  if (!isAuthenticated) return <Navigate replace to={`/?returnTo=${encodeURIComponent(location.pathname + location.search)}`} />;
  if (location.pathname === '/profile' || location.pathname.startsWith('/profile/') || location.pathname === '/agents') return <Outlet />;
  const store = location.pathname === '/context' ? context : main;
  const usesPublicationsStore = location.pathname === '/calendar' && new URLSearchParams(location.search).get('view') !== 'legacy';
  if (!usesPublicationsStore) {
    if (store.stateError) return <div role="alert" className="max-w-sm mx-auto p-5 text-sm space-y-3"><p>{store.stateError}</p><button className="text-primary underline" onClick={() => window.location.reload()}>Повторить загрузку</button></div>;
    if (!store.stateReady) return <div role="status" className="p-5 text-sm text-muted-foreground">Загружаем материалы…</div>;
  }
  return <Outlet />;
}

// Tour context so sidebar can trigger it
export const TourContext = createContext<{ startTour: () => void }>({ startTour: () => {} });
export const useTour = () => useContext(TourContext);

function AppRoutes() {
  const { isAuthenticated } = useAuth();
  const [showTour, setShowTour] = useState(false);

  // Training is available on demand and never interrupts a successful sign-in.
  useEffect(() => {
    if (!isAuthenticated) setShowTour(false);
  }, [isAuthenticated]);

  return (
    <TourContext.Provider value={{ startTour: () => setShowTour(true) }}>
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route element={<RequireAuth />}>
        <Route path="/home" element={<Home />} />
        <Route path="/context" element={<ContextPage />} />
        <Route path="/dashboard" element={<Index />} />
        <Route path="/content" element={<Content />} />
        <Route path="/products" element={<Products />} />
        <Route path="/map" element={<FunnelMapPage />} />
        <Route path="/calendar" element={<Publications />} />
        <Route path="/analytics" element={<SocialInsights />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/dashboard" element={<UserDashboard />} />
        <Route path="/profile/agents" element={<Agents />} />
        <Route path="/agents" element={<Navigate replace to="/profile/agents" />} />
        </Route>
        <Route path="/admin" element={<Admin />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>
      {showTour && <OnboardingTour onClose={() => setShowTour(false)} />}
    </TourContext.Provider>
  );
}

function AppWorkspace(){
  const {isAuthenticated,isLoading,sessionError,restore}=useAuth(),{status,loading,error,refresh}=useLegal(),location=useLocation();
  if(location.pathname==='/legal'||location.pathname==='/legal/')return <LegalCentre />;
  if(isLoading)return <div role="status" className="p-6 text-sm text-muted-foreground">Проверяем вход…</div>;
  if(sessionError)return <div role="alert" className="mx-auto max-w-sm space-y-3 p-6 text-sm"><p>Не удалось проверить вход. Проверьте соединение и попробуйте ещё раз.</p><button className="min-h-11 text-primary underline" onClick={()=>void restore()}>Повторить проверку</button></div>;
  if(isAuthenticated){
    if(loading)return <div role="status" className="p-6 text-sm text-muted-foreground">Загружаем документы…</div>;
    if(!status||(error&&!status.accepted))return <div role="alert" className="max-w-sm mx-auto p-6 space-y-4 text-sm"><p>{error||'Документы не загрузились.'}</p><button className="text-primary underline min-h-11" onClick={()=>void refresh()}>Повторить загрузку</button></div>;
    if(!status.accepted)return <LegalEntry />;
  }
  return <>
    {isAuthenticated&&error&&<div role="status" className="px-4 py-2 text-sm bg-muted">Не удалось обновить статус документов. <button className="text-primary underline" onClick={()=>void refresh()}>Повторить</button></div>}
    <DataStoreProvider><ContextProvider><EditorialProvider><BackNavigationProvider><AppRoutes /><EditorialCards /></BackNavigationProvider></EditorialProvider></ContextProvider></DataStoreProvider>
  </>;
}
function LegalSession(){const {user}=useAuth();return <LegalProvider key={user?.id||'guest'}><AppWorkspace /></LegalProvider>;}
const App = () => (
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter basename="/"><AuthProvider><LegalSession /></AuthProvider></BrowserRouter>
        <ThemeToggle />
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
