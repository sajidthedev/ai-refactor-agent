<template>
  <div class="space-y-8">
    <!-- Back button (for detail view) -->
    <div v-if="detailView && currentAnalysis" class="flex items-center">
      <button
        @click="exitDetailView"
        class="flex items-center text-gray-600 hover:text-gray-900 mb-4"
      >
        <svg
          class="w-5 h-5 mr-2"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M15 19l-7-7 7-7"
          />
        </svg>
        Back to Analyses
      </button>
    </div>

    <!-- Analysis Detail View -->
    <div v-if="detailView && currentAnalysis" class="space-y-6">
      <!-- Analysis Header -->
      <div class="card">
        <div class="flex items-start justify-between">
          <div class="flex items-start space-x-4">
            <div
              class="w-16 h-16 rounded-lg flex items-center justify-center"
              :class="getAnalysisStatusColor(currentAnalysis.status)"
            >
              <svg
                v-if="currentAnalysis.status === 'completed'"
                class="w-8 h-8"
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
                v-else-if="currentAnalysis.status === 'running'"
                class="w-8 h-8 animate-spin"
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
                v-else-if="currentAnalysis.status === 'failed'"
                class="w-8 h-8"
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
                class="w-8 h-8"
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
              <h1 class="text-2xl font-bold text-gray-900">
                {{
                  currentAnalysis.repository?.fullName || "Unknown Repository"
                }}
              </h1>
              <div
                class="flex items-center space-x-4 text-sm text-gray-500 mt-1"
              >
                <span>{{ currentAnalysis.branch }}</span>
                <span>•</span>
                <span>{{ formatDate(currentAnalysis.startedAt) }}</span>
                <span v-if="currentAnalysis.completedAt">•</span>
                <span v-if="currentAnalysis.completedAt">
                  {{
                    formatDuration(
                      currentAnalysis.startedAt,
                      currentAnalysis.completedAt
                    )
                  }}
                </span>
              </div>
              <div
                v-if="currentAnalysis.metadata"
                class="flex items-center space-x-4 text-sm text-gray-500 mt-2"
              >
                <span v-if="currentAnalysis.metadata.filesAnalyzed">
                  {{ currentAnalysis.metadata.filesAnalyzed }} files analyzed
                </span>
                <span v-if="currentAnalysis.metadata.techStack?.length">
                  {{ currentAnalysis.metadata.techStack.join(", ") }}
                </span>
              </div>
            </div>
          </div>
          <div class="flex items-center space-x-3">
            <span
              class="px-3 py-1 text-sm font-medium rounded-full"
              :class="getAnalysisStatusBadge(currentAnalysis.status)"
            >
              {{ currentAnalysis.status }}
            </span>
            <button
              v-if="currentAnalysis.status === 'completed'"
              @click="downloadResults(currentAnalysis.id)"
              class="btn btn-outline btn-sm"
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
                  d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              Download
            </button>
          </div>
        </div>

        <!-- Progress bar for running analyses -->
        <div
          v-if="
            currentAnalysis.status === 'running' &&
            currentAnalysis.progress !== undefined
          "
          class="mt-4"
        >
          <div class="flex justify-between text-sm text-gray-600 mb-2">
            <span>Analysis Progress</span>
            <span>{{ currentAnalysis.progress }}%</span>
          </div>
          <div class="w-full bg-gray-200 rounded-full h-2">
            <div
              class="bg-primary-600 h-2 rounded-full transition-all duration-300"
              :style="{ width: `${currentAnalysis.progress}%` }"
            ></div>
          </div>
        </div>

        <!-- Error message for failed analyses -->
        <div
          v-if="currentAnalysis.status === 'failed' && currentAnalysis.error"
          class="mt-4 p-4 bg-red-50 border border-red-200 rounded-md"
        >
          <div class="flex items-start">
            <svg
              class="w-5 h-5 text-red-600 mt-0.5 mr-2"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fill-rule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                clip-rule="evenodd"
              />
            </svg>
            <div>
              <h3 class="text-sm font-medium text-red-800">Analysis Failed</h3>
              <p class="text-sm text-red-700 mt-1">
                {{ currentAnalysis.error }}
              </p>
              <button
                @click="retryAnalysis(currentAnalysis.id)"
                class="mt-2 btn btn-outline btn-sm"
              >
                Retry Analysis
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Suggestions Section -->
      <div v-if="currentAnalysis.suggestions?.length" class="space-y-6">
        <div class="flex items-center justify-between">
          <h2 class="text-xl font-semibold text-gray-900">
            Suggestions ({{ currentAnalysis.suggestions.length }})
          </h2>
          <div class="flex items-center space-x-2">
            <!-- Filter by priority -->
            <select
              v-model="suggestionFilters.priority"
              class="input py-1 text-sm"
            >
              <option value="">All priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <!-- Filter by type -->
            <select v-model="suggestionFilters.type" class="input py-1 text-sm">
              <option value="">All types</option>
              <option value="refactor">Refactor</option>
              <option value="documentation">Documentation</option>
              <option value="performance">Performance</option>
              <option value="security">Security</option>
            </select>
          </div>
        </div>

        <div class="space-y-4">
          <SuggestionCard
            v-for="suggestion in filteredSuggestions"
            :key="suggestion.id"
            :suggestion="suggestion"
            @apply="applySuggestion"
            @dismiss="dismissSuggestion"
          />
        </div>

        <div v-if="filteredSuggestions.length === 0" class="text-center py-8">
          <p class="text-gray-500">
            No suggestions match the selected filters.
          </p>
          <button
            @click="clearSuggestionFilters"
            class="mt-2 btn btn-outline btn-sm"
          >
            Clear Filters
          </button>
        </div>
      </div>

      <!-- Documentation Artifacts Section -->
      <div v-if="currentAnalysis.artifacts?.length" class="space-y-4">
        <h2 class="text-xl font-semibold text-gray-900">
          Generated Documentation ({{ currentAnalysis.artifacts.length }})
        </h2>

        <div class="grid gap-4">
          <div
            v-for="artifact in currentAnalysis.artifacts"
            :key="artifact.id"
            class="card hover:shadow-md transition-shadow"
          >
            <div class="flex items-start justify-between mb-3">
              <div>
                <h3 class="font-semibold text-gray-900">
                  {{ artifact.title }}
                </h3>
                <p class="text-sm text-gray-500">{{ artifact.filePath }}</p>
              </div>
              <span
                class="px-2 py-1 text-xs font-medium rounded bg-blue-100 text-blue-800"
              >
                {{ artifact.type }}
              </span>
            </div>

            <div class="prose prose-sm max-w-none">
              <div
                class="bg-gray-50 border border-gray-200 rounded p-4 max-h-96 overflow-y-auto"
              >
                <pre class="whitespace-pre-wrap text-sm">{{
                  artifact.content
                }}</pre>
              </div>
            </div>

            <div
              v-if="artifact.metadata"
              class="flex items-center justify-between mt-3 text-xs text-gray-500"
            >
              <div class="flex items-center space-x-4">
                <span v-if="artifact.metadata.wordCount">
                  {{ artifact.metadata.wordCount }} words
                </span>
                <span v-if="artifact.metadata.readingTime">
                  {{ artifact.metadata.readingTime }} min read
                </span>
              </div>
              <button class="text-primary-600 hover:text-primary-700">
                Download
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Empty state for completed analysis with no results -->
      <div
        v-if="
          currentAnalysis.status === 'completed' &&
          !currentAnalysis.suggestions?.length &&
          !currentAnalysis.artifacts?.length
        "
        class="text-center py-12"
      >
        <svg
          class="w-16 h-16 mx-auto text-gray-400 mb-4"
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
        <h3 class="text-lg font-medium text-gray-900 mb-2">
          Analysis Complete
        </h3>
        <p class="text-gray-500">
          No suggestions or documentation artifacts were generated for this
          analysis.
        </p>
      </div>
    </div>

    <!-- Analysis List View -->
    <div v-else class="space-y-8">
      <!-- Page header -->
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-3xl font-bold text-gray-900">Analyses</h1>
          <p class="text-gray-600 mt-2">
            {{
              repositoryId
                ? `Analyses for ${currentRepository?.fullName || "repository"}`
                : "All analyses across your repositories"
            }}
          </p>
        </div>
        <div class="flex items-center space-x-4">
          <button
            v-if="repositoryId && currentRepository"
            @click="createNewAnalysis"
            class="btn btn-primary"
            :disabled="analysisStore.loading"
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
            New Analysis
          </button>
          <RouterLink
            v-if="!repositoryId"
            to="/repos/connect"
            class="btn btn-outline"
          >
            Connect Repository
          </RouterLink>
        </div>
      </div>

      <!-- Filters -->
      <div class="card">
        <div class="flex flex-wrap items-center gap-4">
          <!-- Status filter -->
          <div class="flex items-center space-x-2">
            <label class="text-sm font-medium text-gray-700">Status:</label>
            <select v-model="filters.status" class="input py-1 text-sm">
              <option value="">All</option>
              <option value="pending">Pending</option>
              <option value="running">Running</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          <!-- Repository filter (only show if not filtering by repository) -->
          <div v-if="!repositoryId" class="flex items-center space-x-2">
            <label class="text-sm font-medium text-gray-700">Repository:</label>
            <select v-model="filters.repository" class="input py-1 text-sm">
              <option value="">All repositories</option>
              <option
                v-for="repo in repositoryStore.repositories"
                :key="repo.id"
                :value="repo.id"
              >
                {{ repo.fullName }}
              </option>
            </select>
          </div>

          <!-- Date range filter -->
          <div class="flex items-center space-x-2">
            <label class="text-sm font-medium text-gray-700">Period:</label>
            <select v-model="filters.period" class="input py-1 text-sm">
              <option value="">All time</option>
              <option value="today">Today</option>
              <option value="week">This week</option>
              <option value="month">This month</option>
            </select>
          </div>

          <!-- Clear filters -->
          <button
            v-if="hasActiveFilters"
            @click="clearFilters"
            class="text-sm text-gray-500 hover:text-gray-700 underline"
          >
            Clear filters
          </button>
        </div>
      </div>

      <!-- Loading state -->
      <div
        v-if="analysisStore.loading"
        class="flex items-center justify-center py-12"
      >
        <div
          class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"
        ></div>
      </div>

      <!-- Error state -->
      <div v-else-if="analysisStore.error" class="text-center py-12">
        <svg
          class="mx-auto h-12 w-12 text-red-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <h3 class="mt-2 text-lg font-medium text-gray-900">
          Error loading analyses
        </h3>
        <p class="mt-1 text-gray-500">{{ analysisStore.error }}</p>
        <button @click="loadAnalyses" class="mt-4 btn btn-outline">
          Try Again
        </button>
      </div>

      <!-- Empty state -->
      <div v-else-if="filteredAnalyses.length === 0" class="text-center py-12">
        <svg
          class="mx-auto h-12 w-12 text-gray-400"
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
        <h3 class="mt-2 text-lg font-medium text-gray-900">
          No analyses found
        </h3>
        <p class="mt-1 text-gray-500">
          {{
            hasActiveFilters
              ? "Try adjusting your filters or"
              : "Get started by"
          }}
          {{
            repositoryId
              ? "running your first analysis."
              : "connecting a repository."
          }}
        </p>
        <div class="mt-4 space-x-4">
          <button
            v-if="hasActiveFilters"
            @click="clearFilters"
            class="btn btn-outline"
          >
            Clear Filters
          </button>
          <button
            v-if="repositoryId && currentRepository"
            @click="createNewAnalysis"
            class="btn btn-primary"
          >
            Run Analysis
          </button>
          <RouterLink v-else to="/repos/connect" class="btn btn-primary">
            Connect Repository
          </RouterLink>
        </div>
      </div>

      <!-- Analyses list -->
      <div v-else class="space-y-4">
        <div
          v-for="analysis in filteredAnalyses"
          :key="analysis.id"
          class="card hover:shadow-md transition-shadow cursor-pointer"
          @click="viewAnalysis(analysis.id)"
        >
          <div class="flex items-center justify-between">
            <div class="flex items-center space-x-4">
              <!-- Status icon -->
              <div
                class="w-12 h-12 rounded-lg flex items-center justify-center"
                :class="getAnalysisStatusColor(analysis.status)"
              >
                <svg
                  v-if="analysis.status === 'completed'"
                  class="w-6 h-6"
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
                  class="w-6 h-6 animate-spin"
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
                  class="w-6 h-6"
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
                  class="w-6 h-6"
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

              <!-- Analysis info -->
              <div>
                <h3 class="text-lg font-semibold text-gray-900">
                  {{ analysis.repository?.fullName || "Unknown Repository" }}
                </h3>
                <div class="flex items-center space-x-4 text-sm text-gray-500">
                  <span>{{ analysis.branch }}</span>
                  <span>•</span>
                  <span>{{ formatDate(analysis.startedAt) }}</span>
                  <span v-if="analysis.completedAt">•</span>
                  <span v-if="analysis.completedAt">
                    {{
                      formatDuration(analysis.startedAt, analysis.completedAt)
                    }}
                  </span>
                </div>
                <div
                  v-if="analysis.metadata"
                  class="flex items-center space-x-4 text-sm text-gray-500 mt-1"
                >
                  <span v-if="analysis.metadata.filesAnalyzed">
                    {{ analysis.metadata.filesAnalyzed }} files
                  </span>
                  <span v-if="analysis.metadata.suggestionsGenerated">
                    {{ analysis.metadata.suggestionsGenerated }} suggestions
                  </span>
                  <span v-if="analysis.metadata.framework">
                    {{ analysis.metadata.framework }}
                  </span>
                </div>
              </div>
            </div>

            <div class="flex items-center space-x-4">
              <!-- Progress bar for running analyses -->
              <div
                v-if="
                  analysis.status === 'running' &&
                  analysis.progress !== undefined
                "
                class="w-32"
              >
                <div class="w-full bg-gray-200 rounded-full h-2">
                  <div
                    class="bg-primary-600 h-2 rounded-full transition-all duration-300"
                    :style="{ width: `${analysis.progress}%` }"
                  ></div>
                </div>
                <span class="text-xs text-gray-500 mt-1">
                  {{ analysis.progress }}%
                </span>
              </div>

              <!-- Status badge -->
              <span
                class="px-3 py-1 text-sm font-medium rounded-full"
                :class="getAnalysisStatusBadge(analysis.status)"
              >
                {{ analysis.status }}
              </span>

              <!-- Action menu -->
              <div class="relative">
                <button
                  @click.stop="toggleMenu(analysis.id)"
                  class="p-2 rounded-md text-gray-400 hover:text-gray-600"
                >
                  <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z"
                    />
                  </svg>
                </button>

                <div
                  v-if="activeMenu === analysis.id"
                  v-click-outside="() => (activeMenu = null)"
                  class="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg ring-1 ring-black ring-opacity-5 z-10"
                >
                  <div class="py-1">
                    <button
                      @click.stop="viewAnalysis(analysis.id)"
                      class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                    >
                      View Details
                    </button>
                    <button
                      v-if="analysis.status === 'completed'"
                      @click.stop="downloadResults(analysis.id)"
                      class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                    >
                      Download Results
                    </button>
                    <button
                      v-if="analysis.status === 'failed'"
                      @click.stop="retryAnalysis(analysis.id)"
                      class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                    >
                      Retry Analysis
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Error message for failed analyses -->
          <div
            v-if="analysis.status === 'failed' && analysis.error"
            class="mt-4 p-3 bg-red-50 border border-red-200 rounded-md"
          >
            <p class="text-sm text-red-700">{{ analysis.error }}</p>
          </div>

          <!-- Quick stats for completed analyses -->
          <div
            v-if="
              analysis.status === 'completed' &&
              (analysis.suggestions?.length || analysis.artifacts?.length)
            "
            class="mt-4 flex items-center space-x-6 text-sm"
          >
            <span
              v-if="analysis.suggestions?.length"
              class="flex items-center text-gray-600"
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
                  d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
                />
              </svg>
              {{ analysis.suggestions.length }} suggestions
            </span>
            <span
              v-if="analysis.artifacts?.length"
              class="flex items-center text-gray-600"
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
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              {{ analysis.artifacts.length }} documentation files
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useAnalysisStore } from "@/stores/analysis";
import { useRepositoryStore } from "@/stores/repository";
import type { Repository, Suggestion, Analysis } from "@/types";
import SuggestionCard from "@/components/SuggestionCard.vue";

