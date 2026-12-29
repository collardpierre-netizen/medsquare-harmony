import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import Index from "./pages/Index";
import Centre from "./pages/Centre";
import Praticiens from "./pages/Praticiens";
import PraticienDetail from "./pages/PraticienDetail";
import Espaces from "./pages/Espaces";
import Louer from "./pages/Louer";
import EspaceDetail from "./pages/EspaceDetail";
import Activites from "./pages/Activites";
import ActiviteDetail from "./pages/ActiviteDetail";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import DashboardRouter from "./pages/dashboard/DashboardRouter";
import Profile from "./pages/dashboard/Profile";
import Bookings from "./pages/dashboard/Bookings";
import Activities from "./pages/dashboard/Activities";
import Documents from "./pages/dashboard/Documents";

import AdminPractitioners from "./pages/dashboard/AdminPractitioners";
import AdminRooms from "./pages/dashboard/AdminRooms";
import AdminBookings from "./pages/dashboard/AdminBookings";
import AdminPrivatizations from "./pages/dashboard/AdminPrivatizations";
import MyRegistrations from "./pages/dashboard/MyRegistrations";
import AdminAnalytics from "./pages/dashboard/AdminAnalytics";
import AdminProfitability from "./pages/dashboard/AdminProfitability";
import AdminSiteSettings from "./pages/dashboard/AdminSiteSettings";
import DailyExport from "./pages/dashboard/DailyExport";
import PractitionerGuide from "./pages/dashboard/PractitionerGuide";
import LegalDocuments from "./pages/dashboard/LegalDocuments";
import AdminLegalDocuments from "./pages/dashboard/AdminLegalDocuments";
import AdminNotifications from "./pages/dashboard/AdminNotifications";
import AdminPractitionerNotice from "./pages/dashboard/AdminPractitionerNotice";
import AdminRegistrations from "./pages/dashboard/AdminRegistrations";
import AdminContracts from "./pages/dashboard/AdminContracts";
import AdminBillingPlan from "./pages/dashboard/AdminBillingPlan";
import AdminDuplicateNotifications from "./pages/dashboard/AdminDuplicateNotifications";
import AdminActivityPrices from "./pages/dashboard/AdminActivityPrices";
import NotFound from "./pages/NotFound";
import Reviews from "./pages/dashboard/Reviews";
import QnA from "./pages/dashboard/QnA";
import Rates from "./pages/dashboard/Rates";
import GuestRegistration from "./pages/GuestRegistration";
import Widget from "./pages/Widget";
import BetaHome from "./pages/beta/BetaHome";
import BetaOrientation from "./pages/beta/BetaOrientation";
import BetaLouer from "./pages/beta/BetaLouer";
import BetaEspace from "./pages/beta/BetaEspace";
import AdminOverview from "./pages/dashboard/AdminOverview";
import Leads from "./pages/dashboard/Leads";
import BookingGrid from "./pages/dashboard/BookingGrid";
import { MentionsLegales, Confidentialite, Cookies } from "./pages/Legal";
import CookieBanner from "./components/legal/CookieBanner";
import BetaActivites from "./pages/beta/BetaActivites";
import BetaActiviteDetail from "./pages/beta/BetaActiviteDetail";
import BetaPraticiens from "./pages/beta/BetaPraticiens";
import BetaCentre from "./pages/beta/BetaCentre";
import BetaContact from "./pages/beta/BetaContact";
import ScrollToTop from "./components/ScrollToTop";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <ScrollToTop />
          <Routes>
            {/* Public pages */}
            <Route path="/" element={<Index />} />
            <Route path="/centre" element={<Centre />} />
            <Route path="/praticiens" element={<Praticiens />} />
            <Route path="/praticiens/:id" element={<PraticienDetail />} />
            <Route path="/espaces" element={<Espaces />} />
            <Route path="/louer" element={<Louer />} />
            <Route path="/espaces/:id" element={<EspaceDetail />} />
            <Route path="/activites" element={<Activites />} />
            <Route path="/activites/:id" element={<ActiviteDetail />} />
            <Route path="/mon-inscription" element={<GuestRegistration />} />
            <Route path="/widget/:id" element={<Widget />} />
            {/* Version bêta de la refonte, en test avant bascule */}
            <Route path="/beta" element={<BetaHome />} />
            <Route path="/beta/orientation" element={<BetaOrientation />} />
            <Route path="/beta/louer" element={<BetaLouer />} />
            <Route path="/beta/activites" element={<BetaActivites />} />
            <Route path="/beta/praticiens" element={<BetaPraticiens />} />
            <Route path="/beta/centre" element={<BetaCentre />} />
            <Route path="/beta/contact" element={<BetaContact />} />
            <Route path="/beta/praticiens/:id" element={<PraticienDetail beta />} />
            <Route path="/beta/activites/:id" element={<BetaActiviteDetail />} />
            <Route path="/beta/espaces/:id" element={<BetaEspace />} />
            <Route path="/beta/salle" element={<BetaEspace eventMode />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/login" element={<Login />} />
            <Route path="/beta/login" element={<Login />} />
            <Route path="/mentions-legales" element={<MentionsLegales />} />
            <Route path="/confidentialite" element={<Confidentialite />} />
            <Route path="/cookies" element={<Cookies />} />
            <Route path="/beta/dashboard/*" element={<Navigate to="/dashboard" replace />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Protected dashboard - routes to patient or practitioner based on role */}
            <Route path="/dashboard" element={<ProtectedRoute><DashboardRouter /></ProtectedRoute>} />
            <Route path="/dashboard/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/dashboard/registrations" element={<ProtectedRoute><MyRegistrations /></ProtectedRoute>} />

            {/* Protected practitioner-only pages */}
            <Route path="/dashboard/bookings" element={<ProtectedRoute allowedRoles={["practitioner"]}><Bookings /></ProtectedRoute>} />
            <Route path="/dashboard/activities" element={<ProtectedRoute allowedRoles={["practitioner"]}><Activities /></ProtectedRoute>} />
            <Route path="/dashboard/rooms" element={<Navigate to="/dashboard/bookings" replace />} />
            <Route path="/dashboard/documents" element={<ProtectedRoute allowedRoles={["practitioner"]}><Documents /></ProtectedRoute>} />
            <Route path="/dashboard/export" element={<ProtectedRoute allowedRoles={["practitioner"]}><DailyExport /></ProtectedRoute>} />
            <Route path="/dashboard/guide" element={<ProtectedRoute allowedRoles={["practitioner"]}><PractitionerGuide /></ProtectedRoute>} />
            <Route path="/dashboard/legal-documents" element={<ProtectedRoute allowedRoles={["practitioner"]}><LegalDocuments /></ProtectedRoute>} />
            <Route path="/dashboard/reviews" element={<ProtectedRoute allowedRoles={["practitioner"]}><Reviews /></ProtectedRoute>} />
            <Route path="/dashboard/qna" element={<ProtectedRoute allowedRoles={["practitioner"]}><QnA /></ProtectedRoute>} />
            <Route path="/dashboard/rates" element={<ProtectedRoute allowedRoles={["practitioner"]}><Rates /></ProtectedRoute>} />
            <Route path="/dashboard/activity-prices" element={<ProtectedRoute allowedRoles={["practitioner", "admin"]}><AdminActivityPrices /></ProtectedRoute>} />

            {/* Protected admin pages */}
            <Route path="/dashboard/admin/overview" element={<ProtectedRoute requireAdmin><AdminOverview /></ProtectedRoute>} />
            <Route path="/dashboard/reserver" element={<ProtectedRoute allowedRoles={["practitioner"]}><BookingGrid /></ProtectedRoute>} />
            <Route path="/dashboard/demandes" element={<ProtectedRoute allowedRoles={["practitioner"]}><Leads /></ProtectedRoute>} />
            <Route path="/dashboard/admin/practitioners" element={<ProtectedRoute requireAdmin><AdminPractitioners /></ProtectedRoute>} />
            <Route path="/dashboard/admin/rooms" element={<ProtectedRoute requireAdmin><AdminRooms /></ProtectedRoute>} />
            <Route path="/dashboard/admin/bookings" element={<ProtectedRoute requireAdmin><AdminBookings /></ProtectedRoute>} />
            <Route path="/dashboard/admin/privatizations" element={<ProtectedRoute requireAdmin><AdminPrivatizations /></ProtectedRoute>} />
            <Route path="/dashboard/admin/analytics" element={<ProtectedRoute requireAdmin><AdminAnalytics /></ProtectedRoute>} />
            <Route path="/dashboard/admin/profitability" element={<ProtectedRoute requireAdmin><AdminProfitability /></ProtectedRoute>} />
            <Route path="/dashboard/admin/site-settings" element={<ProtectedRoute requireAdmin><AdminSiteSettings /></ProtectedRoute>} />
            <Route path="/dashboard/admin/legal-documents" element={<ProtectedRoute requireAdmin><AdminLegalDocuments /></ProtectedRoute>} />
            <Route path="/dashboard/admin/notifications" element={<ProtectedRoute requireAdmin><AdminNotifications /></ProtectedRoute>} />
            <Route path="/dashboard/admin/practitioner-notice" element={<ProtectedRoute requireAdmin><AdminPractitionerNotice /></ProtectedRoute>} />
            <Route path="/dashboard/admin/registrations" element={<ProtectedRoute requireAdmin><AdminRegistrations /></ProtectedRoute>} />
            <Route path="/dashboard/admin/contracts" element={<ProtectedRoute requireAdmin><AdminContracts /></ProtectedRoute>} />
            <Route path="/dashboard/admin/duplicate-notifications" element={<ProtectedRoute requireAdmin><AdminDuplicateNotifications /></ProtectedRoute>} />
            <Route path="/dashboard/admin/billing-plan" element={<ProtectedRoute requireAdmin><AdminBillingPlan /></ProtectedRoute>} />


            {/* Catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          <CookieBanner />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
