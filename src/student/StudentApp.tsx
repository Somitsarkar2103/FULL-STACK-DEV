import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedStudentRoute } from './components/ProtectedStudentRoute';
import { StudentAuthProvider } from './context/StudentAuthContext';
import { BookDetailsPage } from './pages/BookDetailsPage';
import { ExploreBooksPage } from './pages/ExploreBooksPage';
import { LandingPage } from './pages/LandingPage';
import { MyBooksPage } from './pages/MyBooksPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ReservationsPage } from './pages/ReservationsPage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { StudentLoginPage } from './pages/StudentLoginPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { StudentRegisterPage } from './pages/StudentRegisterPage';

export const StudentApp: React.FC = () => {
  return (
    <StudentAuthProvider>
      <Routes>
        {/* Public Pages */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/explore" element={<ExploreBooksPage />} />
        <Route path="/books/:bookId" element={<BookDetailsPage />} />
        <Route path="/login" element={<StudentLoginPage />} />
        <Route path="/register" element={<StudentRegisterPage />} />

        {/* Protected Student Portal Pages */}
        <Route path="/student" element={<Navigate to="/student/dashboard" replace />} />
        <Route
          path="/student/dashboard"
          element={
            <ProtectedStudentRoute>
              <StudentDashboardPage />
            </ProtectedStudentRoute>
          }
        />
        <Route
          path="/student/explore"
          element={
            <ProtectedStudentRoute>
              <ExploreBooksPage insideStudentPortal />
            </ProtectedStudentRoute>
          }
        />
        <Route
          path="/student/books/:bookId"
          element={
            <ProtectedStudentRoute>
              <BookDetailsPage insideStudentPortal />
            </ProtectedStudentRoute>
          }
        />
        <Route
          path="/student/my-books"
          element={
            <ProtectedStudentRoute>
              <MyBooksPage />
            </ProtectedStudentRoute>
          }
        />
        <Route
          path="/student/reservations"
          element={
            <ProtectedStudentRoute>
              <ReservationsPage />
            </ProtectedStudentRoute>
          }
        />
        <Route
          path="/student/notifications"
          element={
            <ProtectedStudentRoute>
              <NotificationsPage />
            </ProtectedStudentRoute>
          }
        />
        <Route
          path="/student/profile"
          element={
            <ProtectedStudentRoute>
              <StudentProfilePage />
            </ProtectedStudentRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </StudentAuthProvider>
  );
};
