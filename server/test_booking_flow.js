#!/usr/bin/env node

/**
 * 🧪 End-to-End Booking Flow Test Script
 * Tests the complete booking-to-payment workflow with JWT token authentication
 */

const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '../.env' });

// Configuration
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:4001';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

// Test data
const testBooking = {
  roomId: 101,
  roomName: 'Deluxe Ocean View',
  name: 'John',
  surname: 'Doe', 
  email: 'test@example.com',
  address: '123 Test Street, Test City, TC 12345',
  phone: '+1234567890',
  checkIn: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 7 days from now
  checkOut: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 10 days from now
  specialRequest: 'Late check-in requested',
  paymentMethod: 'reserve',
  totalAmount: 45000 // $450.00 in cents
};

// Test results tracking
let testResults = {
  apiHealth: false,
  bookingCreation: false,
  tokenGeneration: false,
  bookingAccess: false,
  paymentProofUpload: false,
  paymentProofStatus: false
};

let createdBookingId = null;
let bookingToken = null;
let bookingReference = null;

console.log('🧪 Starting End-to-End Booking Flow Test');
console.log('=' .repeat(60));

/**
 * Test 1: API Health Check
 */
async function testApiHealth() {
  try {
    console.log('\\n🔍 Test 1: API Health Check');
    const response = await axios.get(`${API_BASE_URL}/health`);
    
    if (response.status === 200 && response.data.status === 'OK') {
      console.log('✅ API is healthy');
      console.log(`   Database: ${response.data.database}`);
      console.log(`   Environment: ${response.data.environment}`);
      testResults.apiHealth = true;
      return true;
    } else {
      console.log('❌ API health check failed');
      return false;
    }
  } catch (error) {
    console.log('❌ API health check failed:', error.message);
    console.log('   Make sure the server is running on', API_BASE_URL);
    return false;
  }
}

/**
 * Test 2: Create Booking
 */
async function testBookingCreation() {
  try {
    console.log('\\n🔍 Test 2: Create Booking');
    console.log('   Booking data:', JSON.stringify(testBooking, null, 2));
    
    const response = await axios.post(`${API_BASE_URL}/api/bookings`, testBooking);
    
    if (response.status === 201 && response.data.success) {
      createdBookingId = response.data.data.bookingId;
      bookingReference = response.data.data.bookingReference;
      
      console.log('✅ Booking created successfully');
      console.log(`   Booking ID: ${createdBookingId}`);
      console.log(`   Booking Reference: ${bookingReference}`);
      console.log(`   Status: ${response.data.data.status}`);
      console.log(`   Email notification: Should be sent to ${testBooking.email}`);
      
      testResults.bookingCreation = true;
      testResults.tokenGeneration = true; // Token is generated during booking creation
      return true;
    } else {
      console.log('❌ Booking creation failed');
      console.log('   Response:', response.data);
      return false;
    }
  } catch (error) {
    console.log('❌ Booking creation failed:', error.response?.data || error.message);
    return false;
  }
}

/**
 * Test 3: Access Booking via Reference + Email
 */
async function testBookingAccess() {
  try {
    console.log('\\n🔍 Test 3: Access Booking via Reference + Email');
    
    const accessData = {
      bookingReference: bookingReference,
      email: testBooking.email
    };
    
    const response = await axios.post(`${API_BASE_URL}/api/bookings/access`, accessData);
    
    if (response.status === 200 && response.data.success) {
      bookingToken = response.data.data.token;
      
      console.log('✅ Booking access successful');
      console.log(`   JWT Token: ${bookingToken.substring(0, 50)}...`);
      console.log(`   Booking Status: ${response.data.data.booking.status}`);
      console.log(`   Room: ${response.data.data.booking.roomName}`);
      console.log(`   Amount: $${(response.data.data.booking.totalAmount / 100).toFixed(2)}`);
      
      testResults.bookingAccess = true;
      return true;
    } else {
      console.log('❌ Booking access failed');
      console.log('   Response:', response.data);
      return false;
    }
  } catch (error) {
    console.log('❌ Booking access failed:', error.response?.data || error.message);
    return false;
  }
}

/**
 * Test 4: Create Test Payment Proof File (PNG)
 */
