import axios from 'axios';
import type { ApiError } from '@/types';

// Get the API base URL from environment variables
const getApiBaseUrl = (): string => {
  // Check for VITE_API_URL first, then fall back to VITE_API_BASE_URL
  const apiUrl =
    import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;

  if (apiUrl) {
    // Ensure the URL ends with /api if it doesn't already
    const baseUrl = apiUrl.endsWith('/api') ? apiUrl : `${apiUrl}/api`;

    // Log the configured API URL in development
    if (import.meta.env.DEV) {
      console.log(`🔗 API Base URL: ${baseUrl}`);
    }

    return baseUrl;
  }

  // Fallback to relative path for development proxy
  if (import.meta.env.DEV) {
    console.log('🔗 API Base URL: /api (using Vite proxy)');
  }

  return '/api';
};

// Get the signing secret from environment or prompt user
const getSigningSecret = (): string => {
  // In development, you might want to prompt for this or load from .env.local
  const secret = import.meta.env.VITE_SIGNING_SECRET;
  if (!secret) {
    throw new Error('VITE_SIGNING_SECRET environment variable is required');
  }
  return secret;
};

// Create axios instance with base configuration
export const apiClient = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds
});

// Add auth token to requests
apiClient.interceptors.request.use(
  (config) => {
    try {
      const token = getSigningSecret();
      config.headers.Authorization = `Bearer ${token}`;
    } catch (error) {
      console.error('Failed to get signing secret:', error);
      // Let the request proceed without auth - the server will handle the error
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle responses and errors
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response) {
      // Server responded with error status
      const apiError: ApiError = {
        error: error.response.data?.error || 'Unknown Error',
        message: error.response.data?.message || 'An unexpected error occurred',
        timestamp: error.response.data?.timestamp || new Date().toISOString(),
        details: error.response.data,
      };
      error.apiError = apiError;
    } else if (error.request) {
      // Request was made but no response
      const apiError: ApiError = {
        error: 'Network Error',
        message:
          'Unable to connect to the server. Please check your connection.',
        timestamp: new Date().toISOString(),
      };
      error.apiError = apiError;
    } else {
      // Something else happened
      const apiError: ApiError = {
        error: 'Request Error',
        message: error.message || 'An unexpected error occurred',
        timestamp: new Date().toISOString(),
      };
      error.apiError = apiError;
    }

    return Promise.reject(error);
  }
);

// API service methods
export const apiService = {
  // Health check
  async health() {
    const baseUrl = getApiBaseUrl();
    const response = await axios.get(`${baseUrl}/health`); // No auth required
    return response.data;
  },

  // Repositories
  async getRepositories() {
    const response = await apiClient.get('/repos');
    return response.data;
  },

  async getRepository(id: string) {
    const response = await apiClient.get(`/repos/${id}`);
    return response.data;
  },

  async connectRepository(url: string, provider: 'github' | 'gitlab') {
    const response = await apiClient.post('/repos/connect', { url, provider });
    return response.data;
  },

  // Analyses
  async getAnalyses() {
    const response = await apiClient.get('/analyses');
    return response.data;
  },

  async getRepositoryAnalyses(repositoryId: string) {
    const response = await apiClient.get(`/repos/${repositoryId}/analyses`);
    return response.data;
  },

  async getAnalysis(id: string) {
    const response = await apiClient.get(`/analyses/${id}`);
    return response.data;
  },

  async createAnalysis(
    repositoryId: string,
    options: { branch?: string } = {}
  ) {
    const response = await apiClient.post(
      `/repos/${repositoryId}/analyses`,
      options
    );
    return response.data;
  },
};

export default apiService;
