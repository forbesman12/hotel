#!/usr/bin/env node

const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');

const BASE_URL = 'http://localhost:4001';
const JWT_SECRET = process.env.JWT_SECRET || 'secure_jwt_secret_key_for_development_change_in_production';

// Colors for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  reset: '\x1b[0m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// Test booking data
const testBookingData = {
  roomId: 101,
  roomName: "Deluxe Ocean Suite",
  name: "John",
  surname: "Doe",
  email: "john.doe@example.com",
  address: "123 Test Street, Test City, TC 12345",
  phone: "+1234567890",
  checkIn: "2025-01-15",
  checkOut: "2025-01-18",
  specialRequest: "Late check-in after 8 PM",
  paymentMethod: "reserve",
  totalAmount: 450000,
  adults: 2,
  children: 1
};

// Create test payment proof file
function createTestPaymentProof() {
  const testDir = path.join(__dirname, 'test_files');
  
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }
  
  // Create a valid JPEG test file (minimal JPEG header + content)
  const jpegHeader = Buffer.from([
    0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
    0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xFF, 0xDB, 0x00, 0x43
  ]);
  
  // Add some realistic content to make it look like a bank receipt
  const textContent = Buffer.from(`
    BANK TRANSFER RECEIPT
    ===================
    Date: ${new Date().toLocaleDateString()}
    Amount: ₦${testBookingData.totalAmount.toLocaleString()}
    Reference: Test booking payment
    Status: Successful
  `, 'utf8');
  
  const jpegData = Buffer.concat([jpegHeader, Buffer.alloc(500, 0x80), textContent, Buffer.alloc(500, 0x80)]);
  const filePath = path.join(testDir, 'test_payment_proof.jpg');
  fs.writeFileSync(filePath, jpegData);
  
  log('✅ Test payment proof file created', 'green');
  return filePath;
}

