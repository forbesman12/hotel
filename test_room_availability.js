/**
 * Test Room Availability Validation
 * 
 * This script tests the room availability validation to ensure:
 * 1. Only 'Confirmed' (paid) bookings block new bookings
 * 2. 'Pending Payment' bookings do NOT block new bookings
 * 3. Cancelled/Failed bookings do NOT block new bookings
 * 4. Proper error messages are returned
 */

const mongoose = require('mongoose');
require('dotenv').config({ path: './server/.env' });

// Import models
const Booking = require('./server/models/booking');

// Test configuration
const TEST_CONFIG = {
  mongoUri: process.env.MONGO_URI,
  testRoomId: 999, // Use a test room ID
  testRoomName: 'Test Suite 999',
  baseURL: 'http://localhost:4001/api/bookings',
  testDates: {
    checkIn: '2024-12-15',
    checkOut: '2024-12-17'
  },
  overlappingDates: {
    checkIn: '2024-12-16', // Overlaps with above
    checkOut: '2024-12-18'
  },
  nonOverlappingDates: {
    checkIn: '2024-12-20', // No overlap
    checkOut: '2024-12-22'
  }
};

// Helper function to create test booking data
const createTestBookingData = (overrides = {}) => ({
  roomId: TEST_CONFIG.testRoomId,
  roomName: TEST_CONFIG.testRoomName,
  name: 'Test',
  surname: 'User',
  email: 'test@example.com',
  address: '123 Test Street, Test City',
  phone: '1234567890',
  checkIn: TEST_CONFIG.testDates.checkIn,
  checkOut: TEST_CONFIG.testDates.checkOut,
  specialRequest: 'Test booking',
  paymentMethod: 'reserve',
  totalAmount: 300,
  ...overrides
});

// Helper function to make API calls
async function makeBookingRequest(bookingData) {
  try {
    const response = await fetch(TEST_CONFIG.baseURL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(bookingData),
    });
    
    const data = await response.json();
    return { 
      success: response.ok, 
      status: response.status,
      data: data 
    };
  } catch (error) {
    return { 
      success: false, 
      error: error.message 
    };
  }
}

// Test functions
async function cleanup() {
  console.log('🧹 Cleaning up test data...');
  await Booking.deleteMany({ roomId: TEST_CONFIG.testRoomId });
  console.log('✅ Cleanup complete');
}

async function testPendingBookingDoesNotBlock() {
  console.log('\n📝 Test 1: Pending booking should NOT block new bookings');
  
  // Create a pending booking
  const pendingBooking = new Booking({
    ...createTestBookingData(),
    status: 'Pending Payment' // This should NOT block availability
  });
  await pendingBooking.save();
  console.log('   ✅ Created pending payment booking');
  
  // Try to book overlapping dates - should succeed
  const newBookingData = createTestBookingData({
    ...TEST_CONFIG.overlappingDates,
    email: 'test2@example.com'
  });
  
  const result = await makeBookingRequest(newBookingData);
  
  if (result.success) {
    console.log('   ✅ PASS: New booking succeeded (pending bookings don\'t block)');
    return true;
  } else {
    console.log('   ❌ FAIL: New booking was blocked by pending booking');
    console.log('   Error:', result.data?.message);
    return false;
  }
}

async function testConfirmedBookingBlocks() {
  console.log('\n📝 Test 2: Confirmed booking should BLOCK new bookings');
  
  // Create a confirmed (paid) booking
  const confirmedBooking = new Booking({
    ...createTestBookingData({
      email: 'confirmed@example.com'
    }),
    status: 'Confirmed' // This SHOULD block availability
  });
  await confirmedBooking.save();
  console.log('   ✅ Created confirmed (paid) booking');
  
  // Try to book overlapping dates - should fail
  const newBookingData = createTestBookingData({
    ...TEST_CONFIG.overlappingDates,
    email: 'blocked@example.com'
  });
  
  const result = await makeBookingRequest(newBookingData);
  
  if (!result.success && result.status === 409) {
    if (result.data?.error === 'ROOM_UNAVAILABLE') {
      console.log('   ✅ PASS: New booking correctly blocked with proper error code');
      console.log('   Message:', result.data.message);
      return true;
    } else {
      console.log('   ⚠️  PARTIAL: Booking blocked but wrong error code');
      console.log('   Expected: ROOM_UNAVAILABLE, Got:', result.data?.error);
      return false;
    }
  } else {
    console.log('   ❌ FAIL: New booking was NOT blocked by confirmed booking');
    console.log('   Result:', result);
    return false;
  }
}