const route = useRoute();
const router = useRouter();
const analysisStore = useAnalysisStore();
const repositoryStore = useRepositoryStore();

// Props from route
const repositoryId = computed(() => route.params.id as string | undefined);
const analysisId = computed(
  () => route.params.analysisId as string | undefined
);

// State
const activeMenu = ref<string | null>(null);
const currentRepository = ref<Repository | null>(null);
const currentAnalysis = ref<Analysis | null>(null);
const detailView = ref(false);

const filters = ref({
  status: "",
  repository: "",
  period: "",
});

const suggestionFilters = ref({
  priority: "",
  type: "",
});

// Computed
const hasActiveFilters = computed(
  () => filters.value.status || filters.value.repository || filters.value.period
);

const filteredAnalyses = computed(() => {
  let analyses = analysisStore.analyses;

  // Filter by status
  if (filters.value.status) {
    analyses = analyses.filter((a) => a.status === filters.value.status);
  }

  // Filter by repository
  if (filters.value.repository) {
    analyses = analyses.filter(
      (a) => a.repositoryId === filters.value.repository
    );
  }

  // Filter by period
  if (filters.value.period) {
    const now = new Date();
    let cutoff: Date;

    switch (filters.value.period) {
      case "today":
        cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case "week":
        cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case "month":
        cutoff = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      default:
        cutoff = new Date(0);
    }

    analyses = analyses.filter((a) => new Date(a.startedAt) >= cutoff);
  }

  return analyses.sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );
});

