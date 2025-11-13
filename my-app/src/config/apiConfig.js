// API Configuration
// Set the backend URL here or via setApiBaseUrl()

// In production (when served from backend), use relative URLs
// In development, use the full URL
const isProduction = import.meta.env?.PROD || window.location.origin !== 'http://localhost:5173';
const defaultApiUrl = isProduction 
  ? '/api'  // Relative URL when served from backend
  : 'http://localhost:4000/api';  // Full URL in development

let API_BASE_URL = import.meta.env?.VITE_API_URL || defaultApiUrl;

/**
 * Set the base URL for API requests
 * @param {string} url - The base URL (e.g., 'http://localhost:4000/api' or 'https://api.example.com/api')
 */
export function setApiBaseUrl(url) {
  if (!url) {
    console.warn('setApiBaseUrl: URL is empty, using default');
    return;
  }
  
  // Remove trailing slash if present
  API_BASE_URL = url.replace(/\/$/, '');
  
  // Ensure it doesn't end with /api/api
  if (API_BASE_URL.endsWith('/api/api')) {
    API_BASE_URL = API_BASE_URL.replace(/\/api\/api$/, '/api');
  }
  
  console.log('API Base URL set to:', API_BASE_URL);
}

/**
 * Get the current API base URL
 * @returns {string} The base URL
 */
export function getApiBaseUrl() {
  return API_BASE_URL;
}

/**
 * Get the full API URL for a given path
 * @param {string} path - The API path (e.g., 'auth/login' or '/auth/login')
 * @returns {string} The full URL
 */
export function getApiUrl(path = '') {
  const sanitized = path.startsWith('/') ? path.slice(1) : path;
  return `${API_BASE_URL}/${sanitized}`;
}