async function testNonOverlappingDatesWork() {
  console.log('\n📝 Test 3: Non-overlapping dates should work');
  
  // Try to book non-overlapping dates - should succeed
  const newBookingData = createTestBookingData({
    ...TEST_CONFIG.nonOverlappingDates,
    email: 'nonoverlap@example.com'
  });
  
  const result = await makeBookingRequest(newBookingData);
  
  if (result.success) {
    console.log('   ✅ PASS: Non-overlapping booking succeeded');
    return true;
  } else {
    console.log('   ❌ FAIL: Non-overlapping booking failed');
    console.log('   Error:', result.data?.message);
    return false;
  }
}

async function testFailedBookingDoesNotBlock() {
  console.log('\n📝 Test 4: Failed payment booking should NOT block new bookings');
  
  // Create a failed payment booking
  const failedBooking = new Booking({
    ...createTestBookingData({
      email: 'failed@example.com',
      checkIn: '2024-12-25',
      checkOut: '2024-12-27'
    }),
    status: 'Payment Failed' // This should NOT block availability
  });
  await failedBooking.save();
  console.log('   ✅ Created failed payment booking');
  
  // Try to book overlapping dates - should succeed
  const newBookingData = createTestBookingData({
    checkIn: '2024-12-26',
    checkOut: '2024-12-28',
    email: 'afterfailed@example.com'
  });
  
  const result = await makeBookingRequest(newBookingData);
  
  if (result.success) {
    console.log('   ✅ PASS: New booking succeeded (failed bookings don\'t block)');
    return true;
  } else {
    console.log('   ❌ FAIL: New booking was blocked by failed booking');
    console.log('   Error:', result.data?.message);
    return false;
  }
}

// Main test runner
async function runTests() {
  console.log('🚀 Starting Room Availability Validation Tests');
  console.log('=' .repeat(60));
  
  let allPassed = true;
  
  try {
    // Connect to database
    await mongoose.connect(TEST_CONFIG.mongoUri);
    console.log('📡 Connected to MongoDB');
    
    // Clean up any existing test data
    await cleanup();
    
    // Run tests
    const test1 = await testPendingBookingDoesNotBlock();
    const test2 = await testConfirmedBookingBlocks();
    const test3 = await testNonOverlappingDatesWork();
    const test4 = await testFailedBookingDoesNotBlock();
    
    allPassed = test1 && test2 && test3 && test4;
    
    console.log('\n' + '='.repeat(60));
    if (allPassed) {
      console.log('🎉 ALL TESTS PASSED!');
      console.log('\n✅ Summary:');
      console.log('   • Pending bookings do NOT block room availability');
      console.log('   • Confirmed bookings DO block room availability');
      console.log('   • Non-overlapping dates work correctly');
      console.log('   • Failed bookings do NOT block room availability');
      console.log('   • Proper error messages are returned');
    } else {
      console.log('❌ Some tests failed. Check the output above.');
    }
    
  } catch (error) {
    console.error('❌ Test error:', error);
  } finally {
    // Clean up and disconnect
    await cleanup();
    await mongoose.disconnect();
    console.log('👋 Disconnected from MongoDB');
  }
}

// Check if server is running
async function checkServerHealth() {
  try {
    const response = await fetch('http://localhost:4001/health');
    if (response.ok) {
      console.log('✅ Server is running');
      return true;
    } else {
      console.log('❌ Server responded but not healthy');
      return false;
    }
  } catch (error) {
    console.log('❌ Server is not running. Please start your backend server first:');
    console.log('   cd /Users/MAC/Desktop/backfunction/server');
    console.log('   npm start');
    return false;
  }
}

// Run tests
async function main() {
  const serverRunning = await checkServerHealth();
  if (serverRunning) {
    await runTests();
  }
}

main();
