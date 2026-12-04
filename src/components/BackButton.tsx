import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DASHBOARD_ROUTES = new Set(['/my-account', '/add-work', '/admin']);

export function BackButton() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  if (location.pathname === '/' || (user && DASHBOARD_ROUTES.has(location.pathname))) {
    return null;
  }

  const handleBack = () => {
    const historyIdx = window.history.state?.idx;
    if (typeof historyIdx === 'number' && historyIdx > 0) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <div className="w-full bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2 flex justify-start">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-xs text-xs sm:text-sm font-bold transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4 shrink-0" />
          <span>رجوع</span>
        </button>
      </div>
    </div>
  );
}
