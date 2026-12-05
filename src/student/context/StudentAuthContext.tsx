import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getCurrentStudentSession,
  loginStudentApi,
  registerStudentApi,
} from '../services/studentApi';
import { StudentUser } from '../types/student';

const TOKEN_STORAGE_KEY = 'smartlib_student_token';
const USER_STORAGE_KEY = 'smartlib_student_user';

interface StudentAuthContextValue {
  user: StudentUser | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  register: (payload: {
    name: string;
    student_id: string;
    email: string;
    password: string;
  }) => Promise<void>;
  logout: () => void;
}

const StudentAuthContext = createContext<StudentAuthContextValue | null>(null);

function readStoredToken(): string | null {
  return (
    window.localStorage.getItem(TOKEN_STORAGE_KEY) ||
    window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
  );
}

function readStoredUser(): StudentUser | null {
  const raw =
    window.localStorage.getItem(USER_STORAGE_KEY) ||
    window.sessionStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StudentUser;
    return parsed?.role === 'student' ? parsed : null;
  } catch {
    return null;
  }
}

function clearStoredSession() {
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(USER_STORAGE_KEY);
  window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  window.sessionStorage.removeItem(USER_STORAGE_KEY);
}

function saveStoredSession(token: string, user: StudentUser, rememberMe: boolean) {
  clearStoredSession();
  const target = rememberMe ? window.localStorage : window.sessionStorage;
  target.setItem(TOKEN_STORAGE_KEY, token);
  target.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export const StudentAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<StudentUser | null>(() => readStoredUser());
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(readStoredToken()));

  const logout = useCallback(() => {
    clearStoredSession();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;
    const validate = async () => {
      if (!token) {
        if (active) setIsLoading(false);
        return;
      }
      try {
        const me = await getCurrentStudentSession(token);
        if (!active) return;
        if (me.role !== 'student') {
          logout();
        } else {
          setUser((prev) => ({
            id: me.sub,
            name: me.name,
            email: me.email,
            role: 'student',
            student_id: prev?.student_id ?? null,
            created_at: prev?.created_at,
          }));
        }
      } catch {
        if (active) logout();
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void validate();
    return () => {
      active = false;
    };
  }, [token, logout]);

  const login = async (email: string, password: string, rememberMe: boolean) => {
    const res = await loginStudentApi({ email, password });
    if (res.user.role !== 'student') {
      throw new Error('This portal is restricted to student accounts.');
    }
    saveStoredSession(res.access_token, res.user, rememberMe);
    setToken(res.access_token);
    setUser(res.user);
  };

  const register = async (payload: {
    name: string;
    student_id: string;
    email: string;
    password: string;
  }) => {
    const res = await registerStudentApi(payload);
    saveStoredSession(res.access_token, res.user, true);
    setToken(res.access_token);
    setUser(res.user);
  };

  return (
    <StudentAuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: Boolean(token && user && user.role === 'student'),
        login,
        register,
        logout,
      }}
    >
      {children}
    </StudentAuthContext.Provider>
  );
};

export function useStudentAuth(): StudentAuthContextValue {
  const ctx = useContext(StudentAuthContext);
  if (!ctx) {
    throw new Error('useStudentAuth must be used inside StudentAuthProvider');
  }
  return ctx;
}
