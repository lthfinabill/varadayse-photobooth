import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { AuthProvider } from './contexts/AuthContext';
import { BoothProvider } from './contexts/BoothContext';
import { useSiteMetadata } from './hooks/useSiteMetadata';
import { ProtectedAdminRoute } from './components/common/ProtectedAdminRoute';
import { HomePage } from './pages/HomePage';
import { BehindUsPage } from './pages/BehindUsPage';
import { ChoosePhotoCountPage } from './pages/ChoosePhotoCountPage';
import { CapturePage } from './pages/CapturePage';
import { ReviewPage } from './pages/ReviewPage';
import { EditorPage } from './pages/EditorPage';
import { FinalResultPage } from './pages/FinalResultPage';
import { SharedGalleryPage } from './pages/SharedGalleryPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

const AppContent: React.FC = () => {
  useSiteMetadata();

  return (
    <BrowserRouter>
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
