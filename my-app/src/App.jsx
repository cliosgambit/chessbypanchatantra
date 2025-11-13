import React, { useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import Login from "./pages/Login";
import RegisterStep1 from "./pages/RegisterStep1";
import RegisterStep2 from "./pages/RegisterStep2";
import RegisterStep3 from "./pages/RegisterStep3";
import Dashboard from "./pages/Dashboard";
import ForgotPassword from "./pages/ForgotPassword";
import { useAuth } from "./context/AuthContext";
import { Box } from "@chakra-ui/react";
import { setApiBaseUrl } from "./config/apiConfig";

// ============================================
// CONFIGURE YOUR BACKEND URL HERE
// ============================================
// Set the backend API URL that your app should communicate with
// Examples:
//   - Local development: 'http://localhost:4000/api'
//   - Production: 'https://api.yourdomain.com/api'
//   - Custom server: 'https://your-backend-server.com/api'
const BACKEND_URL = 'http://localhost:4000/api';
// ============================================

function PrivateRoute({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

function AppContent() {
  const location = useLocation();
  const isAuthPage = ['/login', '/register', '/register/step1', '/register/step2', '/register/step3', '/forgot-password'].includes(location.pathname) || location.pathname.startsWith('/register/');
  
  return (
    <Box
      minH={isAuthPage ? "100vh" : "100vh"}
      bgGradient={isAuthPage ? "none" : "linear(to-br, gray.900, gray.800)"}
      _dark={{ bgGradient: isAuthPage ? "none" : "linear(to-br, gray.900, black)" }}
      bg={isAuthPage ? "transparent" : undefined}
      py={isAuthPage ? 0 : { base: 12, md: 20 }}
      px={isAuthPage ? 0 : { base: 4, md: 0 }}
      position={isAuthPage ? "relative" : "relative"}
      zIndex={isAuthPage ? 0 : 1}
    >
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Navigate to="/register/step1" replace />} />
        <Route path="/register/step1" element={<RegisterStep1 />} />
        <Route path="/register/step2" element={<RegisterStep2 />} />
        <Route path="/register/step3" element={<RegisterStep3 />} />
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <Dashboard />
            </PrivateRoute>
          }
        />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Routes>
    </Box>
  );
}

export default function App() {
  // Initialize the backend URL when the app starts
  useEffect(() => {
    setApiBaseUrl(BACKEND_URL);
  }, []);

  return <AppContent />;
}
