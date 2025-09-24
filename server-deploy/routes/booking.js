const express = require("express");
const router = express.Router();
const Booking = require("../models/booking");
const notificationService = require("../services/notificationService");
const bookingController = require("../controllers/bookingController");

// ✅ Create a new booking
router.post("/", bookingController.createBooking);

// ✅ Get booking by reference and email
router.post("/lookup", bookingController.getBookingByReference);


// ✅ Get all bookings
router.get("/", async (req, res) => {
  try {
    const { roomId, email, page = 1, limit = 10 } = req.query;

    let query = {};

    // Filter by roomId if provided
    if (roomId) {
      query.roomId = parseInt(roomId);
    }

    // Filter by email if provided
    if (email) {
      query.email = email.toLowerCase();
    }

    const skip = (page - 1) * limit;

    const bookings = await Booking.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Booking.countDocuments(query);

    res.json({
      success: true,
      data: bookings,
      pagination: {
        current: parseInt(page),
        total: Math.ceil(total / limit),
        totalBookings: total
      }
    });
  } catch (error) {
    console.error("Error fetching bookings:", error);
    res.status(500).json({
      success: false,
      message: "Server error while fetching bookings"
    });
  }
});

// ✅ Get a single booking by ID
router.get("/:id", async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    res.json({
      success: true,
      data: booking
    });
  } catch (error) {
    console.error("Error fetching booking:", error);
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID format"
      });
    }
    res.status(500).json({
      success: false,
      message: "Server error while fetching booking"
    });
  }
});

// ✅ Update a booking by ID
router.put("/:id", async (req, res) => {
  try {
    const { roomId, name, surname, email, address, checkIn, checkOut } = req.body;

    // Check if booking exists
    const existingBooking = await Booking.findById(req.params.id);
    if (!existingBooking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    // Validate dates if provided
    if (checkIn && checkOut) {
      const checkInDate = new Date(checkIn);
      const checkOutDate = new Date(checkOut);

      if (checkOutDate <= checkInDate) {
        return res.status(400).json({
          success: false,
          message: "Check-out date must be after check-in date"
        });
      }
    }

    const updatedBooking = await Booking.findByIdAndUpdate(
      req.params.id,
      { roomId, name, surname, email, address, checkIn, checkOut },
      { new: true, runValidators: true }
    );

    // Send update notification (non-blocking)
    notificationService.sendBookingUpdateNotification(updatedBooking, existingBooking)
      .then(result => {
        console.log('📧 Update notification result:', result);
      })
      .catch(error => {
        console.error('❌ Update notification error:', error);
      });

    res.json({
      success: true,
      data: updatedBooking,
      message: "Booking updated successfully"
    });
  } catch (error) {
    console.error("Error updating booking:", error);
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors
      });
    }
    res.status(500).json({
      success: false,
      message: "Server error while updating booking"
    });
  }
});

// ✅ Delete a booking by ID
router.delete("/:id", async (req, res) => {
  try {
    const deletedBooking = await Booking.findByIdAndDelete(req.params.id);

    if (!deletedBooking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    // Send cancellation notification (non-blocking)
    notificationService.sendBookingCancellationNotification(deletedBooking)
      .then(result => {
        console.log('📧 Cancellation notification result:', result);
      })
      .catch(error => {
        console.error('/Cancellation notification error:', error);
      });

    res.json({
      success: true,
      message: "Booking deleted successfully",
      data: { id: req.params.id }
    });
  } catch (error) {
    console.error("Error deleting booking:", error);
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID format"
      });
    }
    res.status(500).json({
      success: false,
      message: "Server error while deleting booking"
    });
  }
});

module.exports = router;
