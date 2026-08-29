import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5001',
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && window.location.pathname !== '/login') {
      window.location.href = '/login';
    } else if (error.response?.data) {
      alert(`API Error (${error.response.status}): ${JSON.stringify(error.response.data)}`);
    }
    return Promise.reject(error);
  }
);

export default api;