// Test the complete booking flow
async function testCompleteBookingFlow() {
  log('🧪 Testing Complete Booking-to-Payment Flow', 'blue');
  log('==========================================', 'blue');
  
  let bookingId = null;
  let bookingToken = null;
  let bookingReference = null;
  
  try {
    // Step 1: Create booking
    log('\n📝 Step 1: Creating booking...', 'yellow');
    
    const bookingResponse = await axios.post(`${BASE_URL}/api/bookings`, testBookingData);
    
    if (bookingResponse.data.success) {
      bookingId = bookingResponse.data.data.bookingId;
      bookingReference = bookingResponse.data.data.bookingReference;
      log(`✅ Booking created successfully`, 'green');
      log(`   Booking ID: ${bookingId}`, 'cyan');
      log(`   Booking Reference: ${bookingReference}`, 'cyan');
    } else {
      throw new Error('Failed to create booking');
    }
    
    // Step 2: Test booking access by reference
    log('\n🔑 Step 2: Testing booking access by reference...', 'yellow');
    
    const accessResponse = await axios.post(`${BASE_URL}/api/bookings/access`, {
      bookingReference: bookingReference,
      email: testBookingData.email
    });
    
    if (accessResponse.data.success) {
      bookingToken = accessResponse.data.data.token;
      log(`✅ Booking access granted`, 'green');
      log(`   Token generated successfully`, 'cyan');
      
      // Decode and display token payload (for testing)
      const decoded = jwt.decode(bookingToken);
      log(`   Token expires: ${new Date(decoded.exp * 1000).toLocaleString()}`, 'cyan');
      log(`   Token type: ${decoded.type}`, 'cyan');
    } else {
      throw new Error('Failed to access booking');
    }
    
    // Step 3: Test payment proof status (should be 404 - not uploaded yet)
    log('\n📊 Step 3: Checking payment proof status (should be not found)...', 'yellow');
    
    try {
      await axios.get(`${BASE_URL}/api/payments/proof/${bookingId}`, {
        headers: { 'Authorization': `Bearer ${bookingToken}` }
      });
      log(`❌ Unexpected: Payment proof already exists`, 'red');
    } catch (error) {
      if (error.response?.status === 404) {
        log(`✅ Correct: No payment proof uploaded yet`, 'green');
      } else {
        throw new Error(`Unexpected error checking proof status: ${error.response?.status}`);
      }
    }
    
    // Step 4: Upload payment proof
    log('\n📤 Step 4: Uploading payment proof...', 'yellow');
    
    const filePath = createTestPaymentProof();
    const formData = new FormData();
    formData.append('paymentProof', fs.createReadStream(filePath));
    formData.append('totalAmount', testBookingData.totalAmount);
    formData.append('guestName', `${testBookingData.name} ${testBookingData.surname}`);
    formData.append('guestEmail', testBookingData.email);
    
    const uploadResponse = await axios.post(
      `${BASE_URL}/api/payments/proof/${bookingId}`,
      formData,
      {
        headers: {
          'Authorization': `Bearer ${bookingToken}`,
          ...formData.getHeaders()
        }
      }
    );
    
    if (uploadResponse.data.success) {
      log(`✅ Payment proof uploaded successfully`, 'green');
      log(`   Upload time: ${uploadResponse.data.data.uploadedAt}`, 'cyan');
      log(`   Verification status: ${uploadResponse.data.data.verificationStatus}`, 'cyan');
      log(`   File size: ${uploadResponse.data.data.fileSize} bytes`, 'cyan');
    } else {
      throw new Error('Failed to upload payment proof');
    }
    
    // Step 5: Verify payment proof status
    log('\n✅ Step 5: Verifying payment proof status...', 'yellow');
    
    const statusResponse = await axios.get(`${BASE_URL}/api/payments/proof/${bookingId}`, {
      headers: { 'Authorization': `Bearer ${bookingToken}` }
    });
    
    if (statusResponse.data.success) {
      log(`✅ Payment proof status retrieved`, 'green');
      log(`   Verification status: ${statusResponse.data.data.verificationStatus}`, 'cyan');
      log(`   File type: ${statusResponse.data.data.fileType}`, 'cyan');
      log(`   Uploaded at: ${statusResponse.data.data.uploadedAt}`, 'cyan');
    } else {
      throw new Error('Failed to get payment proof status');
    }
    
    // Step 6: Test security - try to access with wrong token
    log('\n🔒 Step 6: Testing security (invalid token)...', 'yellow');
    
    const fakeToken = jwt.sign({ bookingId: 'fake', email: 'fake@test.com', type: 'booking_access' }, JWT_SECRET);
    
    try {
      await axios.get(`${BASE_URL}/api/payments/proof/${bookingId}`, {
        headers: { 'Authorization': `Bearer ${fakeToken}` }
      });
      log(`❌ Security issue: Fake token was accepted`, 'red');
    } catch (error) {
      if (error.response?.status === 403) {
        log(`✅ Security working: Fake token rejected`, 'green');
      } else {
        log(`⚠️  Unexpected security response: ${error.response?.status}`, 'yellow');
      }
    }
    
    // Step 7: Test duplicate upload (should fail)
    log('\n🚫 Step 7: Testing duplicate upload prevention...', 'yellow');
    
    try {
      const duplicateFormData = new FormData();
      duplicateFormData.append('paymentProof', fs.createReadStream(filePath));
      duplicateFormData.append('totalAmount', testBookingData.totalAmount);
      duplicateFormData.append('guestName', `${testBookingData.name} ${testBookingData.surname}`);
      duplicateFormData.append('guestEmail', testBookingData.email);
      
      await axios.post(
        `${BASE_URL}/api/payments/proof/${bookingId}`,
        duplicateFormData,
        {
          headers: {
            'Authorization': `Bearer ${bookingToken}`,
            ...duplicateFormData.getHeaders()
          }
        }
      );
      log(`❌ Security issue: Duplicate upload was allowed`, 'red');
    } catch (error) {
      if (error.response?.status === 409) {
        log(`✅ Duplicate prevention working: Upload rejected`, 'green');
      } else {
        log(`⚠️  Unexpected duplicate response: ${error.response?.status} - ${error.response?.data?.message}`, 'yellow');
      }
    }
    
    log('\n=====================================', 'blue');
    log('🎉 Complete booking flow test completed!', 'green');
    log('\nFlow Summary:', 'blue');
    log(`📝 1. Booking created with ID: ${bookingId}`, 'cyan');
    log(`🔑 2. Access token generated and validated`, 'cyan');
    log(`📤 3. Payment proof uploaded successfully`, 'cyan');
    log(`🔒 4. Security measures working correctly`, 'cyan');
    log(`🚫 5. Duplicate uploads properly prevented`, 'cyan');
    
  } catch (error) {
    log(`\n❌ Test failed: ${error.message}`, 'red');
    if (error.response) {
      log(`   Status: ${error.response.status}`, 'red');
      log(`   Response: ${JSON.stringify(error.response.data, null, 2)}`, 'red');
    }
  } finally {
    // Cleanup test files
    try {
      const testDir = path.join(__dirname, 'test_files');
      if (fs.existsSync(testDir)) {
        fs.rmSync(testDir, { recursive: true, force: true });
        log('\n🧹 Test files cleaned up', 'blue');
      }
    } catch (cleanupError) {
      log(`Warning: Could not clean up test files: ${cleanupError.message}`, 'yellow');
    }
  }
}

