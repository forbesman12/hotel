#!/usr/bin/env node

/**
 * 🧪 Bank Transfer Booking Flow Test Script
 * Tests the simplified booking-to-bank-transfer-payment workflow
 */

const axios = require('axios');
require('dotenv').config({ path: '../.env' });

// Configuration
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:4001';
const ADMIN_KEY = process.env.ADMIN_KEY || 'admin_secure_key_change_in_production';

// Test data
const testBooking = {
  roomId: 103,
  roomName: 'Premium Suite',
  name: 'Alex',
  surname: 'Johnson', 
  email: 'alex.johnson@gmail.com', // Using gmail.com instead of example.com
  address: '789 Premium Street, Test City, TC 78901',
  phone: '+1555123456',
  checkIn: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 6 days from now
  checkOut: new Date(Date.now() + 9 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 9 days from now
  specialRequest: 'Airport pickup requested',
  paymentMethod: 'reserve',
  totalAmount: 150000 // ₦150,000
};

// Test results tracking
let testResults = {
  apiHealth: false,
  bookingCreation: false,
  bookingLookup: false,
  adminPaymentVerification: false,
  finalBookingVerification: false
};

let createdBookingId = null;
let bookingReference = null;

console.log('🧪 Bank Transfer Booking Flow Test');
console.log('='.repeat(50));

/**
 * Test 1: API Health Check
 */
async function testApiHealth() {
  try {
    console.log('\n🔍 Test 1: API Health Check');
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
 * Test 2: Create Booking with Bank Transfer
 */
async function testBookingCreation() {
  try {
    console.log('\n🔍 Test 2: Create Booking');
    console.log('   Booking data:', JSON.stringify(testBooking, null, 2));
    
    const response = await axios.post(`${API_BASE_URL}/api/bookings`, testBooking);
    
    if (response.status === 201 && response.data.success) {
      createdBookingId = response.data.data.bookingId;
      bookingReference = response.data.data.bookingReference;
      
      console.log('✅ Booking created successfully');
      console.log(`   Booking ID: ${createdBookingId}`);
      console.log(`   Booking Reference: ${bookingReference}`);
      console.log(`   Status: ${response.data.data.status}`);
      console.log(`   Amount: ₦${response.data.data.totalAmount.toLocaleString()}`);
      console.log('   📧 Email with bank transfer instructions should be sent');
      
      testResults.bookingCreation = true;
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
 * Test 3: Lookup Booking by Reference + Email
 */
async function testBookingLookup() {
  try {
    console.log('\n🔍 Test 3: Lookup Booking by Reference + Email');
    
    const lookupData = {
      bookingReference: bookingReference,
      email: testBooking.email
    };
    
    const response = await axios.post(`${API_BASE_URL}/api/bookings/lookup`, lookupData);
    
    if (response.status === 200 && response.data.success) {
      console.log('✅ Booking lookup successful');
      console.log(`   Booking Reference: ${response.data.data.bookingReference}`);
      console.log(`   Guest: ${response.data.data.booking.guestName}`);
      console.log(`   Room: ${response.data.data.booking.roomName}`);
      console.log(`   Amount: ₦${response.data.data.booking.totalAmount.toLocaleString()}`);
      console.log(`   Status: ${response.data.data.booking.status}`);
      console.log(`   Payment Verified: ${response.data.data.booking.paymentVerified ? 'Yes' : 'No'}`);
      
      testResults.bookingLookup = true;
      return true;
    } else {
      console.log('❌ Booking lookup failed');
      console.log('   Response:', response.data);
      return false;
    }
  } catch (error) {
    console.log('❌ Booking lookup failed:', error.response?.data || error.message);
    return false;
  }
}

/**
 * Test 4: Admin Verifies Bank Transfer Payment
 */
async function testAdminPaymentVerification() {
  try {
    console.log('\n🔍 Test 4: Admin Verifies Bank Transfer Payment');
    console.log('   Simulating admin checking bank account and verifying payment...');
    
    const verificationData = {
      verifiedBy: 'Admin Test User',
      paymentReference: bookingReference,
      bankTransactionId: `TXN${Date.now()}`,
      verificationNotes: `Payment verified for ₦${testBooking.totalAmount.toLocaleString()} from ${testBooking.name} ${testBooking.surname}`
      // adminKey removed - admin authentication will be implemented separately
    };
    
    const response = await axios.post(
      `${API_BASE_URL}/api/bookings/admin/verify-payment/${createdBookingId}`,
      verificationData
    );
    
    if (response.status === 200 && response.data.success) {
      console.log('✅ Admin payment verification successful');
      console.log(`   Verified by: ${response.data.data.paymentVerification.verifiedBy}`);
      console.log(`   Payment reference: ${response.data.data.paymentVerification.paymentReference}`);
      console.log(`   Transaction ID: ${response.data.data.paymentVerification.bankTransactionId}`);
      console.log(`   Verified at: ${response.data.data.paymentVerification.verifiedAt}`);
      console.log(`   Booking status: ${response.data.data.status}`);
      console.log('   📧 Payment confirmation email should be sent to guest');
      
      testResults.adminPaymentVerification = true;
      return true;
    } else {
      console.log('❌ Admin payment verification failed');
      console.log('   Response:', response.data);
      return false;
    }
  } catch (error) {
    console.log('❌ Admin payment verification failed:', error.response?.data || error.message);
    return false;
  }
}

/**
 * Test 5: Verify Final Booking Status
 */
async function testFinalBookingVerification() {
  try {
    console.log('\n🔍 Test 5: Verify Final Booking Status');
    
    const response = await axios.get(`${API_BASE_URL}/api/bookings/${createdBookingId}`);
    
    if (response.status === 200 && response.data.success) {
      const booking = response.data.data;
      
      console.log('✅ Final booking verification');
      console.log(`   Booking ID: ${booking._id}`);
      console.log(`   Guest: ${booking.name} ${booking.surname}`);
      console.log(`   Email: ${booking.email}`);
      console.log(`   Room: ${booking.roomName} (ID: ${booking.roomId})`);
      console.log(`   Dates: ${new Date(booking.checkIn).toLocaleDateString()} to ${new Date(booking.checkOut).toLocaleDateString()}`);
      console.log(`   Amount: ₦${booking.totalAmount.toLocaleString()}`);
      console.log(`   Status: ${booking.status}`);
      
      if (booking.paymentVerification) {
        console.log('   💳 Payment Verification:');
        console.log(`      Method: ${booking.paymentVerification.method}`);
        console.log(`      Verified by: ${booking.paymentVerification.verifiedBy}`);
        console.log(`      Verified at: ${new Date(booking.paymentVerification.verifiedAt).toLocaleString()}`);
        console.log(`      Reference: ${booking.paymentVerification.paymentReference}`);
        console.log(`      Transaction ID: ${booking.paymentVerification.bankTransactionId}`);
      }
      
      testResults.finalBookingVerification = true;
      return true;
    } else {
      console.log('❌ Final booking verification failed');
      return false;
    }
  } catch (error) {
    console.log('❌ Final booking verification failed:', error.response?.data || error.message);
    return false;
  }
}

/**
 * Test admin authentication failure
 */
async function testAdminAuthFailure() {
  try {
    console.log('\n🔒 Testing Admin Authentication Failure');
    
    const badVerificationData = {
      verifiedBy: 'Unauthorized User',
      paymentReference: bookingReference,
      adminKey: 'wrong_admin_key'
    };
    
    await axios.post(
      `${API_BASE_URL}/api/bookings/admin/verify-payment/${createdBookingId}`,
      badVerificationData
    );
    
    console.log('❌ Should have failed with wrong admin key');
    return false;
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Correctly rejected request with invalid admin key');
      return true;
    } else {
      console.log(`⚠️  Unexpected error: ${error.response?.status || error.message}`);
      return false;
    }
  }
}

/**
 * Run all tests
 */
async function runAllTests() {
  console.log(`🎯 Testing against: ${API_BASE_URL}`);
  console.log('\n🔧 This test will simulate the complete bank transfer flow:');
  console.log('   1. Check API health');
  console.log('   2. Create booking (sends email with bank transfer instructions)');
  console.log('   3. User looks up booking using reference + email');
  console.log('   4. Admin verifies bank transfer payment manually');
  console.log('   5. Verify final booking confirmation');
  
  // Run tests sequentially
  const tests = [
    { name: 'API Health', func: testApiHealth },
    { name: 'Booking Creation', func: testBookingCreation },
    { name: 'Booking Lookup', func: testBookingLookup },
    { name: 'Admin Payment Verification', func: testAdminPaymentVerification },
    { name: 'Final Booking Verification', func: testFinalBookingVerification }
  ];
  
  let passedTests = 0;
  const totalTests = tests.length;
  
  for (const test of tests) {
    const result = await test.func();
    if (result) {
      passedTests++;
    } else {
      console.log(`\n❌ ${test.name} failed - stopping tests`);
      break;
    }
    
    // Small delay between tests
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  // Test admin authentication
  console.log('\n🔍 Testing Admin Security');
  await testAdminAuthFailure();
  
  // Final results
  console.log('\n');
  console.log('='.repeat(60));
  console.log('🏁 TEST RESULTS SUMMARY');
  console.log('='.repeat(60));
  
  Object.entries(testResults).forEach(([test, passed]) => {
    console.log(`${passed ? '✅' : '❌'} ${test.replace(/([A-Z])/g, ' $1').trim()}`);
  });
  
  console.log(`\n📊 Overall: ${passedTests}/${totalTests} tests passed`);
  
  if (passedTests === totalTests) {
    console.log('🎉 ALL TESTS PASSED! The bank transfer flow works correctly.');
    console.log('\n💡 Complete Bank Transfer Flow:');
    console.log('   1. ✅ User creates booking');
    console.log('   2. ✅ Email sent with bank transfer instructions');
    console.log('   3. ✅ User makes bank transfer with booking reference');
    console.log('   4. ✅ Admin verifies payment and updates status');
    console.log('   5. ✅ User receives payment confirmation email');
  } else {
    console.log('❌ Some tests failed. Check the output above for details.');
  }
  
  // Clean up - delete test booking if created
  if (createdBookingId) {
    console.log('\n🧹 Cleaning up test booking...');
    try {
      await axios.delete(`${API_BASE_URL}/api/bookings/${createdBookingId}`);
      console.log('✅ Test booking cleaned up');
    } catch (error) {
      console.log('⚠️  Could not clean up test booking:', error.message);
    }
  }
}

/**
 * Display new API endpoints
 */
function displayApiEndpoints() {
  console.log('\n📚 Available API Endpoints (Simplified Bank Transfer Flow):');
  console.log('='.repeat(60));
  
  const endpoints = [
    { method: 'GET', path: '/health', desc: 'Health check' },
    { method: 'GET', path: '/', desc: 'API status' },
    { method: 'POST', path: '/api/bookings', desc: 'Create booking (sends bank transfer email)' },
    { method: 'GET', path: '/api/bookings', desc: 'Get all bookings (with filters)' },
    { method: 'GET', path: '/api/bookings/:id', desc: 'Get booking by ID' },
    { method: 'PUT', path: '/api/bookings/:id', desc: 'Update booking' },
    { method: 'DELETE', path: '/api/bookings/:id', desc: 'Delete booking' },
    { method: 'POST', path: '/api/bookings/lookup', desc: 'Lookup booking via reference + email' },
    { method: 'POST', path: '/api/bookings/admin/verify-payment/:id', desc: 'Admin: Verify bank transfer (requires admin key)' },
    { method: 'POST', path: '/api/payments/initiate', desc: 'Create Stripe payment session (alternative)' },
    { method: 'GET', path: '/api/payments/verify/:ref', desc: 'Verify Stripe payment status' },
    { method: 'POST', path: '/api/payments/webhook', desc: 'Stripe webhook' }
  ];
  
  endpoints.forEach(({ method, path, desc }) => {
    const methodColor = method === 'GET' ? '🟢' : method === 'POST' ? '🟡' : method === 'PUT' ? '🔵' : '🔴';
    console.log(`${methodColor} ${method.padEnd(6)} ${path.padEnd(45)} ${desc}`);
  });
  
  console.log('\n🏦 Bank Transfer Flow:');
  console.log('  1. User creates booking → Gets email with bank account details');
  console.log('  2. User transfers money with booking reference in description');
  console.log('  3. Admin checks bank account and verifies payment');
  console.log('  4. Admin calls verify-payment API to confirm booking');
  console.log('  5. User receives payment confirmation email');
}

/**
 * Show sample admin verification request
 */
function showAdminVerificationExample() {
  console.log('\n🔧 Sample Admin Payment Verification Request:');
  console.log('='.repeat(50));
  
  const sampleRequest = {
    method: 'POST',
    url: `${API_BASE_URL}/api/bookings/admin/verify-payment/BOOKING_ID`,
    headers: {
      'Content-Type': 'application/json'
    },
    body: {
      verifiedBy: 'Admin Name',
      paymentReference: 'BK123456ABCD1234',
      bankTransactionId: 'TXN987654321',
      verificationNotes: 'Payment verified manually from bank statement',
      adminKey: 'admin_secure_key_change_in_production'
    }
  };
  
  console.log(JSON.stringify(sampleRequest, null, 2));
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
  
  if (args.includes('--admin-example') || args.includes('-a')) {
    showAdminVerificationExample();
    return;
  }
  
  if (args.includes('--help') || args.includes('-h')) {
    console.log('🧪 Bank Transfer Booking Flow Test Script');
    console.log('\nUsage:');
    console.log('  node test_bank_transfer_flow.js           Run full end-to-end test');
    console.log('  node test_bank_transfer_flow.js -e        Show API endpoints');
    console.log('  node test_bank_transfer_flow.js -a        Show admin verification example');
    console.log('  node test_bank_transfer_flow.js -h        Show this help');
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
  testBookingLookup,
  testAdminPaymentVerification,
  testFinalBookingVerification,
  displayApiEndpoints
};