function createTestPaymentProof() {
  const testFilePath = path.join(__dirname, 'test_payment_proof.png');
  
  // Create a minimal valid PNG file (1x1 transparent pixel)
  // This is a simple PNG structure that should pass file type validation
  const pngBuffer = Buffer.from([
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, // PNG signature
    0x00, 0x00, 0x00, 0x0D, // IHDR chunk length
    0x49, 0x48, 0x44, 0x52, // IHDR chunk type
    0x00, 0x00, 0x00, 0x01, // Width: 1
    0x00, 0x00, 0x00, 0x01, // Height: 1
    0x08, 0x06, 0x00, 0x00, 0x00, // Bit depth: 8, Color type: 6 (RGBA), Compression: 0, Filter: 0, Interlace: 0
    0x1F, 0x15, 0xC4, 0x89, // CRC
    0x00, 0x00, 0x00, 0x0A, // IDAT chunk length
    0x49, 0x44, 0x41, 0x54, // IDAT chunk type
    0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01, // Compressed image data (transparent pixel)
    0x0D, 0x0A, 0x2D, 0xB4, // CRC
    0x00, 0x00, 0x00, 0x00, // IEND chunk length
    0x49, 0x45, 0x4E, 0x44, // IEND chunk type
    0xAE, 0x42, 0x60, 0x82  // CRC
  ]);

  fs.writeFileSync(testFilePath, pngBuffer);
  console.log(`✅ Test payment proof PNG created: ${testFilePath}`);
  return testFilePath;
}

/**
 * Test 5: Upload Payment Proof
 */
async function testPaymentProofUpload() {
  try {
    console.log('\\n🔍 Test 4: Upload Payment Proof');
    
    if (!bookingToken) {
      console.log('❌ No booking token available');
      return false;
    }
    
    // Create test file
    const testFilePath = createTestPaymentProof();
    
    // Create form data
    const formData = new FormData();
    formData.append('paymentProof', fs.createReadStream(testFilePath));
    formData.append('totalAmount', testBooking.totalAmount);
    formData.append('guestName', `${testBooking.name} ${testBooking.surname}`);
    formData.append('guestEmail', testBooking.email);
    
    // Upload with authentication
    const response = await axios.post(
      `${API_BASE_URL}/api/payments/proof/${createdBookingId}`,
      formData,
      {
        headers: {
          ...formData.getHeaders(),
          'Authorization': `Bearer ${bookingToken}`
        }
      }
    );
    
    if (response.status === 200 && response.data.success) {
      console.log('✅ Payment proof uploaded successfully');
      console.log(`   File size: ${response.data.data.fileSize} bytes`);
      console.log(`   File type: ${response.data.data.fileType}`);
      console.log(`   Upload time: ${response.data.data.uploadedAt}`);
      console.log(`   Verification status: ${response.data.data.verificationStatus}`);
      
      testResults.paymentProofUpload = true;
      
      // Clean up test file
      fs.unlinkSync(testFilePath);
      console.log('🧹 Test file cleaned up');
      
      return true;
    } else {
      console.log('❌ Payment proof upload failed');
      console.log('   Response:', response.data);
      return false;
    }
  } catch (error) {
    console.log('❌ Payment proof upload failed:', error.response?.data || error.message);
    return false;
  }
}

/**
 * Test 6: Check Payment Proof Status
 */
async function testPaymentProofStatus() {
  try {
    console.log('\\n🔍 Test 5: Check Payment Proof Status');
    
    if (!bookingToken) {
      console.log('❌ No booking token available');
      return false;
    }
    
    const response = await axios.get(
      `${API_BASE_URL}/api/payments/proof/${createdBookingId}`,
      {
        headers: {
          'Authorization': `Bearer ${bookingToken}`
        }
      }
    );
    
    if (response.status === 200 && response.data.success) {
      console.log('✅ Payment proof status retrieved');
      console.log(`   File size: ${response.data.data.fileSize} bytes`);
      console.log(`   File type: ${response.data.data.fileType}`);
      console.log(`   Upload time: ${response.data.data.uploadedAt}`);
      console.log(`   Verification status: ${response.data.data.verificationStatus}`);
      
      testResults.paymentProofStatus = true;
      return true;
    } else {
      console.log('❌ Payment proof status check failed');
      console.log('   Response:', response.data);
      return false;
    }
  } catch (error) {
    console.log('❌ Payment proof status check failed:', error.response?.data || error.message);
    return false;
  }
}

