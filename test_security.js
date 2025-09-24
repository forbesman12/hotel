#!/usr/bin/env node

const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');

const BASE_URL = 'http://localhost:4001';
const JWT_SECRET = 'secure_jwt_secret_key_for_development_change_in_production';

// Colors for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// Generate a test JWT token
function generateTestToken(email = 'test@example.com') {
  return jwt.sign(
    { 
      email: email,
      id: 'test_user_id',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (60 * 60) // 1 hour
    },
    JWT_SECRET
  );
}

// Create test files
function createTestFiles() {
  const testDir = path.join(__dirname, 'test_files');
  
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }
  
  // Create a valid JPEG test file (minimal JPEG header)
  const jpegHeader = Buffer.from([
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
    0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xFF, 0xDB, 0x00, 0x43
  ]);
  const jpegData = Buffer.concat([jpegHeader, Buffer.alloc(1000, 0x80)]); // Add some data
  fs.writeFileSync(path.join(testDir, 'test_receipt.jpg'), jpegData);
  
  // Create a malicious file (fake executable)
  const maliciousData = Buffer.from([0x4D, 0x5A]); // PE header
  fs.writeFileSync(path.join(testDir, 'malicious.jpg'), maliciousData);
  
  // Create oversized file
  const oversizedData = Buffer.alloc(6 * 1024 * 1024, 0x80); // 6MB
  fs.writeFileSync(path.join(testDir, 'oversized.jpg'), oversizedData);
  
  log('✅ Test files created', 'green');
  return testDir;
}

// Test cases
const tests = [
  {
    name: 'Health Check',
    test: async () => {
      const response = await axios.get(`${BASE_URL}/health`);
      return response.status === 200 && response.data.status === 'OK';
    }
  },
  {
    name: 'API Status',
    test: async () => {
      const response = await axios.get(`${BASE_URL}/`);
      return response.status === 200 && response.data.message.includes('Hotel Booking API');
    }
  },
  {
    name: 'Notification Status',
    test: async () => {
      const response = await axios.get(`${BASE_URL}/notifications/status`);
      return response.status === 200 && response.data.success === true;
    }
  },
  {
    name: 'Authentication Required - No Token',
    test: async () => {
      try {
        await axios.post(`${BASE_URL}/api/payments/proof/test_booking_id`);
        return false; // Should not reach here
      } catch (error) {
        return error.response?.status === 401 && 
               error.response?.data?.message === 'Access token required';
      }
    }
  },
  {
    name: 'Authentication Required - Invalid Token',
    test: async () => {
      try {
        await axios.post(`${BASE_URL}/api/payments/proof/test_booking_id`, {}, {
          headers: { 'Authorization': 'Bearer invalid_token' }
        });
        return false; // Should not reach here
      } catch (error) {
        return error.response?.status === 403 && 
               error.response?.data?.message === 'Invalid token';
      }
    }
  },
  {
    name: 'Rate Limiting Test',
    test: async () => {
      let rateLimited = false;
      
      // Make 6 requests quickly to trigger rate limit
      for (let i = 0; i < 6; i++) {
        try {
          await axios.post(`${BASE_URL}/api/payments/proof/test_booking_${i}`);
        } catch (error) {
          if (error.response?.status === 429) {
            rateLimited = true;
            break;
          }
        }
      }
      return rateLimited;
    }
  },
  {
    name: 'Security Headers Present',
    test: async () => {
      const response = await axios.get(`${BASE_URL}/health`);
      const headers = response.headers;
      
      return headers['x-content-type-options'] === 'nosniff' &&
             headers['x-frame-options'] === 'DENY' &&
             headers['strict-transport-security'] &&
             headers['content-security-policy'];
    }
  },
  {
    name: 'CORS Configuration',
    test: async () => {
      const response = await axios.get(`${BASE_URL}/health`);
      return response.headers['access-control-allow-origin'] === 'http://localhost:3000';
    }
  }
];

// Run tests
async function runTests() {
  log('🧪 Starting Backend Security Tests', 'blue');
  log('=====================================', 'blue');
  
  // Create test files
  const testDir = createTestFiles();
  
  let passed = 0;
  let failed = 0;
  
  for (const test of tests) {
    try {
      log(`Testing: ${test.name}`, 'yellow');
      const result = await test.test();
      
      if (result) {
        log(`✅ PASS: ${test.name}`, 'green');
        passed++;
      } else {
        log(`❌ FAIL: ${test.name}`, 'red');
        failed++;
      }
    } catch (error) {
      log(`❌ ERROR: ${test.name} - ${error.message}`, 'red');
      failed++;
    }
  }
  
  log('\n=====================================', 'blue');
  log(`Test Results: ${passed} passed, ${failed} failed`, passed === tests.length ? 'green' : 'yellow');
  
  if (passed === tests.length) {
    log('🎉 All security tests passed!', 'green');
  } else {
    log('⚠️  Some tests failed. Please review the implementation.', 'yellow');
  }
  
  // Cleanup
  try {
    fs.rmSync(testDir, { recursive: true, force: true });
    log('🧹 Test files cleaned up', 'blue');
  } catch (error) {
    log(`Warning: Could not clean up test files: ${error.message}`, 'yellow');
  }
}

// Check if axios is available
try {
  require('axios');
  runTests();
} catch (error) {
  log('❌ axios is required for testing. Install it with: npm install axios', 'red');
  log('🔧 Running basic curl tests instead...', 'yellow');
  
  // Fallback to basic tests
  console.log('\\n🧪 Basic Backend Tests:');
  console.log('1. Health check: curl http://localhost:4001/health');
  console.log('2. API status: curl http://localhost:4001/');
  console.log('3. Auth test: curl -X POST http://localhost:4001/api/payments/proof/test');
  console.log('4. Notifications: curl http://localhost:4001/notifications/status');
}
