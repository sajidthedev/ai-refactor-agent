<template>
  <div class="space-y-8">
    <!-- Success message -->
    <div
      v-if="successMessage"
      class="bg-green-50 border border-green-200 rounded-lg p-4"
    >
      <div class="flex items-center">
        <svg
          class="w-5 h-5 text-green-600 mr-2"
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path
            fill-rule="evenodd"
            d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
            clip-rule="evenodd"
          />
        </svg>
        <span class="text-green-800 font-medium">{{ successMessage }}</span>
      </div>
    </div>

    <!-- Page header -->
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p class="text-gray-600 mt-2">
          Overview of your repositories and recent analyses
        </p>
      </div>
      <RouterLink to="/repos/connect" class="btn btn-primary">
        Connect Repository
      </RouterLink>
    </div>

    <!-- Stats cards -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div class="card">
        <div class="flex items-center">
          <div
            class="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center"
          >
            <svg
              class="w-6 h-6 text-primary-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
              />
            </svg>
          </div>
          <div class="ml-4">
            <p class="text-sm font-medium text-gray-600">Repositories</p>
            <p class="text-2xl font-bold text-gray-900">
              {{ repositoryStore.repositoryCount }}
            </p>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="flex items-center">
          <div
            class="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center"
          >
            <svg
              class="w-6 h-6 text-green-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
              />
            </svg>
          </div>
          <div class="ml-4">
            <p class="text-sm font-medium text-gray-600">Completed Analyses</p>
            <p class="text-2xl font-bold text-gray-900">
              {{ analysisStore.completedAnalyses.length }}
            </p>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="flex items-center">
          <div
            class="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center"
          >
            <svg
              class="w-6 h-6 text-yellow-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div class="ml-4">
            <p class="text-sm font-medium text-gray-600">Running Analyses</p>
            <p class="text-2xl font-bold text-gray-900">
              {{ analysisStore.runningAnalyses.length }}
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Repositories -->
    <div class="card">
      <div class="flex items-center justify-between mb-6">
        <div>
          <h2 class="text-xl font-semibold text-gray-900">Your Repositories</h2>
          <p class="text-sm text-gray-500 mt-1">
            Connected repositories ready for analysis
          </p>
        </div>
        <RouterLink to="/repos/connect" class="btn btn-outline">
          <svg
            class="w-4 h-4 mr-2"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 6v6m0 0v6m0-6h6m-6 0H6"
            />
          </svg>
          Connect Repository
        </RouterLink>
      </div>

      <div
        v-if="repositoryStore.loading"
        class="flex items-center justify-center py-12"
      >
        <div class="text-center">
          <div
            class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"
          ></div>
          <p class="text-gray-500 mt-2">Loading repositories...</p>
        </div>
      </div>

      <div v-else-if="repositoryStore.error" class="text-center py-12">
        <div
          class="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center mx-auto mb-4"
        >
          <svg
            class="w-6 h-6 text-red-600"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fill-rule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
              clip-rule="evenodd"
            />
          </svg>
        </div>
        <h3 class="text-lg font-medium text-gray-900 mb-2">
          Failed to load repositories
        </h3>
        <p class="text-red-600 mb-4">{{ repositoryStore.error }}</p>
        <button @click="loadData" class="btn btn-outline">
          <svg
            class="w-4 h-4 mr-2"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          Try Again
        </button>
      </div>

      <div
        v-else-if="!repositoryStore.hasRepositories"
        class="text-center py-12"
      >
        <div
          class="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4"
        >
          <svg
            class="w-8 h-8 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
        </div>
        <h3 class="text-xl font-medium text-gray-900 mb-2">
          No repositories connected
        </h3>
        <p class="text-gray-500 mb-6">
          Connect your first GitHub or GitLab repository to start analyzing your
          code with AI-powered suggestions.
        </p>
        <RouterLink to="/repos/connect" class="btn btn-primary">
          <svg
            class="w-4 h-4 mr-2"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 6v6m0 0v6m0-6h6m-6 0H6"
            />
          </svg>
          Connect Your First Repository
        </RouterLink>
      </div>

      <div v-else class="space-y-4">
        <div
          v-for="repo in repositoryStore.repositories"
          :key="repo.id"
          class="group relative bg-white border border-gray-200 rounded-lg p-6 hover:border-gray-300 hover:shadow-md transition-all duration-200"
        >
          <div class="flex items-start justify-between">
            <div class="flex items-start space-x-4 flex-1">
              <!-- Provider Icon -->
              <div class="flex-shrink-0">
                <div
                  class="w-12 h-12 rounded-lg flex items-center justify-center"
                  :class="
                    repo.provider === 'github'
                      ? 'bg-gray-900 text-white'
                      : 'bg-orange-500 text-white'
                  "
                >
                  <svg
                    v-if="repo.provider === 'github'"
                    class="w-6 h-6"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fill-rule="evenodd"
                      d="M10 0C4.477 0 0 4.484 0 10.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0110 4.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.203 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.942.359.31.678.921.678 1.856 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0020 10.017C20 4.484 15.522 0 10 0z"
                      clip-rule="evenodd"
                    />
                  </svg>
                  <svg
                    v-else
                    class="w-6 h-6"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M22.65 14.39L12 22.13 1.35 14.39a.84.84 0 01-.3-.94l1.22-3.78 2.44-7.51A.42.42 0 014.82 2a.43.43 0 01.58 0 .42.42 0 01.11.16l2.44 7.49h8.1l2.44-7.51A.42.42 0 0118.6 2a.43.43 0 01.58 0 .42.42 0 01.11.16l2.44 7.51L23 13.45a.84.84 0 01-.35.94z"
                    />
                  </svg>
                </div>
              </div>

              <!-- Repository Info -->
              <div class="flex-1 min-w-0">
                <div class="flex items-center space-x-2 mb-2">
                  <h3 class="text-lg font-semibold text-gray-900 truncate">
                    {{ repo.fullName }}
                  </h3>
                  <span
                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                    :class="
                      repo.provider === 'github'
                        ? 'bg-gray-100 text-gray-800'
                        : 'bg-orange-100 text-orange-800'
                    "
                  >
                    {{
                      repo.provider.charAt(0).toUpperCase() +
                      repo.provider.slice(1)
                    }}
                  </span>
                </div>

                <div
                  class="flex flex-wrap items-center gap-4 text-sm text-gray-500 mb-3"
                >
                  <div class="flex items-center">
                    <svg
                      class="w-4 h-4 mr-1"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                    Connected {{ formatDate(repo.createdAt) }}
                  </div>
                  <div class="flex items-center">
                    <svg
                      class="w-4 h-4 mr-1"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                      />
                    </svg>
                    {{ repo.analysisCount || 0 }} analyses
                  </div>
                  <div v-if="repo.language" class="flex items-center">
                    <div class="w-3 h-3 rounded-full bg-blue-500 mr-1"></div>
                    {{ repo.language }}
                  </div>
                </div>

                <div v-if="repo.description" class="text-sm text-gray-600 mb-3">
                  {{ repo.description }}
                </div>
              </div>
            </div>

            <!-- Actions -->
            <div class="flex items-center space-x-3 flex-shrink-0 ml-4">
              <button
                @click="createAnalysis(repo.id)"
                :disabled="analysisStore.loading"
                class="btn btn-primary"
                :class="
                  analysisStore.loading
                    ? 'opacity-50 cursor-not-allowed'
                    : 'hover:shadow-md'
                "
              >
                <svg
                  v-if="analysisStore.loading"
                  class="w-4 h-4 mr-2 animate-spin"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <svg
                  v-else
                  class="w-4 h-4 mr-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M13 10V3L4 14h7v7l9-11h-7z"
                  />
                </svg>
                {{ analysisStore.loading ? "Starting..." : "Run Analysis" }}
              </button>

              <button
                class="btn btn-outline btn-sm"
                @click="viewRepository(repo)"
              >
                <svg
                  class="w-4 h-4 mr-1"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
                View
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Recent analyses -->
    <div class="card">
      <div class="flex items-center justify-between mb-6">
        <div>
          <h2 class="text-xl font-semibold text-gray-900">Recent Analyses</h2>
          <p class="text-sm text-gray-500 mt-1">
            Latest analysis runs and their status
          </p>
        </div>
        <RouterLink to="/analyses" class="btn btn-outline btn-sm">
          View All
        </RouterLink>
      </div>

      <div
        v-if="analysisStore.loading"
        class="flex items-center justify-center py-8"
      >
        <div class="text-center">
          <div
            class="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600 mx-auto"
          ></div>
          <p class="text-gray-500 mt-2 text-sm">Loading analyses...</p>
        </div>
      </div>

      <div
        v-else-if="analysisStore.analyses.length === 0"
        class="text-center py-8"
      >
        <div
          class="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-3"
        >
          <svg
            class="w-6 h-6 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
            />
          </svg>
        </div>
        <h3 class="text-lg font-medium text-gray-900 mb-1">No analyses yet</h3>
        <p class="text-gray-500 text-sm">
          Run your first analysis by clicking "Run Analysis" on any repository
          above.
        </p>
      </div>

      <div v-else class="space-y-3">
        <div
          v-for="analysis in analysisStore.analyses.slice(0, 3)"
          :key="analysis.id"
          class="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <div class="flex items-center space-x-3">
            <div
              class="w-8 h-8 rounded-lg flex items-center justify-center text-sm"
              :class="getAnalysisStatusColor(analysis.status)"
            >
              <svg
                v-if="analysis.status === 'completed'"
                class="w-4 h-4"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fill-rule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clip-rule="evenodd"
                />
              </svg>
              <svg
                v-else-if="analysis.status === 'running'"
                class="w-4 h-4 animate-spin"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <svg
                v-else-if="analysis.status === 'failed'"
                class="w-4 h-4"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fill-rule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clip-rule="evenodd"
                />
              </svg>
              <svg
                v-else
                class="w-4 h-4"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fill-rule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832L14 10.202a1 1 0 000-1.732l-4.445-2.834z"
                  clip-rule="evenodd"
                />
              </svg>
            </div>
            <div>
              <h4 class="font-medium text-gray-900 text-sm">
                {{ analysis.repository?.fullName || "Unknown Repository" }}
              </h4>
              <p class="text-xs text-gray-500">
                {{ analysis.branch }} · {{ formatDate(analysis.startedAt) }}
              </p>
            </div>
          </div>
          <div class="flex items-center space-x-3">
            <span
              class="px-2 py-1 text-xs font-medium rounded-full"
              :class="getAnalysisStatusBadge(analysis.status)"
            >
              {{ analysis.status }}
            </span>
            <button
              class="text-gray-400 hover:text-gray-600"
              @click="router.push(`/analyses/${analysis.id}`)"
            >
              <svg
                class="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { useRepositoryStore } from "@/stores/repository";