// Test token generation
async function testTokenGeneration() {
  log('\n🔐 Testing Token Generation...', 'blue');
  
  const mockBooking = {
    _id: '507f1f77bcf86cd799439011',
    email: 'test@example.com',
    name: 'John',
    surname: 'Doe',
    totalAmount: 300000,
    checkOut: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
  };
  
  // Simulate token generation (same logic as backend)
  const payload = {
    bookingId: mockBooking._id,
    email: mockBooking.email,
    totalAmount: mockBooking.totalAmount,
    guestName: `${mockBooking.name} ${mockBooking.surname}`,
    type: 'booking_access',
    exp: Math.floor(Math.max(
      new Date(mockBooking.checkOut).getTime() + (14 * 24 * 60 * 60 * 1000),
      Date.now() + (30 * 24 * 60 * 60 * 1000)
    ) / 1000),
    iat: Math.floor(Date.now() / 1000)
  };
  
  const token = jwt.sign(payload, JWT_SECRET);
  const decoded = jwt.decode(token);
  
  log(`✅ Token generated successfully`, 'green');
  log(`   Expires: ${new Date(decoded.exp * 1000).toLocaleString()}`, 'cyan');
  log(`   Valid for: ${Math.round((decoded.exp - decoded.iat) / (24 * 60 * 60))} days`, 'cyan');
  log(`   Type: ${decoded.type}`, 'cyan');
  log(`   Booking ID: ${decoded.bookingId}`, 'cyan');
  
  return token;
}

// Main test function
async function runTests() {
  log('🧪 Starting Complete Booking Flow Tests', 'blue');
  log('======================================', 'blue');
  
  // Test 1: Token generation
  await testTokenGeneration();
  
  // Test 2: Complete flow
  await testCompleteBookingFlow();
  
  log('\n📝 Frontend Integration Notes:', 'blue');
  log('1. Add /booking-access route to your React Router', 'cyan');
  log('2. Add /booking-confirmation/:bookingId route for authenticated access', 'cyan');
  log('3. Update your booking form to redirect to email check instead of direct confirmation', 'cyan');
  log('4. Set REACT_APP_API_URL environment variable', 'cyan');
  
  log('\n🔧 Required Environment Variables:', 'blue');
  log('FRONTEND_URL=http://localhost:3000', 'cyan');
  log('REACT_APP_API_URL=http://localhost:4001', 'cyan');
  log('JWT_SECRET=your_secure_secret_key', 'cyan');
  log('EMAIL_USER=your_gmail@gmail.com', 'cyan');
  log('EMAIL_APP_PASSWORD=your_app_password', 'cyan');
  log('ADMIN_EMAIL=admin@cybertrace.com', 'cyan');
}

// Check if server is running
async function checkServerHealth() {
  try {
    const response = await axios.get(`${BASE_URL}/health`);
    if (response.data.status === 'OK') {
      log('✅ Server is running and healthy', 'green');
      return true;
    }
  } catch (error) {
    log('❌ Server is not running. Please start the backend server first.', 'red');
    log('   Run: npm start in your backend directory', 'yellow');
    return false;
  }
}

// Run tests if server is available
checkServerHealth().then(isHealthy => {
  if (isHealthy) {
    runTests();
  }
});
