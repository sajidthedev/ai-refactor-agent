<template>
  <div class="space-y-8">
    <!-- Page header -->
    <div>
      <h1 class="text-3xl font-bold text-gray-900">Connect Repository</h1>
      <p class="text-gray-600 mt-2">
        Connect a GitHub or GitLab repository to start analyzing your code
      </p>
    </div>

    <!-- Connection form -->
    <div class="max-w-2xl">
      <div class="card">
        <form @submit.prevent="handleSubmit" class="space-y-6">
          <!-- Repository URL -->
          <div>
            <label for="url" class="label text-gray-900">Repository URL</label>
            <input
              id="url"
              v-model="form.url"
              @input="handleUrlChange"
              type="url"
              required
              class="input mt-1"
              :placeholder="
                form.provider === 'github'
                  ? 'https://github.com/owner/repository'
                  : 'https://gitlab.com/owner/repository'
              "
              :disabled="loading"
            />
            <p class="text-sm text-gray-500 mt-2">
              Enter the full URL of your
              {{
                form.provider.charAt(0).toUpperCase() + form.provider.slice(1)
              }}
              repository
            </p>
            <!-- Repository info preview -->
            <div
              v-if="form.url && repositoryInfo"
              class="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-md"
            >
              <div class="flex items-center space-x-2">
                <svg
                  class="w-4 h-4 text-blue-600"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fill-rule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clip-rule="evenodd"
                  />
                </svg>
                <span class="text-sm font-medium text-blue-800">
                  Repository detected:
                </span>
                <span class="text-sm text-blue-700">
                  {{ repositoryInfo.owner }}/{{ repositoryInfo.name }}
                </span>
              </div>
            </div>
            <!-- URL validation error -->
            <div
              v-if="form.url && !repositoryInfo && form.url.length > 10"
              class="mt-3 p-3 bg-red-50 border border-red-200 rounded-md"
            >
              <div class="flex items-center space-x-2">
                <svg
                  class="w-4 h-4 text-red-600"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fill-rule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clip-rule="evenodd"
                  />
                </svg>
                <span class="text-sm text-red-700">
                  Invalid
                  {{
                    form.provider.charAt(0).toUpperCase() +
                    form.provider.slice(1)
                  }}
                  repository URL format
                </span>
              </div>
            </div>
          </div>

          <!-- Provider selection -->
          <div>
            <label class="label text-gray-900">Git Provider</label>
            <div class="mt-3 grid grid-cols-2 gap-3">
              <!-- GitHub Button -->
              <button
                type="button"
                @click="form.provider = 'github'"
                :class="[
                  'relative flex items-center justify-center p-4 border-2 rounded-lg transition-all duration-200',
                  form.provider === 'github'
                    ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-500 ring-offset-2'
                    : 'border-gray-300 bg-white hover:border-gray-400 hover:bg-gray-50',
                  loading && 'opacity-50 cursor-not-allowed',
                ]"
                :disabled="loading"
              >
                <div class="flex flex-col items-center space-y-2">
                  <svg
                    class="w-8 h-8"
                    :class="
                      form.provider === 'github'
                        ? 'text-primary-600'
                        : 'text-gray-600'
                    "
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fill-rule="evenodd"
                      d="M10 0C4.477 0 0 4.484 0 10.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0110 4.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.203 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.942.359.31.678.921.678 1.856 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0020 10.017C20 4.484 15.522 0 10 0z"
                      clip-rule="evenodd"
                    />
                  </svg>
                  <span
                    :class="[
                      'text-sm font-medium',
                      form.provider === 'github'
                        ? 'text-primary-900'
                        : 'text-gray-700',
                    ]"
                  >
                    GitHub
                  </span>
                </div>
                <!-- Selected indicator -->
                <div
                  v-if="form.provider === 'github'"
                  class="absolute -top-2 -right-2 w-6 h-6 bg-primary-500 rounded-full flex items-center justify-center"
                >
                  <svg
                    class="w-4 h-4 text-white"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fill-rule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clip-rule="evenodd"
                    />
                  </svg>
                </div>
              </button>

              <!-- GitLab Button -->
              <button
                type="button"
                @click="form.provider = 'gitlab'"
                :class="[
                  'relative flex items-center justify-center p-4 border-2 rounded-lg transition-all duration-200',
                  form.provider === 'gitlab'
                    ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-500 ring-offset-2'
                    : 'border-gray-300 bg-white hover:border-gray-400 hover:bg-gray-50',
                  loading && 'opacity-50 cursor-not-allowed',
                ]"
                :disabled="loading"
              >
                <div class="flex flex-col items-center space-y-2">
                  <svg
                    class="w-8 h-8"
                    :class="
                      form.provider === 'gitlab'
                        ? 'text-primary-600'
                        : 'text-gray-600'
                    "
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M22.65 14.39L12 22.13 1.35 14.39a.84.84 0 01-.3-.94l1.22-3.78 2.44-7.51A.42.42 0 014.82 2a.43.43 0 01.58 0 .42.42 0 01.11.16l2.44 7.49h8.1l2.44-7.51A.42.42 0 0118.6 2a.43.43 0 01.58 0 .42.42 0 01.11.16l2.44 7.51L23 13.45a.84.84 0 01-.35.94z"
                    />
                  </svg>
                  <span
                    :class="[
                      'text-sm font-medium',
                      form.provider === 'gitlab'
                        ? 'text-primary-900'
                        : 'text-gray-700',
                    ]"
                  >
                    GitLab
                  </span>
                </div>
                <!-- Selected indicator -->
                <div
                  v-if="form.provider === 'gitlab'"
                  class="absolute -top-2 -right-2 w-6 h-6 bg-primary-500 rounded-full flex items-center justify-center"
                >
                  <svg
                    class="w-4 h-4 text-white"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fill-rule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clip-rule="evenodd"
                    />
                  </svg>
                </div>
              </button>
            </div>
            <p class="text-sm text-gray-500 mt-2">
              Select your Git provider to connect a repository
            </p>
          </div>

          <!-- Error message -->
          <div
            v-if="error"
            class="p-4 bg-red-50 border border-red-200 rounded-md"
          >
            <div class="flex">
              <svg
                class="w-5 h-5 text-red-400"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fill-rule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clip-rule="evenodd"
                />
              </svg>
              <div class="ml-3">
                <h3 class="text-sm font-medium text-red-800">
                  Connection failed
                </h3>
                <p class="text-sm text-red-700 mt-1">{{ error }}</p>
              </div>
            </div>
          </div>

          <!-- Success message -->
          <div
            v-if="success"
            class="p-4 bg-green-50 border border-green-200 rounded-md"
          >
            <div class="flex">
              <svg
                class="w-5 h-5 text-green-400"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fill-rule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clip-rule="evenodd"
                />
              </svg>
              <div class="ml-3">
                <h3 class="text-sm font-medium text-green-800">
                  Repository connected!
                </h3>
                <p class="text-sm text-green-700 mt-1">{{ success }}</p>
              </div>
            </div>
          </div>

          <!-- Submit button -->
          <div class="flex justify-end space-x-4">
            <RouterLink to="/" class="btn btn-secondary">Cancel</RouterLink>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="
                loading ||
                !form.url ||
                !form.provider ||
                !repositoryInfo?.isValid
              "
            >
              <svg
                v-if="loading"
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
              {{ loading ? "Connecting..." : "Connect Repository" }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Instructions -->
    <div class="max-w-2xl">
      <div class="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 class="text-lg font-medium text-blue-900 mb-4">Requirements</h3>
        <ul class="space-y-2 text-blue-800">
          <li class="flex items-start">
            <svg
              class="w-5 h-5 text-blue-600 mt-0.5 mr-2 flex-shrink-0"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fill-rule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clip-rule="evenodd"
              />
            </svg>
            <span>
              Repository must be accessible with configured credentials
            </span>
          </li>
          <li class="flex items-start">
            <svg
              class="w-5 h-5 text-blue-600 mt-0.5 mr-2 flex-shrink-0"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fill-rule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clip-rule="evenodd"
              />
            </svg>
            <span>GitHub App must be installed for GitHub repositories</span>
          </li>
          <li class="flex items-start">
            <svg
              class="w-5 h-5 text-blue-600 mt-0.5 mr-2 flex-shrink-0"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fill-rule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clip-rule="evenodd"
              />
            </svg>
            <span>GitLab personal access token must be configured</span>
          </li>
          <li class="flex items-start">
            <svg
              class="w-5 h-5 text-blue-600 mt-0.5 mr-2 flex-shrink-0"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fill-rule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clip-rule="evenodd"
              />
            </svg>
            <span>
              Repository should contain code files for meaningful analysis
            </span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { useRepositoryStore } from "@/stores/repository";

const router = useRouter();
const repositoryStore = useRepositoryStore();

const form = ref({
  url: "",
  provider: "github" as "github" | "gitlab",
});

const loading = ref(false);
const error = ref<string | null>(null);
const success = ref<string | null>(null);

// Extract repository info from URL
const repositoryInfo = computed(() => {
  if (!form.value.url) return null;

  const url = form.value.url;
  let match: RegExpMatchArray | null = null;

  if (form.value.provider === "github") {
    match = url.match(/github\.com\/([^\/]+)\/([^\/]+)/);
  } else if (form.value.provider === "gitlab") {
    match = url.match(/gitlab\.com\/([^\/]+)\/([^\/]+)/);
  }

  if (match && match[1] && match[2]) {
    return {
      owner: match[1],
      name: match[2].replace(/\.git$/, ""), // Remove .git extension if present
      isValid: true,
    };
  }

  return null;
});

// Auto-detect provider from URL
function detectProvider(url: string): "github" | "gitlab" {
  if (url.includes("github.com")) return "github";
  if (url.includes("gitlab.com") || url.includes("gitlab.")) return "gitlab";
  return form.value.provider;
}

function handleUrlChange() {
  if (form.value.url) {
    const detectedProvider = detectProvider(form.value.url);
    if (detectedProvider !== form.value.provider) {
      form.value.provider = detectedProvider;
    }
  }
}

async function handleSubmit() {
  if (!form.value.url || !form.value.provider) return;

  // Validate URL format using computed property
  if (!repositoryInfo.value?.isValid) {
    error.value = `Please enter a valid ${form.value.provider.charAt(0).toUpperCase() + form.value.provider.slice(1)} repository URL`;
    return;
  }

  loading.value = true;
  error.value = null;
  success.value = null;

  try {
    const repository = await repositoryStore.connectRepository(
      form.value.url,
      form.value.provider
    );

    success.value = `Successfully connected ${repository.fullName}`;

    // Reset form
    form.value.url = "";
    form.value.provider = "github";

    // Redirect to dashboard after a short delay
    setTimeout(() => {
      router.push("/");
    }, 2000);
  } catch (err: any) {
    error.value = err.message || "Failed to connect repository";
  } finally {
    loading.value = false;
  }
}
</script>