import { useAnalysisStore } from "@/stores/analysis";
import type { Repository } from "@/types";

const router = useRouter();
const repositoryStore = useRepositoryStore();
const analysisStore = useAnalysisStore();

const successMessage = ref<string | null>(null);

async function loadData() {
  await Promise.all([
    repositoryStore.fetchRepositories(),
    analysisStore.fetchAnalyses(),
  ]);
}

async function createAnalysis(repositoryId: string) {
  try {
    const repository = repositoryStore.repositories.find(
      (r) => r.id === repositoryId
    );
    const repoName = repository?.fullName || "repository";

    await analysisStore.createAnalysis(repositoryId);

    // Show success message
    successMessage.value = `Analysis started for ${repoName}`;
    setTimeout(() => {
      successMessage.value = null;
    }, 3000);

    // Refresh analyses to show the new one
    await analysisStore.fetchAnalyses();
  } catch (error) {
    // Error is handled by the store
    console.error("Failed to create analysis:", error);
  }
}

function viewRepository(repository: Repository) {
  // For now, navigate to analyses filtered by repository
  // In the future, this could be a dedicated repository detail page
  router.push(`/analyses?repo=${repository.id}`);
}

function getAnalysisStatusColor(status: string) {
  const colors = {
    pending: "bg-gray-100 text-gray-600",
    running: "bg-yellow-100 text-yellow-600",
    completed: "bg-green-100 text-green-600",
    failed: "bg-red-100 text-red-600",
  };
  return colors[status as keyof typeof colors] || colors.pending;
}

function getAnalysisStatusBadge(status: string) {
  const badges = {
    pending: "bg-gray-100 text-gray-800",
    running: "bg-yellow-100 text-yellow-800",
    completed: "bg-green-100 text-green-800",
    failed: "bg-red-100 text-red-800",
  };
  return badges[status as keyof typeof badges] || badges.pending;
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

onMounted(() => {
  loadData();
});
</script>
