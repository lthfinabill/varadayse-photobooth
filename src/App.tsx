import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { AuthProvider } from './contexts/AuthContext';
import { BoothProvider } from './contexts/BoothContext';
import { useSiteMetadata } from './hooks/useSiteMetadata';
import { ProtectedAdminRoute } from './components/common/ProtectedAdminRoute';
import { HomePage } from './pages/HomePage';

const BehindUsPage = lazy(() => import('./pages/BehindUsPage').then((m) => ({ default: m.BehindUsPage })));
const ChoosePhotoCountPage = lazy(() => import('./pages/ChoosePhotoCountPage').then((m) => ({ default: m.ChoosePhotoCountPage })));
const CapturePage = lazy(() => import('./pages/CapturePage').then((m) => ({ default: m.CapturePage })));
const ReviewPage = lazy(() => import('./pages/ReviewPage').then((m) => ({ default: m.ReviewPage })));
const EditorPage = lazy(() => import('./pages/EditorPage').then((m) => ({ default: m.EditorPage })));
const FinalResultPage = lazy(() => import('./pages/FinalResultPage').then((m) => ({ default: m.FinalResultPage })));
const SharedGalleryPage = lazy(() => import('./pages/SharedGalleryPage').then((m) => ({ default: m.SharedGalleryPage })));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));

const SiteMetadata: React.FC = () => {
  useSiteMetadata();
  return null;
};

const AppContent: React.FC = () => {
  return (
    <BrowserRouter>
      <SiteMetadata />
      <Suspense fallback={<div className="min-h-app" />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/choose" element={<ChoosePhotoCountPage />} />
        <Route path="/behind-us" element={<BehindUsPage />} />
        <Route path="/capture" element={<CapturePage />} />
        <Route path="/review" element={<ReviewPage />} />
        <Route path="/editor" element={<EditorPage />} />
        <Route path="/result/:sessionId" element={<FinalResultPage />} />
        <Route path="/gallery/:token" element={<SharedGalleryPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route
          path="/admin"
          element={
            <ProtectedAdminRoute>
              <AdminDashboardPage />
            </ProtectedAdminRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BoothProvider>
        <AppContent />
        <Analytics />
        <SpeedInsights />
      </BoothProvider>
    </AuthProvider>
  );
};

export default App;
