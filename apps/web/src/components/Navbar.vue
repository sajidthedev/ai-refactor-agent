<template>
  <nav class="bg-white shadow-sm border-b border-gray-200">
    <div class="container mx-auto px-4">
      <div class="flex items-center justify-between h-16">
        <!-- Logo and brand -->
        <div class="flex items-center space-x-4">
          <RouterLink to="/" class="flex items-center space-x-2">
            <div
              class="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center"
            >
              <svg
                class="w-5 h-5 text-white"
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
            </div>
            <span class="text-xl font-bold text-gray-900">
              AI Refactor Agent
            </span>
          </RouterLink>
        </div>

        <!-- Navigation links -->
        <div class="hidden md:flex items-center space-x-6">
          <RouterLink
            to="/"
            class="nav-link"
            :class="{ 'nav-link-active': $route.name === 'Dashboard' }"
          >
            Dashboard
          </RouterLink>
          <RouterLink
            to="/analyses"
            class="nav-link"
            :class="{ 'nav-link-active': $route.name === 'Analyses' }"
          >
            Analyses
          </RouterLink>
          <RouterLink to="/repos/connect" class="btn btn-primary">
            Connect Repository
          </RouterLink>
        </div>

        <!-- Mobile menu button -->
        <div class="md:hidden">
          <button
            @click="mobileMenuOpen = !mobileMenuOpen"
            class="p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100"
          >
            <svg
              class="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                :d="
                  mobileMenuOpen
                    ? 'M6 18L18 6M6 6l12 12'
                    : 'M4 6h16M4 12h16M4 18h16'
                "
              />
            </svg>
          </button>
        </div>
      </div>

      <!-- Mobile menu -->
      <div
        v-if="mobileMenuOpen"
        class="md:hidden py-4 border-t border-gray-200"
      >
        <div class="space-y-2">
          <RouterLink
            to="/"
            class="block px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
            @click="mobileMenuOpen = false"
          >
            Dashboard
          </RouterLink>
          <RouterLink
            to="/analyses"
            class="block px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md"
            @click="mobileMenuOpen = false"
          >
            Analyses
          </RouterLink>
          <RouterLink
            to="/repos/connect"
            class="block px-4 py-2 text-primary-600 font-medium"
            @click="mobileMenuOpen = false"
          >
            Connect Repository
          </RouterLink>
        </div>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { RouterLink } from "vue-router";

const mobileMenuOpen = ref(false);
</script>

<style scoped>
.nav-link {
  @apply text-gray-600 hover:text-gray-900 font-medium transition-colors;
}

.nav-link-active {
  @apply text-primary-600;
}
</style>
