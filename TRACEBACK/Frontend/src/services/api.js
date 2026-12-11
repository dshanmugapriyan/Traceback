import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 35000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('traceback_token');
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
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/register' && currentPath !== '/') {
        localStorage.removeItem('traceback_token');
        localStorage.removeItem('traceback_user');
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  listUsers: () => api.get('/auth/users'),
  updateUserRole: (id, data) => api.put(`/auth/users/${id}/role`, data),
};

export const investigationAPI = {
  list: (params) => api.get('/investigations', { params }),
  create: (data) => api.post('/investigations', data),
  getById: (id) => api.get(`/investigations/${id}`),
  update: (id, data) => api.put(`/investigations/${id}`, data),
  remove: (id) => api.delete(`/investigations/${id}`),
  addNote: (id, data) => api.post(`/investigations/${id}/notes`, data),
  getTimeline: (id) => api.get(`/investigations/${id}/timeline`),
};

export const evidenceAPI = {
  upload: (formData) =>
    api.post('/evidence/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  listByInvestigation: (investigationId) => api.get(`/evidence/investigation/${investigationId}`),
  getById: (id) => api.get(`/evidence/${id}`),
  verify: (id) => api.post(`/evidence/${id}/verify`),
  download: (id) => api.get(`/evidence/${id}/download`, { responseType: 'blob' }),
};

export const logAPI = {
  upload: (formData) =>
    api.post('/logs/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  listByInvestigation: (investigationId) => api.get(`/logs/${investigationId}`),
  getDetail: (id, params) => api.get(`/logs/detail/${id}`, { params }),
  analyze: (id) => api.post(`/logs/${id}/analyze`),
};

export const aiAPI = {
  listByInvestigation: (investigationId) => api.get(`/ai/${investigationId}`),
  rootCauseAnalysis: (data) => api.post('/ai/root-cause-analysis', data),
  summarize: (data) => api.post('/ai/summarize', data),
  recommendations: (data) => api.post('/ai/recommendations', data),
};

export const reportAPI = {
  generate: (data) => api.post('/reports/generate', data),
  getByInvestigation: (investigationId) => api.get(`/reports/${investigationId}`),
  downloadPdf: (investigationId, comments = '') =>
    api.get(`/reports/${investigationId}`, {
      params: { format: 'pdf', comments },
      responseType: 'blob',
    }),
};

export const analyticsAPI = {
  dashboard: () => api.get('/analytics/dashboard'),
  auditLogs: (params) => api.get('/analytics/audit-logs', { params }),
};

export function extractErrorMessage(error, fallback = 'An unexpected error occurred.') {
  if (error?.response?.data?.errors?.length) {
    return error.response.data.errors.map((e) => `${e.field}: ${e.message}`).join('; ');
  }
  return error?.response?.data?.message || error?.message || fallback;
}

export default api;
