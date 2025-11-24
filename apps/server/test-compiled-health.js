// Test the compiled health route
const express = require('express');
const healthRoutes = require('./dist/routes/health.js').default;

const app = express();

// Use the compiled health routes
app.use(healthRoutes);

// Test the health endpoint
const server = app.listen(3002, () => {
  console.log('🔧 Test server running on port 3002 with compiled routes');
  console.log('📊 Testing compiled health endpoint...');

  const http = require('http');

  const options = {
    hostname: 'localhost',
    port: 3002,
    path: '/health',
    method: 'GET',
  };

  const req = http.request(options, (res) => {
    let data = '';

    res.on('data', (chunk) => {
      data += chunk;
    });

    res.on('end', () => {
      try {
        const responseData = JSON.parse(data);
        console.log('✅ Compiled health endpoint response:', responseData);
        console.log(`✅ Status code: ${res.statusCode}`);

        if (responseData.ok === true && res.statusCode === 200) {
          console.log('✅ Compiled health route test PASSED');
          console.log('✅ Returns { ok: true } with 200 status code');
        } else {
          console.log('❌ Compiled health route test FAILED');
        }

        server.close();
        process.exit(0);
      } catch (error) {
        console.error('❌ Failed to parse response:', error);
        server.close();
        process.exit(1);
      }
    });
  });

  req.on('error', (error) => {
    console.error('❌ Compiled health endpoint test failed:', error);
    server.close();
    process.exit(1);
  });

  req.end();
});
