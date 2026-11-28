import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth
export const login = (credentials) => api.post('/auth/login', credentials);
export const register = (data) => api.post('/auth/register', data);
export const getProfile = () => api.get('/auth/profile');

// Events
export const getEvents = (searchOrParams) => {
  const params =
    typeof searchOrParams === 'string'
      ? searchOrParams.trim()
        ? { search: searchOrParams.trim() }
        : {}
      : searchOrParams || {};
  return api.get('/events', { params });
};
export const getEvent = (id) => api.get(`/events/${id}`);
export const createEvent = (data) => api.post('/events', data);
export const updateEvent = (id, data) => api.put(`/events/${id}`, data);
export const deleteEvent = (id) => api.delete(`/events/${id}`);
export const publishEvent = (id) => api.put(`/events/${id}/publish`);
export const cancelEvent = (id) => api.put(`/events/${id}/cancel`);

// Bookings
export const createBooking = (data) =>
  api.post('/bookings', typeof data === 'object' ? data : { eventId: data });
export const cancelBooking = (id) => api.delete(`/bookings/${id}`);
export const getMyBookings = () => api.get('/bookings/my');
export const getEventBookings = (eventId) => api.get(`/bookings/event/${eventId}`);

// Reports
export const getDashboard = () => api.get('/reports/dashboard');
export const getEventReport = (id) => api.get(`/reports/event/${id}`);
export const getPopularEvents = () => api.get('/reports/popular-events');

// Users
export const getUsers = () => api.get('/users');
export const changeUserRole = (data) => api.put('/users/change-role', data);
export const deleteUser = (id) => api.delete(`/users/${id}`);

export default api;
