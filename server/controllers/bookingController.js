// Booking Controller - Simplified version without JWT tokens
const Booking = require('../models/booking');
const notificationService = require('../services/notificationService');
const crypto = require('crypto');

// Create a new booking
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
    
    // Check for room availability - only check for confirmed AND paid bookings
    console.log(`🔍 Checking room availability for room: ${roomId}, dates: ${checkInDate.toDateString()} to ${checkOutDate.toDateString()}`);
    
    const conflictingBookings = await Booking.find({
      roomId: roomId,
      // Date overlap: existing booking overlaps with new booking dates
      $and: [
        { checkIn: { $lt: checkOutDate } },
        { checkOut: { $gt: checkInDate } }
      ],
      // Only check bookings that are confirmed (paid)
      status: 'Confirmed'
    });
    
    console.log(`📊 Found ${conflictingBookings.length} conflicting confirmed and paid bookings`);
    
    if (conflictingBookings.length > 0) {
      const conflictDetails = conflictingBookings.map(booking => ({
        bookingId: booking._id,
        bookingReference: booking.bookingReference,
        guest: `${booking.name} ${booking.surname}`,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        status: booking.status
      }));
      
      console.log('❌ Conflicting booking details:', conflictDetails);
      
      return res.status(409).json({ 
        success: false, 
        message: 'This room is already booked and paid for these dates.',
        error: 'ROOM_UNAVAILABLE',
        details: {
          requestedRoom: roomId,
          requestedDates: {
            checkIn: checkInDate,
            checkOut: checkOutDate
          },
          conflictingBookings: conflictDetails
        }
      });
    }
    
    console.log('✅ Room is available - no confirmed and paid bookings conflict');
    
    // Generate secure booking reference first
    const tempId = new Date().getTime().toString() + Math.random().toString(36).substr(2, 9);
    const bookingReference = generateBookingReference(tempId);
    
    // Save booking with reference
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
      bookingReference,
      status: 'Pending Payment'
    });
    
    const savedBooking = await newBooking.save();
    
    // Send booking confirmation with bank transfer instructions
    try {
      await notificationService.sendBookingConfirmationWithBankTransfer(savedBooking, bookingReference);
      console.log(`✅ Booking confirmation with bank transfer instructions sent to ${savedBooking.email}`);
    } catch (emailError) {
      console.error('❌ Failed to send booking confirmation email:', emailError);
      // Don't fail the booking creation if email fails
    }
    
    // Send admin notification
    try {
      await notificationService.sendAdminBookingNotification(savedBooking, bookingReference);
      console.log(`✅ Admin notification sent to ${process.env.ADMIN_EMAIL}`);
    } catch (emailError) {
      console.error('❌ Failed to send admin notification email:', emailError);
      // Don't fail the booking creation if email fails
    }
    
    return res.status(201).json({
      success: true,
      message: 'Booking created successfully. Check your email for bank transfer payment instructions.',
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
 * Get booking by reference and email (for user lookup)
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 */
exports.getBookingByReference = async (req, res) => {
  try {
    const { bookingReference, email } = req.body;
    
    if (!bookingReference || !email) {
      return res.status(400).json({
        success: false,
        message: 'Booking reference and email are required'
      });
    }
    
    // Find booking by email (we can enhance this later to store reference in DB if needed)
    const booking = await Booking.findOne({ 
      email: email.toLowerCase().trim() 
    }).sort({ createdAt: -1 }); // Get most recent booking
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'No booking found with that email address'
      });
    }
    
    const generatedReference = generateBookingReference(booking._id);
    
    return res.status(200).json({
      success: true,
      message: 'Booking found',
      data: {
        bookingId: booking._id,
        bookingReference: generatedReference,
        booking: {
          roomName: booking.roomName,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          totalAmount: booking.totalAmount,
          status: booking.status,
          guestName: `${booking.name} ${booking.surname}`,
          paymentVerified: booking.paymentVerification?.verifiedAt ? true : false
        }
      }
    });
    
  } catch (error) {
    console.error('Booking lookup error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error looking up booking'
    });
  }
};

