import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { Repository } from '@/types';
import { apiClient } from '@/services/api';

export const useRepositoryStore = defineStore('repository', () => {
  // State
  const repositories = ref<Repository[]>([]);
  const currentRepository = ref<Repository | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  // Getters
  const repositoryCount = computed(() => repositories.value.length);
  const hasRepositories = computed(() => repositories.value.length > 0);

  // Actions
  async function fetchRepositories() {
    loading.value = true;
    error.value = null;

    try {
      const response = await apiClient.get('/repos');
      repositories.value = response.data;
    } catch (err: any) {
      error.value =
        err.response?.data?.message || 'Failed to fetch repositories';
      console.error('Error fetching repositories:', err);
    } finally {
      loading.value = false;
    }
  }

  async function connectRepository(url: string, provider: 'github' | 'gitlab') {
    loading.value = true;
    error.value = null;

    try {
      const response = await apiClient.post('/repos/connect', {
        repoUrl: url,
        provider,
      });

      const responseData = response.data;
      if (!responseData.success) {
        throw new Error(responseData.error || 'Failed to connect repository');
      }

      const newRepo = responseData.repository;
      if (newRepo) {
        // Convert API response to Repository type
        const repository: Repository = {
          id: newRepo.id,
          name: newRepo.name,
          fullName: newRepo.name, // API returns full name in 'name' field
          url: url, // Use the original URL provided
          provider: newRepo.provider as 'github' | 'gitlab',
          defaultBranch: '', // Will be fetched when needed
          isPrivate: false, // Default, will be updated when fetched
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        repositories.value.push(repository);
        return repository;
      }

      throw new Error('No repository data returned');
    } catch (err: any) {
      error.value =
        err.response?.data?.error ||
        err.message ||
        'Failed to connect repository';
      console.error('Error connecting repository:', err);
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function fetchRepository(id: string) {
    loading.value = true;
    error.value = null;

    try {
      const response = await apiClient.get(`/repos/${id}`);
      currentRepository.value = response.data;
      return response.data;
    } catch (err: any) {
      error.value = err.response?.data?.message || 'Failed to fetch repository';
      console.error('Error fetching repository:', err);
      throw err;
    } finally {
      loading.value = false;
    }
  }

  function clearError() {
    error.value = null;
  }

  function clearCurrentRepository() {
    currentRepository.value = null;
  }

  return {
    // State
    repositories,
    currentRepository,
    loading,
    error,
    // Getters
    repositoryCount,
    hasRepositories,
    // Actions
    fetchRepositories,
    connectRepository,
    fetchRepository,
    clearError,
    clearCurrentRepository,
  };
});