const filteredSuggestions = computed(() => {
  if (!currentAnalysis.value?.suggestions) return [];

  let suggestions = currentAnalysis.value.suggestions;

  if (suggestionFilters.value.priority) {
    suggestions = suggestions.filter(
      (s) => s.priority === suggestionFilters.value.priority
    );
  }

  if (suggestionFilters.value.type) {
    suggestions = suggestions.filter(
      (s) => s.type === suggestionFilters.value.type
    );
  }

  // Sort by priority (critical > high > medium > low) then by confidence
  return suggestions.sort((a, b) => {
    const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
    const aPriority = priorityOrder[a.priority] || 1;
    const bPriority = priorityOrder[b.priority] || 1;

    if (aPriority !== bPriority) {
      return bPriority - aPriority;
    }

    return b.confidence - a.confidence;
  });
});

// Methods
async function loadAnalyses() {
  await Promise.all([
    repositoryStore.fetchRepositories(),
    analysisStore.fetchAnalyses(repositoryId.value),
  ]);

  if (repositoryId.value) {
    currentRepository.value = await repositoryStore.fetchRepository(
      repositoryId.value
    );
  }
}

async function createNewAnalysis() {
  if (!repositoryId.value) return;

  try {
    await analysisStore.createAnalysis(repositoryId.value);
    // Analysis will be added to the list automatically via the store
  } catch (error) {
    console.error("Failed to create analysis:", error);
  }
}

