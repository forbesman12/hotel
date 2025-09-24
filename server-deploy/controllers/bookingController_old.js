// Booking Controller
const Booking = require('../models/booking');
const notificationService = require('../services/notificationService');
const crypto = require('crypto');

// Create a new booking (status: Reserved)
exports.createBooking = async (req, res) => {
  try {
    const { roomId, roomName, name, surname, email, address, phone, checkIn, checkOut, specialRequest, paymentMethod, totalAmount } = req.body;
    // Validate required fields
    if (!roomId || !roomName || !name || !surname || !email || !address || !phone || !checkIn || !checkOut || !paymentMethod || !totalAmount) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required',
        missing: Object.entries({ roomId, roomName, name, surname, email, address, phone, checkIn, checkOut, paymentMethod, totalAmount })
          .filter(([k, v]) => !v).map(([k]) => k)
      });
    }
    if (paymentMethod !== 'reserve') {
      return res.status(400).json({ success: false, message: 'Only reserve payment method is supported.' });
    }
    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);
    if (isNaN(checkInDate.getTime()) || isNaN(checkOutDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid date format. Use YYYY-MM-DD.' });
    }
    if (checkOutDate <= checkInDate) {
      return res.status(400).json({ success: false, message: 'Check-out date must be after check-in date' });
    }
    // Check for conflicting bookings
    const conflictingBooking = await Booking.findOne({
      roomId,
      $or: [
        { checkIn: { $lt: checkOutDate }, checkOut: { $gt: checkInDate } }
      ]
    });
    if (conflictingBooking) {
      return res.status(409).json({ success: false, message: 'Room is already booked for the selected dates' });
    }
    // Save booking
    const newBooking = new Booking({
      roomId,
      roomName,
      name,
      surname,
      email,
      address,
      phone,
      checkIn: checkInDate,
      checkOut: checkOutDate,
      specialRequest,
      paymentMethod,
      totalAmount,
      status: 'Pending Payment'
    });
    const savedBooking = await newBooking.save();
    
    // Generate booking access token
    const bookingToken = generateBookingToken(savedBooking);
    
    // Generate secure booking reference
    const bookingReference = generateBookingReference(savedBooking._id);
    
    // Send booking confirmation with access token
    try {
      await notificationService.sendBookingConfirmationWithToken(savedBooking, bookingToken, bookingReference);
      console.log(`✅ Booking confirmation sent to ${savedBooking.email}`);
    } catch (emailError) {
      console.error('❌ Failed to send booking confirmation email:', emailError);
      // Don't fail the booking creation if email fails
    }
    
    return res.status(201).json({
      success: true,
      message: 'Booking created successfully. Check your email for payment instructions.',
      data: { 
        bookingId: savedBooking._id, 
        bookingReference: bookingReference,
        ...savedBooking.toObject()
      }
    });
  } catch (error) {
    console.error('Booking creation error:', error);
    return res.status(500).json({ success: false, message: 'Server error while creating booking' });
  }
};

/**
 * Generate secure booking access token
 * @param {Object} booking - Booking object
 * @returns {string} JWT token
 */
const generateBookingToken = (booking) => {
  const payload = {
    bookingId: booking._id,
    email: booking.email,
    totalAmount: booking.totalAmount,
    guestName: `${booking.name} ${booking.surname}`,
    type: 'booking_access',
    // Token expires 14 days after check-out date or 30 days from creation, whichever is longer
    exp: Math.floor(Math.max(
      new Date(booking.checkOut).getTime() + (14 * 24 * 60 * 60 * 1000), // 14 days after checkout
      Date.now() + (30 * 24 * 60 * 60 * 1000) // 30 days from now
    ) / 1000),
    iat: Math.floor(Date.now() / 1000)
  };
  
  return jwt.sign(payload, process.env.JWT_SECRET);
};

/**
 * Generate human-readable booking reference
 * @param {string} bookingId - MongoDB booking ID
 * @returns {string} Booking reference
 */
const generateBookingReference = (bookingId) => {
  const timestamp = Date.now().toString().slice(-6);
  const randomStr = crypto.randomBytes(2).toString('hex').toUpperCase();
  const idSuffix = bookingId.toString().slice(-4).toUpperCase();
  return `BK${timestamp}${randomStr}${idSuffix}`;
};

/**
 * Access booking using reference and email (alternative to token)
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 */
exports.accessBookingByReference = async (req, res) => {
  try {
    const { bookingReference, email } = req.body;
    
    if (!bookingReference || !email) {
      return res.status(400).json({
        success: false,
        message: 'Booking reference and email are required'
      });
    }
    
    // Find booking by email (since we don't store reference in DB)
    const booking = await Booking.findOne({ 
      email: email.toLowerCase().trim() 
    }).sort({ createdAt: -1 }); // Get most recent booking
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'No booking found with that email address'
      });
    }
    
    // Generate new access token
    const bookingToken = generateBookingToken(booking);
    const generatedReference = generateBookingReference(booking._id);
    
    return res.status(200).json({
      success: true,
      message: 'Booking access granted',
      data: {
        bookingId: booking._id,
        bookingReference: generatedReference,
        token: bookingToken,
        booking: {
          roomName: booking.roomName,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          totalAmount: booking.totalAmount,
          status: booking.status,
          paymentProofUploaded: !!booking.paymentProof.fileName
        }
      }
    });
    
  } catch (error) {
    console.error('Booking access error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error accessing booking'
    });
  }
};

// ...other booking controller methods (get, update, delete) can be added here...
