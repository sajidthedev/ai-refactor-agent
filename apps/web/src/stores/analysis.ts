import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { Analysis } from '@/types';
import { apiClient } from '@/services/api';

export const useAnalysisStore = defineStore('analysis', () => {
  // State
  const analyses = ref<Analysis[]>([]);
  const currentAnalysis = ref<Analysis | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  // Getters
  const analysisCount = computed(() => analyses.value.length);
  const completedAnalyses = computed(() =>
    analyses.value.filter((analysis) => analysis.status === 'completed')
  );
  const runningAnalyses = computed(() =>
    analyses.value.filter((analysis) => analysis.status === 'running')
  );

  // Actions
  async function fetchAnalyses(repositoryId?: string) {
    loading.value = true;
    error.value = null;

    try {
      const url = repositoryId
        ? `/repos/${repositoryId}/analyses`
        : '/analyses';
      const response = await apiClient.get(url);
      analyses.value = response.data;
    } catch (err: any) {
      error.value = err.response?.data?.message || 'Failed to fetch analyses';
      console.error('Error fetching analyses:', err);
    } finally {
      loading.value = false;
    }
  }

  async function createAnalysis(repositoryId: string, branch?: string) {
    loading.value = true;
    error.value = null;

    try {
      const response = await apiClient.post(`/repos/${repositoryId}/analyses`, {
        ...(branch && { branch }),
      });
      const newAnalysis = response.data;
      analyses.value.unshift(newAnalysis);
      return newAnalysis;
    } catch (err: any) {
      error.value = err.response?.data?.message || 'Failed to create analysis';
      console.error('Error creating analysis:', err);
      throw err;
    } finally {
      loading.value = false;
    }
  }

  async function fetchAnalysis(id: string) {
    loading.value = true;
    error.value = null;

    try {
      const response = await apiClient.get(`/analyses/${id}`);
      currentAnalysis.value = response.data;
      return response.data;
    } catch (err: any) {
      error.value = err.response?.data?.message || 'Failed to fetch analysis';
      console.error('Error fetching analysis:', err);
      throw err;
    } finally {
      loading.value = false;
    }
  }

  function updateAnalysisStatus(id: string, status: Analysis['status']) {
    const analysis = analyses.value.find((a) => a.id === id);
    if (analysis) {
      analysis.status = status;
    }
    if (currentAnalysis.value?.id === id) {
      currentAnalysis.value.status = status;
    }
  }

  function clearError() {
    error.value = null;
  }

  function clearCurrentAnalysis() {
    currentAnalysis.value = null;
  }

  function clearAnalyses() {
    analyses.value = [];
  }

  return {
    // State
    analyses,
    currentAnalysis,
    loading,
    error,
    // Getters
    analysisCount,
    completedAnalyses,
    runningAnalyses,
    // Actions
    fetchAnalyses,
    createAnalysis,
    fetchAnalysis,
    updateAnalysisStatus,
    clearError,
    clearCurrentAnalysis,
    clearAnalyses,
  };
});