function viewAnalysis(analysisId: string) {
  // Navigate to detail view
  router.push(`/analyses/${analysisId}`);
}

async function loadAnalysisDetail(id: string) {
  try {
    currentAnalysis.value = await analysisStore.fetchAnalysis(id);
    detailView.value = true;
  } catch (error) {
    console.error("Failed to load analysis details:", error);
    // Navigate back to list if analysis not found
    router.push("/analyses");
  }
}

function exitDetailView() {
  detailView.value = false;
  currentAnalysis.value = null;
  suggestionFilters.value = { priority: "", type: "" };
  router.push("/analyses");
}

function applySuggestion(suggestion: Suggestion) {
  // Implement apply suggestion functionality
  console.log("Apply suggestion:", suggestion);
  // This could integrate with VS Code API or create a patch file
}

function dismissSuggestion(suggestion: Suggestion) {
  // Implement dismiss suggestion functionality
  console.log("Dismiss suggestion:", suggestion);
  // This could mark the suggestion as dismissed in the backend
}

function clearSuggestionFilters() {
  suggestionFilters.value = { priority: "", type: "" };
}

function downloadResults(analysisId: string) {
  // Implement download functionality
  console.log("Download results for:", analysisId);
}

function retryAnalysis(analysisId: string) {
  // Implement retry functionality
  console.log("Retry analysis:", analysisId);
}

