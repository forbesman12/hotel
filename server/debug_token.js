#!/usr/bin/env node

const jwt = require('jsonwebtoken');
require('dotenv').config({ path: '../.env' });

const JWT_SECRET = process.env.JWT_SECRET || 'secure_jwt_secret_key_for_development_change_in_production';

console.log('🔐 JWT Secret:', JWT_SECRET ? 'Set ✅' : 'Missing ❌');

// Test token generation (simulate what happens in backend)
const mockBooking = {
  _id: '507f1f77bcf86cd799439011',
  email: 'test@example.com',
  name: 'John',
  surname: 'Doe',
  totalAmount: 300000,
  checkOut: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
};

console.log('\n📝 Mock Booking Data:');
console.log(JSON.stringify(mockBooking, null, 2));

// Generate token (same logic as backend)
const payload = {
  bookingId: mockBooking._id,
  email: mockBooking.email,
  totalAmount: mockBooking.totalAmount,
  guestName: `${mockBooking.name} ${mockBooking.surname}`,
  type: 'booking_access',
  exp: Math.floor(Math.max(
    new Date(mockBooking.checkOut).getTime() + (14 * 24 * 60 * 60 * 1000), // 14 days after checkout
    Date.now() + (30 * 24 * 60 * 60 * 1000) // 30 days from now
  ) / 1000),
  iat: Math.floor(Date.now() / 1000)
};

console.log('\n🎟️ Token Payload:');
console.log(JSON.stringify(payload, null, 2));

const token = jwt.sign(payload, JWT_SECRET);
console.log('\n🔑 Generated Token:');
console.log(token);

// Test token verification
try {
  const decoded = jwt.verify(token, JWT_SECRET);
  console.log('\n✅ Token Verification Successful:');
  console.log(JSON.stringify(decoded, null, 2));
} catch (error) {
  console.log('\n❌ Token Verification Failed:');
  console.log(error.message);
}

// Test frontend-style token decoding (what happens in React)
try {
  const base64Url = token.split('.')[1];
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const frontendDecoded = JSON.parse(Buffer.from(base64, 'base64').toString());
  
  console.log('\n🌐 Frontend Token Decoding:');
  console.log(JSON.stringify(frontendDecoded, null, 2));
  
  console.log('\n📅 Token Expiry:');
  console.log('Expires at:', new Date(frontendDecoded.exp * 1000).toLocaleString());
  console.log('Valid for:', Math.round((frontendDecoded.exp - frontendDecoded.iat) / (24 * 60 * 60)), 'days');
  
} catch (error) {
  console.log('\n❌ Frontend Token Decoding Failed:');
  console.log(error.message);
}

// Test URL generation
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
const accessUrl = `${frontendUrl}/booking-access?token=${token}`;

console.log('\n🔗 Generated Access URL:');
console.log(accessUrl);

console.log('\n📧 What goes in email:');
console.log(`Click here to upload payment proof: ${accessUrl}`);
