/**
 * API Configuration
 * Uses environment variable VITE_API_URL with fallback to localhost
 */

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

/**
 * Helper function to build API endpoint URLs
 * @param path - Relative path from API base (e.g., 'jugadores', 'auth/login')
 * @returns Full API endpoint URL
 */
export const getApiUrl = (path: string): string => {
  // Remove leading slash if present
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${API_BASE_URL}/${cleanPath}`;
};
