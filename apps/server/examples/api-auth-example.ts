#!/usr/bin/env node

/**
 * Example script demonstrating how to interact with the authenticated API
 * Make sure to set the SIGNING_SECRET environment variable
 */

const API_BASE = process.env.API_BASE || 'http://localhost:3000';
const SIGNING_SECRET = process.env.SIGNING_SECRET;

if (!SIGNING_SECRET) {
  console.error('❌ SIGNING_SECRET environment variable is required');
  process.exit(1);
}

// Helper function to make authenticated API calls
async function apiCall(
  endpoint: string,
  options: RequestInit = {}
): Promise<any> {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    Authorization: `Bearer ${SIGNING_SECRET}`,
    'Content-Type': 'application/json',
    ...options.headers,
  };

  console.log(`🔄 ${options.method || 'GET'} ${endpoint}`);

  try {
    const response = await fetch(url, { ...options, headers });
    const data = await response.json();

    if (!response.ok) {
      console.error(`❌ ${response.status} ${response.statusText}:`, data);
      return null;
    }

    console.log(`✅ ${response.status}:`, data);
    return data;
  } catch (error) {
    console.error(`❌ Request failed:`, error);
    return null;
  }
}

// Helper function for public endpoints (no auth)
async function publicCall(
  endpoint: string,
  options: RequestInit = {}
): Promise<any> {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  console.log(`🔄 ${options.method || 'GET'} ${endpoint} (public)`);

  try {
    const response = await fetch(url, { ...options, headers });
    const data = await response.json();

    console.log(`✅ ${response.status}:`, data);
    return data;
  } catch (error) {
    console.error(`❌ Request failed:`, error);
    return null;
  }
}

async function main(): Promise<void> {
  console.log('🚀 AI Refactor Agent API Example\n');

  // Test public health endpoint (should work without auth)
  console.log('--- Testing Public Endpoints ---');
  await publicCall('/api/health');

  console.log('\n--- Testing Protected Endpoints ---');

  // Test protected API overview
  await apiCall('/api');

  // Test repository listing
  await apiCall('/api/repos');

  // Example: Connect a repository (uncomment to test)
  /*
  await apiCall('/api/repos/connect', {
    method: 'POST',
    body: JSON.stringify({
      url: 'https://github.com/user/example-repo',
      provider: 'github'
    })
  });
  */

  console.log('\n--- Testing Unauthorized Access ---');

  // Test without auth (should fail)
  const response = await fetch(`${API_BASE}/api/repos`);
  const data = await response.json();
  console.log(`❌ ${response.status} (expected):`, data);
}

// Run the example
if (require.main === module) {
  main().catch(console.error);
}

export { apiCall, publicCall };