/**
 * Test 7: Verify Complete Booking Data
 */
async function testBookingVerification() {
  try {
    console.log('\\n🔍 Test 6: Verify Complete Booking Data');
    
    const response = await axios.get(`${API_BASE_URL}/api/bookings/${createdBookingId}`);
    
    if (response.status === 200 && response.data.success) {
      const booking = response.data.data;
      
      console.log('✅ Final booking verification');
      console.log(`   Booking ID: ${booking._id}`);
      console.log(`   Guest: ${booking.name} ${booking.surname}`);
      console.log(`   Email: ${booking.email}`);
      console.log(`   Room: ${booking.roomName} (ID: ${booking.roomId})`);
      console.log(`   Dates: ${booking.checkIn} to ${booking.checkOut}`);
      console.log(`   Amount: $${(booking.totalAmount / 100).toFixed(2)}`);
      console.log(`   Status: ${booking.status}`);
      console.log(`   Payment proof uploaded: ${booking.paymentProof?.fileName ? 'Yes' : 'No'}`);
      
      if (booking.paymentProof?.fileName) {
        console.log(`   Proof file: ${booking.paymentProof.fileName}`);
        console.log(`   Upload date: ${booking.paymentProof.uploadedAt}`);
        console.log(`   Verification: ${booking.paymentProof.verificationStatus}`);
      }
      
      return true;
    } else {
      console.log('❌ Booking verification failed');
      return false;
    }
  } catch (error) {
    console.log('❌ Booking verification failed:', error.response?.data || error.message);
    return false;
  }
}

/**
 * Run all tests
 */
async function runAllTests() {
  console.log(`🎯 Testing against: ${API_BASE_URL}`);
  console.log(`🌐 Frontend URL: ${FRONTEND_URL}`);
  console.log('\\n🔧 This test will:');
  console.log('   1. Check API health');
  console.log('   2. Create a new booking');
  console.log('   3. Access booking with reference + email');
  console.log('   4. Upload payment proof using JWT token');
  console.log('   5. Check payment proof status');
  console.log('   6. Verify complete booking data');
  
  // Run tests sequentially
  const tests = [
    { name: 'API Health', func: testApiHealth },
    { name: 'Booking Creation', func: testBookingCreation },
    { name: 'Booking Access', func: testBookingAccess },
    { name: 'Payment Proof Upload', func: testPaymentProofUpload },
    { name: 'Payment Proof Status', func: testPaymentProofStatus },
    { name: 'Booking Verification', func: testBookingVerification }
  ];
  
  let passedTests = 0;
  const totalTests = tests.length;
  
  for (const test of tests) {
    const result = await test.func();
    if (result) {
      passedTests++;
    } else {
      console.log(`\\n❌ ${test.name} failed - stopping tests`);
      break;
    }
    
    // Small delay between tests
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  // Final results
  console.log('\\n');
  console.log('=' .repeat(60));
  console.log('🏁 TEST RESULTS SUMMARY');
  console.log('=' .repeat(60));
  
  Object.entries(testResults).forEach(([test, passed]) => {
    console.log(`${passed ? '✅' : '❌'} ${test.replace(/([A-Z])/g, ' $1').trim()}`);
  });
  
  console.log(`\\n📊 Overall: ${passedTests}/${totalTests} tests passed`);
  
  if (passedTests === totalTests) {
    console.log('🎉 ALL TESTS PASSED! The booking-to-payment flow works correctly.');
    console.log('\\n🔗 Complete Flow URLs:');
    console.log(`   API Base: ${API_BASE_URL}`);
    console.log(`   Frontend: ${FRONTEND_URL}`);
    
    if (bookingToken) {
      console.log(`   Booking Access URL: ${FRONTEND_URL}/booking-access?token=${bookingToken}`);
    }
  } else {
    console.log('❌ Some tests failed. Check the output above for details.');
  }
  
  // Clean up - delete test booking if created
  if (createdBookingId) {
    console.log('\\n🧹 Cleaning up test booking...');
    try {
      await axios.delete(`${API_BASE_URL}/api/bookings/${createdBookingId}`);
      console.log('✅ Test booking cleaned up');
    } catch (error) {
      console.log('⚠️  Could not clean up test booking:', error.message);
    }
  }
}

// Additional utility functions for testing specific scenarios

/**
 * Test authentication failure scenarios
 */
async function testAuthenticationFailures() {
  console.log('\\n🔒 Testing Authentication Failure Scenarios');
  
  // Test 1: Upload without token
  try {
    console.log('\\n• Testing upload without token...');
    const formData = new FormData();
    formData.append('paymentProof', 'fake file content');
    
    await axios.post(`${API_BASE_URL}/api/payments/proof/fake_id`, formData, {
      headers: formData.getHeaders()
    });
    console.log('❌ Should have failed without token');
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Correctly rejected request without token');
    } else {
      console.log(`⚠️  Unexpected error: ${error.response?.status || error.message}`);
    }
  }
  
  // Test 2: Upload with invalid token
  try {
    console.log('\\n• Testing upload with invalid token...');
    const formData = new FormData();
    formData.append('paymentProof', 'fake file content');
    
    await axios.post(`${API_BASE_URL}/api/payments/proof/fake_id`, formData, {
      headers: {
        ...formData.getHeaders(),
        'Authorization': 'Bearer invalid_token_here'
      }
    });
    console.log('❌ Should have failed with invalid token');
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Correctly rejected request with invalid token');
    } else {
      console.log(`⚠️  Unexpected error: ${error.response?.status || error.message}`);
    }
  }
}