function toggleMenu(analysisId: string) {
  activeMenu.value = activeMenu.value === analysisId ? null : analysisId;
}

function clearFilters() {
  filters.value = {
    status: "",
    repository: "",
    period: "",
  };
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

function formatDuration(start: string, end: string) {
  const diff = new Date(end).getTime() - new Date(start).getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);

  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}

// Watch for route changes
watch(
  () => route.params,
  async (newParams) => {
    if (newParams.analysisId) {
      // Detail view
      await loadAnalysisDetail(newParams.analysisId as string);
    } else {
      // List view
      detailView.value = false;
      currentAnalysis.value = null;
      await loadAnalyses();
    }
  },
  { immediate: true }
);

onMounted(async () => {
  if (analysisId.value) {
    // Direct navigation to analysis detail
    await loadAnalysisDetail(analysisId.value);
  } else {
    // List view
    await loadAnalyses();
  }
});

// Click outside directive (you might want to implement this as a proper directive)
const vClickOutside = {
  beforeMount(el: any, binding: any) {
    el.clickOutsideEvent = (event: Event) => {
      if (!(el === event.target || el.contains(event.target))) {
        binding.value();
      }
    };
    document.addEventListener("click", el.clickOutsideEvent);
  },
  unmounted(el: any) {
    document.removeEventListener("click", el.clickOutsideEvent);
  },
};
</script>
