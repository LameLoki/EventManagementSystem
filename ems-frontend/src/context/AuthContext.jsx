import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { jwtDecode } from 'jwt-decode';
import { login as apiLogin, register as apiRegister } from '../services/api';

const AuthContext = createContext(null);

const ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
const EMAIL_CLAIM = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress';
const NAME_CLAIM = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name';
const NAME_ID_CLAIM = 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier';

function decodeTokenUser(token) {
  if (!token) return null;
  try {
    const decoded = jwtDecode(token);
    if (decoded.exp && decoded.exp * 1000 < Date.now()) {
      return null;
    }

    const rawRole = decoded.role || decoded[ROLE_CLAIM] || decoded.roles;
    const role = Array.isArray(rawRole) ? rawRole[0] : rawRole || null;

    const email = decoded.email || decoded[EMAIL_CLAIM] || decoded.unique_name || '';
    const fullName =
      decoded.fullName ||
      decoded.name ||
      decoded[NAME_CLAIM] ||
      decoded.given_name ||
      email ||
      'User';
    const userId =
      decoded.userId ||
      decoded.nameid ||
      decoded.sub ||
      decoded[NAME_ID_CLAIM] ||
      null;

    return {
      userId,
      email,
      fullName,
      role,
    };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => {
    const storedToken = localStorage.getItem('token');
    return decodeTokenUser(storedToken);
  });

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    if (!storedToken) {
      setToken(null);
      setUser(null);
      return;
    }

    const decodedUser = decodeTokenUser(storedToken);
    if (!decodedUser) {
      localStorage.removeItem('token');
      setToken(null);
      setUser(null);
    } else {
      setToken(storedToken);
      setUser(decodedUser);
    }
  }, []);

  const login = useCallback(async (credentials) => {
    const response = await apiLogin(credentials);
    const receivedToken =
      response.data?.token || response.data?.accessToken || response.data?.jwt;

    if (!receivedToken) {
      throw new Error('Authentication token was not returned by the server.');
    }

    const decodedUser = decodeTokenUser(receivedToken);
    if (!decodedUser) {
      throw new Error('Received an invalid or expired authentication token.');
    }

    localStorage.setItem('token', receivedToken);
    setToken(receivedToken);
    setUser(decodedUser);
    return response.data;
  }, []);

  const register = useCallback(async (data) => {
    const response = await apiRegister(data);
    return response.data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  }, []);

  const value = {
    user,
    token,
    isAuthenticated: Boolean(token && user),
    role: user?.role || null,
    login,
    logout,
    register,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
