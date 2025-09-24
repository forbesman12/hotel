const jwt = require('jsonwebtoken');
const Booking = require('../models/booking');

/**
 * JWT Authentication Middleware
 * Verifies JWT token and extracts user information
 */
const authenticateToken = (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token required'
      });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
      if (err) {
        if (err.name === 'TokenExpiredError') {
          return res.status(401).json({
            success: false,
            message: 'Token expired'
          });
        }
        return res.status(403).json({
          success: false,
          message: 'Invalid token'
        });
      }

      // Add user info to request object
      req.user = user;
      next();
    });
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(500).json({
      success: false,
      message: 'Authentication error'
    });
  }
};

/**
 * Booking Ownership Verification Middleware
 * Verifies that the authenticated user owns the booking they're uploading proof for
 */
const verifyBookingOwnership = async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const user = req.user;

    if (!bookingId) {
      return res.status(400).json({
        success: false,
        message: 'Booking ID is required'
      });
    }

    // Find the booking
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Verify ownership based on email (assuming JWT contains email)
    // You can modify this logic based on your user authentication system
    if (booking.email !== user.email) {
      console.warn(`Unauthorized access attempt: User ${user.email} tried to access booking ${bookingId} owned by ${booking.email}`);
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to upload proof for this booking'
      });
    }

    // Attach booking to request for further use
    req.booking = booking;
    next();
  } catch (error) {
    console.error('Booking ownership verification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error verifying booking ownership'
    });
  }
};

/**
 * Combined middleware for authentication and booking ownership
 */
const authenticateAndVerifyBookingOwnership = [
  authenticateToken,
  verifyBookingOwnership
];

/**
 * Booking Token Authentication Middleware
 * Validates booking-specific JWT tokens for payment proof uploads
 */
const authenticateBookingToken = (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Booking access token required. Please check your email for the booking link.'
      });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
      if (err) {
        if (err.name === 'TokenExpiredError') {
          return res.status(401).json({
            success: false,
            message: 'Booking access token expired. Please request a new access link.'
          });
        }
        return res.status(403).json({
          success: false,
          message: 'Invalid booking access token'
        });
      }

      // Validate token type
      if (decoded.type !== 'booking_access') {
        return res.status(403).json({
          success: false,
          message: 'Invalid token type for booking access'
        });
      }

      // Add booking info to request object
      req.bookingAuth = {
        bookingId: decoded.bookingId,
        email: decoded.email,
        totalAmount: decoded.totalAmount,
        guestName: decoded.guestName
      };
      
      next();
    });
  } catch (error) {
    console.error('Booking token authentication error:', error);
    return res.status(500).json({
      success: false,
      message: 'Authentication error'
    });
  }
};

/**
 * Verify booking token matches the requested booking
 */
const verifyBookingTokenOwnership = async (req, res, next) => {
  try {
    const { bookingId } = req.params;
    const bookingAuth = req.bookingAuth;

    if (!bookingId) {
      return res.status(400).json({
        success: false,
        message: 'Booking ID is required'
      });
    }

    // Verify the token's booking ID matches the requested booking ID
    if (bookingAuth.bookingId !== bookingId) {
      console.warn(`Token mismatch: Token for ${bookingAuth.bookingId} used for ${bookingId}`);
      return res.status(403).json({
        success: false,
        message: 'This token is not valid for the requested booking'
      });
    }

    // Find the actual booking
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    // Double-check email matches (additional security)
    if (booking.email.toLowerCase() !== bookingAuth.email.toLowerCase()) {
      console.warn(`Email mismatch: Token email ${bookingAuth.email} vs booking email ${booking.email}`);
      return res.status(403).json({
        success: false,
        message: 'Token email does not match booking email'
      });
    }

    // Attach booking to request for further use
    req.booking = booking;
    next();
  } catch (error) {
    console.error('Booking token ownership verification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error verifying booking token ownership'
    });
  }
};

/**
 * Combined middleware for booking token authentication and ownership verification
 */
const authenticateAndVerifyBookingToken = [
  authenticateBookingToken,
  verifyBookingTokenOwnership
];

module.exports = { 
  authenticateToken, 
  verifyBookingOwnership,
  authenticateAndVerifyBookingOwnership,
  authenticateBookingToken,
  verifyBookingTokenOwnership,
  authenticateAndVerifyBookingToken
};
