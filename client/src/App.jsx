import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { ToastProvider } from './components/Toast'
import ErrorBoundary from './components/ErrorBoundary'
import { AuthProvider } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import MainLayout from './layouts/MainLayout'
import Dashboard from './pages/Dashboard'
import ExamPlanner from './pages/ExamPlanner'
import Login from './pages/Login'
import Register from './pages/Register'
import StudentUpload from './pages/StudentUpload'
import SeatingLookup from './pages/SeatingLookup'
import QRCodePage from './pages/QRCodePage'
import './App.css'
import './App-planner.css'

const routerFutureConfig = {
  v7_relativeSplatPath: true,
  v7_startTransition: true
}

function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <ErrorBoundary>
          <Router future={routerFutureConfig}>
            <MainLayout>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/seating-lookup" element={<SeatingLookup />} />
                <Route path="/qr-code" element={
                  <ProtectedRoute>
                    <QRCodePage />
                  </ProtectedRoute>
                } />
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                {/* Step 1: Exam Planner - Upload Excel */}
                <Route path="/exam-planner" element={
                  <ProtectedRoute>
                    <StudentUpload />
                  </ProtectedRoute>
                } />
                {/* Step 2: Students - View by branch */}
                <Route path="/students" element={
                  <ProtectedRoute>
                    <StudentUpload />
                  </ProtectedRoute>
                } />
                {/* Step 3: Subjects */}
                <Route path="/subjects" element={
                  <ProtectedRoute>
                    <ExamPlanner />
                  </ProtectedRoute>
                } />
                <Route path="/dashboard" element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                } />
                <Route path="/students/upload" element={<Navigate to="/exam-planner" replace />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </MainLayout>
          </Router>
        </ErrorBoundary>
      </ToastProvider>
    </AuthProvider>
  )
}

export default App
