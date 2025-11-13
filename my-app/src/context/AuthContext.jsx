import React, { createContext, useContext, useEffect, useState } from 'react';
import * as authService from '../services/authApi';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;

    async function bootstrap() {
      const session = authService.getSession();

      if (!session) {
        if (!ignore) setLoading(false);
        return;
      }

      const result = await authService.fetchCurrentUser();

      if (ignore) return;

      if (result.user) {
        setUser(result.user);
      } else {
        authService.clearSession();
      }

      setLoading(false);
    }

    bootstrap();

    return () => {
      ignore = true;
    };
  }, []);

  const requestRegisterOtp = async (payload) => {
    const res = await authService.requestRegisterOtp(payload);
    if (res.error) return { error: res.error };
    return res;
  };

  const confirmRegisterEmail = async (requestId, otp) => {
    const res = await authService.confirmRegisterEmail(requestId, otp);
    if (res.error) return { error: res.error };
    return res;
  };

  const verifyRegisterOtp = async (payload) => {
    const res = await authService.verifyRegisterOtp(payload);
    if (res.error) return { error: res.error };
    setUser(res.user);
    return { user: res.user };
  };

  const checkUsernameAvailability = async (username, email) => {
    const res = await authService.checkUsernameAvailability(username, email);
    if (res.error) return { error: res.error };
    return res;
  };

  const login = async (identifier, password) => {
    const res = await authService.login(identifier, password);
    if (res.error) return { error: res.error };
    setUser(res.user);
    return { user: res.user };
  };

  const requestPasswordResetOtp = async (email) => {
    const res = await authService.requestPasswordResetOtp(email);
    if (res.error) return { error: res.error };
    return res;
  };

  const resetPasswordWithOtp = async (requestId, otp, newPassword) => {
    const res = await authService.resetPasswordWithOtp(
      requestId,
      otp,
      newPassword
    );
    if (res.error) return { error: res.error };
    return res;
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        requestRegisterOtp,
        confirmRegisterEmail,
        verifyRegisterOtp,
        checkUsernameAvailability,
        login,
        requestPasswordResetOtp,
        resetPasswordWithOtp,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