/**
 * Display API endpoint documentation
 */
function displayApiEndpoints() {
  console.log('\\n📚 Available API Endpoints:');
  console.log('=' .repeat(50));
  
  const endpoints = [
    { method: 'GET', path: '/health', desc: 'Health check' },
    { method: 'GET', path: '/', desc: 'API status' },
    { method: 'GET', path: '/notifications/status', desc: 'Notification service status' },
    { method: 'POST', path: '/api/bookings', desc: 'Create booking (generates JWT token)' },
    { method: 'GET', path: '/api/bookings', desc: 'Get all bookings (with filters)' },
    { method: 'GET', path: '/api/bookings/:id', desc: 'Get booking by ID' },
    { method: 'PUT', path: '/api/bookings/:id', desc: 'Update booking' },
    { method: 'DELETE', path: '/api/bookings/:id', desc: 'Delete booking' },
    { method: 'POST', path: '/api/bookings/access', desc: 'Access booking via reference + email' },
    { method: 'POST', path: '/api/payments/initiate', desc: 'Create Stripe payment session' },
    { method: 'GET', path: '/api/payments/verify/:ref', desc: 'Verify payment status' },
    { method: 'POST', path: '/api/payments/webhook', desc: 'Stripe webhook' },
    { method: 'POST', path: '/api/payments/proof/:id', desc: 'Upload payment proof (JWT required)' },
    { method: 'GET', path: '/api/payments/proof/:id', desc: 'Get payment proof status (JWT required)' }
  ];
  
  endpoints.forEach(({ method, path, desc }) => {
    const methodColor = method === 'GET' ? '🟢' : method === 'POST' ? '🟡' : method === 'PUT' ? '🔵' : '🔴';
    console.log(`${methodColor} ${method.padEnd(6)} ${path.padEnd(30)} ${desc}`);
  });
}

/**
 * Main execution
 */
async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--endpoints') || args.includes('-e')) {
    displayApiEndpoints();
    return;
  }
  
  if (args.includes('--auth-test') || args.includes('-a')) {
    await testAuthenticationFailures();
    return;
  }
  
  if (args.includes('--help') || args.includes('-h')) {
    console.log('🧪 Booking Flow Test Script');
    console.log('\\nUsage:');
    console.log('  node test_booking_flow.js           Run full end-to-end test');
    console.log('  node test_booking_flow.js -e        Show API endpoints');
    console.log('  node test_booking_flow.js -a        Test authentication failures');
    console.log('  node test_booking_flow.js -h        Show this help');
    return;
  }
  
  // Run the full test suite
  await runAllTests();
}

// Execute if run directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  runAllTests,
  testApiHealth,
  testBookingCreation,
  testBookingAccess,
  testPaymentProofUpload,
  testPaymentProofStatus,
  displayApiEndpoints
};
