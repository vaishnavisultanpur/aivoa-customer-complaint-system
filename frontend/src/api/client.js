import axios from "axios";

const api = axios.create({
  baseURL: "", // Vite dev proxy forwards /api -> http://localhost:8000
  timeout: 30000,
});

export default api;
