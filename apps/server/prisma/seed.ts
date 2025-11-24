import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database with demo data...');

  // Clean existing data (optional - remove in production)
  await prisma.docArtifact.deleteMany();
  await prisma.suggestion.deleteMany();
  await prisma.analysis.deleteMany();
  await prisma.repository.deleteMany();

  // Create sample repositories
  const repositories = await Promise.all([
    prisma.repository.create({
      data: {
        provider: 'github',
        externalId: '123456789',
        name: 'demo-org/react-dashboard',
        defaultBranch: 'main',
        installationId: '12345',
        accessToken: 'ghp_demo_token_12345',
      },
    }),
    prisma.repository.create({
      data: {
        provider: 'gitlab',
        externalId: '987654321',
        name: 'demo-team/api-service',
        defaultBranch: 'main',
        installationId: null,
        accessToken: 'glpat_demo_token_67890',
      },
    }),
    prisma.repository.create({
      data: {
        provider: 'github',
        externalId: '555666777',
        name: 'opensource/vue-components',
        defaultBranch: 'develop',
        installationId: '54321',
        accessToken: 'ghp_demo_token_54321',
      },
    }),
  ]);

  console.log(`✅ Created ${repositories.length} repositories`);

  // Create sample analyses with different statuses
  const analyses = await Promise.all([
    // Completed analysis for React Dashboard
    prisma.analysis.create({
      data: {
        repositoryId: repositories[0].id,
        commitSha: 'abc123def456789012345678901234567890abcd',
        status: 'completed',
        summary:
          'Analysis completed successfully. Found 8 improvement suggestions across 5 files. Generated documentation for 3 components.',
      },
    }),
    // Running analysis for API Service
    prisma.analysis.create({
      data: {
        repositoryId: repositories[1].id,
        commitSha: 'def456789012345678901234567890abcdef123',
        status: 'running',
        summary: null,
      },
    }),
    // Failed analysis for Vue Components
    prisma.analysis.create({
      data: {
        repositoryId: repositories[2].id,
        commitSha: 'ghi789012345678901234567890abcdef456789',
        status: 'failed',
        summary: 'Analysis failed due to TypeScript compilation errors.',
      },
    }),
    // Recent completed analysis for React Dashboard
    prisma.analysis.create({
      data: {
        repositoryId: repositories[0].id,
        commitSha: 'jkl901234567890123456789abcdef78901234',
        status: 'completed',
        summary:
          'Follow-up analysis after recent refactoring. Code quality improved significantly with 2 minor suggestions remaining.',
      },
    }),
  ]);

  console.log(`✅ Created ${analyses.length} analyses`);

  // Create suggestions for the completed analyses
  const suggestions = await Promise.all([
    // Suggestions for first React Dashboard analysis
    prisma.suggestion.create({
      data: {
        analysisId: analyses[0].id,
        filePath: 'src/components/UserProfile.tsx',
        startLine: 15,
        endLine: 42,
        kind: 'refactor',
        title: 'Extract custom hook for user data fetching',
        description:
          'The component is handling data fetching logic that could be extracted into a reusable custom hook. This would improve separation of concerns and make the component easier to test.',
        diff: `@@ -15,28 +15,8 @@ export const UserProfile: React.FC<UserProfileProps> = ({ userId }) => {
-  const [user, setUser] = useState<User | null>(null);
-  const [loading, setLoading] = useState(true);
-  const [error, setError] = useState<string | null>(null);
-
-  useEffect(() => {
-    const fetchUser = async () => {
-      try {
-        setLoading(true);
-        const response = await userService.getUser(userId);
-        setUser(response.data);
-      } catch (err) {
-        setError(err instanceof Error ? err.message : 'Unknown error');
-      } finally {
-        setLoading(false);
-      }
-    };
-
-    fetchUser();
-  }, [userId]);
+  const { user, loading, error } = useUser(userId);

   if (loading) return <LoadingSpinner />;
   if (error) return <ErrorMessage message={error} />;`,
        severity: 'info',
      },
    }),
    prisma.suggestion.create({
      data: {
        analysisId: analyses[0].id,
        filePath: 'src/utils/api.ts',
        startLine: 8,
        endLine: 25,
        kind: 'refactor',
        title: 'Add proper error handling and retry logic',
        description:
          'The API utility functions lack proper error handling and retry mechanisms. Adding exponential backoff retry logic would improve reliability.',
        diff: `@@ -8,17 +8,35 @@ class ApiClient {
-  async request<T>(endpoint: string, options?: RequestInit): Promise<T> {
-    const response = await fetch(\`\${this.baseURL}\${endpoint}\`, {
-      ...this.defaultOptions,
-      ...options,
-    });
-
-    if (!response.ok) {
-      throw new Error(\`HTTP error! status: \${response.status}\`);
-    }
-
-    return response.json();
-  }
+  async request<T>(
+    endpoint: string,
+    options?: RequestInit,
+    retries = 3
+  ): Promise<T> {
+    for (let attempt = 0; attempt <= retries; attempt++) {
+      try {
+        const response = await fetch(\`\${this.baseURL}\${endpoint}\`, {
+          ...this.defaultOptions,
+          ...options,
+        });
+
+        if (!response.ok) {
+          throw new ApiError(\`HTTP error! status: \${response.status}\`, response.status);
+        }
+
+        return response.json();
+      } catch (error) {
+        if (attempt === retries || !this.isRetryableError(error)) {
+          throw error;
+        }
+
+        const delay = Math.pow(2, attempt) * 1000;
+        await new Promise(resolve => setTimeout(resolve, delay));
+      }
+    }
+
+    throw new Error('Max retries reached');
+  }`,
        severity: 'warn',
      },
    }),
    prisma.suggestion.create({
      data: {
        analysisId: analyses[0].id,
        filePath: 'src/components/DataTable.tsx',
        startLine: 67,
        endLine: 89,
        kind: 'refactor',
        title: 'Optimize rendering with React.memo and useMemo',
        description:
          'The DataTable component re-renders unnecessarily when parent props change. Using React.memo and useMemo for expensive calculations would improve performance.',
        diff: `@@ -67,22 +67,26 @@ interface DataTableProps<T> {
-export const DataTable = <T extends Record<string, any>>({
+export const DataTable = React.memo(<T extends Record<string, any>>({
   data,
   columns,
   onSort,
   sortConfig,
-}: DataTableProps<T>) => {
-  const sortedData = data.sort((a, b) => {
-    if (!sortConfig) return 0;
-
-    const aValue = a[sortConfig.key];
-    const bValue = b[sortConfig.key];
-
-    if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
-    if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
-    return 0;
-  });
+}: DataTableProps<T>) => {
+  const sortedData = useMemo(() => {
+    return data.sort((a, b) => {
+      if (!sortConfig) return 0;
+
+      const aValue = a[sortConfig.key];
+      const bValue = b[sortConfig.key];
+
+      if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
+      if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
+      return 0;
+    });
+  }, [data, sortConfig]);`,
        severity: 'info',
      },
    }),
    prisma.suggestion.create({
      data: {
        analysisId: analyses[0].id,
        filePath: 'src/hooks/useLocalStorage.ts',
        startLine: 1,
        endLine: 30,
        kind: 'docs',
        title: 'Add comprehensive JSDoc documentation',
        description:
          'The custom hook lacks proper documentation. Adding JSDoc comments would help other developers understand its usage and behavior.',
        diff: `@@ -1,3 +1,20 @@
+/**
+ * Custom hook for managing localStorage state with automatic serialization
+ *
+ * @template T - The type of the stored value
+ * @param key - The localStorage key to use
+ * @param initialValue - The initial value if no stored value exists
+ * @returns A tuple containing the current value and a setter function
+ *
+ * @example
+ * \`\`\`typescript
+ * const [user, setUser] = useLocalStorage<User>('user', null);
+ * const [theme, setTheme] = useLocalStorage('theme', 'light');
+ * \`\`\`
+ *
+ * @throws Will throw an error if JSON parsing fails for stored values
+ */
 export function useLocalStorage<T>(
   key: string,
   initialValue: T`,
        severity: 'info',
      },
    }),
    prisma.suggestion.create({
      data: {
        analysisId: analyses[0].id,
        filePath: 'src/components/SearchInput.tsx',
        startLine: 45,
        endLine: 52,
        kind: 'refactor',
        title: 'Implement debouncing for search input',
        description:
          'The search input triggers API calls on every keystroke, which could overwhelm the server. Implementing debouncing would improve performance and user experience.',
        diff: `@@ -45,7 +45,12 @@ export const SearchInput: React.FC<SearchInputProps> = ({
-  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
-    const newValue = event.target.value;
-    setValue(newValue);
-    onSearch(newValue);
-  };
+  const debouncedSearch = useMemo(
+    () => debounce((value: string) => onSearch(value), 300),
+    [onSearch]
+  );
+
+  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
+    const newValue = event.target.value;
+    setValue(newValue);
+    debouncedSearch(newValue);
+  };`,
        severity: 'warn',
      },
    }),
    // Suggestions for recent React Dashboard analysis
    prisma.suggestion.create({
      data: {
        analysisId: analyses[3].id,
        filePath: 'src/components/Chart.tsx',
        startLine: 23,
        endLine: 28,
        kind: 'refactor',
        title: 'Add loading state for chart data',
        description:
          'The chart component should show a loading indicator while data is being fetched to improve user experience.',
        diff: `@@ -23,5 +23,9 @@ export const Chart: React.FC<ChartProps> = ({ data, type = 'line' }) => {
+  if (loading) {
+    return <ChartSkeleton />;
+  }
+
   return (
     <ResponsiveContainer width="100%" height={400}>`,
        severity: 'info',
      },
    }),
    prisma.suggestion.create({
      data: {
        analysisId: analyses[3].id,
        filePath: 'src/utils/validation.ts',
        startLine: 12,
        endLine: 18,
        kind: 'refactor',
        title: 'Use Zod schema for better type safety',
        description:
          'Replace manual validation with Zod schemas for better type safety and more robust validation logic.',
        diff: `@@ -12,6 +12,15 @@ interface ValidationResult {
-export function validateEmail(email: string): ValidationResult {
-  const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
-  return {
-    isValid: emailRegex.test(email),
-    errors: emailRegex.test(email) ? [] : ['Invalid email format']
-  };
-}
+import { z } from 'zod';
+
+const EmailSchema = z.string().email('Invalid email format');
+
+export function validateEmail(email: string): ValidationResult {
+  try {
+    EmailSchema.parse(email);
+    return { isValid: true, errors: [] };
+  } catch (error) {
+    return {
+      isValid: false,
+      errors: error.errors.map(e => e.message)
+    };
+  }
+}`,
        severity: 'info',
      },
    }),
  ]);

  console.log(`✅ Created ${suggestions.length} suggestions`);

  // Create documentation artifacts
  const docArtifacts = await Promise.all([
    prisma.docArtifact.create({
      data: {
        analysisId: analyses[0].id,
        filePath: 'src/components/UserProfile.tsx',
        format: 'jsdoc',
        content: `/**
 * UserProfile Component
 *
 * A React component that displays user profile information including avatar,
 * personal details, and activity status. Supports both light and dark themes.
 *
 * @component
 * @example
 * return (
 *   <UserProfile
 *     userId="12345"
 *     theme="dark"
 *     onEdit={handleUserEdit}
 *   />
 * );
 *
 * @param {string} userId - The unique identifier for the user
 * @param {'light' | 'dark'} [theme='light'] - The theme variant to apply
 * @param {function} [onEdit] - Callback function when edit button is clicked
 * @param {boolean} [showActivity=true] - Whether to display user activity status
 * @param {UserProfileProps['size']} [size='medium'] - Size variant of the profile
 *
 * @returns {JSX.Element} The rendered UserProfile component
 *
 * @throws {Error} When userId is not provided or invalid
 * @throws {ApiError} When user data cannot be fetched
 *
 * @since 1.0.0
 * @version 1.2.0
 *
 * @see {@link useUser} - Custom hook for user data fetching
 * @see {@link UserAvatar} - Related avatar component
 */`,
      },
    }),
    prisma.docArtifact.create({
      data: {
        analysisId: analyses[0].id,
        filePath: 'src/hooks/useUser.ts',
        format: 'jsdoc',
        content: `/**
 * useUser Hook
 *
 * Custom React hook for fetching and managing user data with automatic
 * caching, error handling, and loading states.
 *
 * @hook
 * @example
 * const { user, loading, error, refetch } = useUser('user123');
 *
 * if (loading) return <Spinner />;
 * if (error) return <ErrorMessage error={error} />;
 *
 * return <div>{user.name}</div>;
 *
 * @param {string} userId - The unique identifier for the user to fetch
 * @param {UseUserOptions} [options] - Configuration options for the hook
 * @param {boolean} [options.enabled=true] - Whether to automatically fetch user data
 * @param {number} [options.staleTime=300000] - Time in ms before data is considered stale
 * @param {boolean} [options.refetchOnWindowFocus=false] - Refetch when window gains focus
 *
 * @returns {UseUserReturn} Object containing user data and hook state
 * @returns {User | null} returns.user - The user data object or null if not loaded
 * @returns {boolean} returns.loading - Whether the request is currently loading
 * @returns {Error | null} returns.error - Any error that occurred during fetching
 * @returns {function} returns.refetch - Function to manually refetch user data
 * @returns {function} returns.invalidate - Function to invalidate cached data
 *
 * @throws {TypeError} When userId is not a string
 * @throws {ValidationError} When userId format is invalid
 *
 * @since 1.1.0
 * @version 1.3.2
 *
 * @see {@link userService} - Service layer for user API calls
 * @see {@link useQuery} - Underlying query hook implementation
 */`,
      },
    }),
    prisma.docArtifact.create({
      data: {
        analysisId: analyses[0].id,
        filePath: 'src/utils/api.ts',
        format: 'markdown',
        content: `# API Utility Documentation

## Overview

The API utility module provides a centralized, type-safe way to interact with backend services. It includes automatic retry logic, error handling, and request/response transformation.

## Classes

### ApiClient

Main class for handling HTTP requests with built-in retry logic and error handling.

#### Constructor

\`\`\`typescript
new ApiClient(baseURL: string, options?: ApiClientOptions)
\`\`\`

#### Methods

##### request<T>(endpoint, options?, retries?)

Makes an HTTP request with automatic retry logic.

**Parameters:**
- \`endpoint\` (string): API endpoint path
- \`options\` (RequestInit, optional): Fetch options
- \`retries\` (number, optional): Number of retry attempts (default: 3)

**Returns:** Promise<T> - Typed response data

**Example:**
\`\`\`typescript
const client = new ApiClient('https://api.example.com');
const user = await client.request<User>('/users/123');
\`\`\`

## Error Handling

The module includes custom error types:

- \`ApiError\`: HTTP-related errors with status codes
- \`NetworkError\`: Network connectivity issues
- \`ValidationError\`: Request validation failures

## Configuration

### Default Options

\`\`\`typescript
{
  timeout: 10000,
  retries: 3,
  retryDelay: 1000,
  headers: {
    'Content-Type': 'application/json'
  }
}
\`\`\`

### Environment Variables

- \`API_BASE_URL\`: Base URL for API requests
- \`API_TIMEOUT\`: Request timeout in milliseconds
- \`API_RETRY_COUNT\`: Number of retry attempts

## Best Practices

1. Always specify generic types for requests
2. Handle errors appropriately in components
3. Use environment-specific base URLs
4. Implement proper loading states in UI

## Migration Guide

### From v1.x to v2.x

The main breaking change is the error handling mechanism:

\`\`\`typescript
// Before (v1.x)
try {
  const data = await api.get('/users');
} catch (error) {
  console.log(error.message);
}

// After (v2.x)
try {
  const data = await api.request('/users');
} catch (error) {
  if (error instanceof ApiError) {
    console.log(\`HTTP \${error.status}: \${error.message}\`);
  }
}
\`\`\``,
      },
    }),
    prisma.docArtifact.create({
      data: {
        analysisId: analyses[3].id,
        filePath: 'src/components/Chart.tsx',
        format: 'jsdoc',
        content: `/**
 * Chart Component
 *
 * A flexible, responsive chart component built with Recharts that supports
 * multiple chart types including line, bar, area, and pie charts.
 *
 * @component
 * @example
 * const chartData = [
 *   { name: 'Jan', value: 400 },
 *   { name: 'Feb', value: 300 },
 *   { name: 'Mar', value: 600 }
 * ];
 *
 * return (
 *   <Chart
 *     data={chartData}
 *     type="line"
 *     height={400}
 *     showGrid={true}
 *   />
 * );
 *
 * @param {ChartData[]} data - Array of data points for the chart
 * @param {'line' | 'bar' | 'area' | 'pie'} [type='line'] - Type of chart to render
 * @param {number} [height=400] - Height of the chart in pixels
 * @param {number} [width] - Width of the chart (defaults to 100%)
 * @param {boolean} [showGrid=true] - Whether to display grid lines
 * @param {boolean} [showTooltip=true] - Whether to show tooltip on hover
 * @param {boolean} [showLegend=false] - Whether to display chart legend
 * @param {string} [color='#8884d8'] - Primary color for chart elements
 * @param {boolean} [loading=false] - Whether chart is in loading state
 *
 * @returns {JSX.Element} The rendered Chart component
 *
 * @throws {Error} When data array is empty or invalid
 * @throws {TypeError} When data points don't match expected format
 *
 * @since 2.0.0
 * @version 2.1.4
 *
 * @see {@link https://recharts.org/} - Recharts documentation
 * @see {@link ChartSkeleton} - Loading skeleton component
 */`,
      },
    }),
  ]);

  console.log(`✅ Created ${docArtifacts.length} documentation artifacts`);

  // Summary
  console.log('\n🎉 Database seeding completed successfully!');
  console.log('\n📊 Summary:');
  console.log(`   Repositories: ${repositories.length}`);
  console.log(`   Analyses: ${analyses.length}`);
  console.log(`   Suggestions: ${suggestions.length}`);
  console.log(`   Doc Artifacts: ${docArtifacts.length}`);

  console.log('\n🔍 Sample data includes:');
  console.log('   • 3 repositories (GitHub & GitLab)');
  console.log('   • 4 analyses with different statuses');
  console.log('   • 7 refactoring suggestions');
  console.log('   • 4 documentation artifacts');
  console.log('   • Mix of severity levels and file types');

  console.log('\n🎯 Perfect for UI demonstration and testing!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
