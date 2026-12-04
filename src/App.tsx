import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { BackButton } from './components/BackButton';
import { Footer } from './components/Footer';
import { SetupBannerModal } from './components/SetupBannerModal';
import { smoothScrollToTop } from './lib/scroll';
import { HomePage } from './pages/HomePage';
import { ServicesPage } from './pages/ServicesPage';
import { TalentsPage } from './pages/TalentsPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { JoinPage } from './pages/JoinPage';
import { WorkDetailPage } from './pages/WorkDetailPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AddWorkPage } from './pages/AddWorkPage';
import { MyAccountPage } from './pages/MyAccountPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { TermsPage } from './pages/TermsPage';
import { PrivacyGirlsPage } from './pages/PrivacyGirlsPage';

function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    if (typeof window !== 'undefined' && window.scrollY > 0) {
      smoothScrollToTop();
    }
  }, [pathname, search]);

  return null;
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      >
        <Routes location={location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/talents" element={<TalentsPage />} />
          <Route path="/companies" element={<CompaniesPage />} />
          <Route path="/join" element={<JoinPage />} />
          <Route path="/work/:id" element={<WorkDetailPage />} />
          <Route path="/login-owner" element={<LoginPage role="owner" />} />
          <Route path="/login-admin" element={<LoginPage role="owner" />} />
          <Route path="/login-teacher" element={<LoginPage role="teacher" />} />
          <Route path="/login-student" element={<LoginPage role="student" />} />
          <Route path="/login" element={<Navigate to="/login-student" replace />} />
          <Route path="/register-student" element={<RegisterPage role="student" />} />
          <Route path="/register-teacher" element={<RegisterPage role="teacher" />} />
          <Route path="/register-owner" element={<RegisterPage role="owner" />} />
          <Route path="/add-work" element={<AddWorkPage />} />
          <Route path="/my-account" element={<MyAccountPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/student/:id" element={<StudentProfilePage />} />
          <Route path="/order/:id" element={<OrderDetailPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy-girls" element={<PrivacyGirlsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

const PUBLIC_FOOTER_ROUTES = new Set(['/', '/services', '/talents', '/companies', '/join', '/terms', '/privacy-girls']);

function ConditionalFooter() {
  const location = useLocation();
  if (!PUBLIC_FOOTER_ROUTES.has(location.pathname)) {
    return null;
  }
  return <Footer />;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
          <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200 p-6 text-center space-y-4 shadow-sm">
            <h1 className="text-xl font-extrabold text-[#0F172A]">GTI-Market</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              حدث خطأ غير متوقع أثناء تحميل الواجهة. يرجى تحديث الصفحة للمتابعة.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#7C3AED] text-white text-sm font-bold hover:bg-[#6D28D9] transition-colors cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <ScrollToTop />
        <AuthProvider>
          <div className="min-h-screen flex flex-col bg-white text-[#0F172A]">
            <div className="sticky top-0 z-50 w-full">
              <Navbar />
            </div>
            <SetupBannerModal />
            <BackButton />
            <main className="flex-1">
              <AnimatedRoutes />
            </main>
            <ConditionalFooter />
          </div>
        </AuthProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
