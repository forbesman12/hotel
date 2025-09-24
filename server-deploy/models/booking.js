const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema({
  roomId: {
    type: Number,
    required: [true, "Room ID is required"],
    min: [1, "Room ID must be a positive number"],
  },
  roomName: {
    type: String,
    required: [true, "Room name is required"],
    trim: true,
    maxlength: [100, "Room name cannot exceed 100 characters"],
  },
  name: {
    type: String,
    required: [true, "Name is required"],
    trim: true,
    minlength: [2, "Name must be at least 2 characters long"],
    maxlength: [50, "Name cannot exceed 50 characters"],
  },
  surname: {
    type: String,
    required: [true, "Surname is required"],
    trim: true,
    minlength: [2, "Surname must be at least 2 characters long"],
    maxlength: [50, "Surname cannot exceed 50 characters"],
  },
  email: {
    type: String,
    required: [true, "Email is required"],
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, "Please enter a valid email address"],
  },
  address: {
    type: String,
    required: [true, "Address is required"],
    trim: true,
    minlength: [10, "Address must be at least 10 characters long"],
  },
  checkIn: {
    type: Date,
    required: [true, "Check-in date is required"],
  },
  checkOut: {
    type: Date,
    required: [true, "Check-out date is required"],
  },
  status: {
    type: String,
    enum: ['Pending Payment', 'Confirmed', 'Payment Failed', 'Cancelled', 'Reserved'],
    default: 'Pending Payment',
  },
  phone: {
    type: String,
    required: [true, "Phone number is required"],
    trim: true,
    minlength: [7, "Phone number must be at least 7 digits"],
    maxlength: [20, "Phone number cannot exceed 20 digits"],
  },
  specialRequest: {
    type: String,
    trim: true,
    maxlength: [500, "Special request cannot exceed 500 characters"],
  },
  paymentMethod: {
    type: String,
    enum: ['reserve', 'credit_card', 'paypal'],
    default: 'reserve',
  },
  totalAmount: {
    type: Number,
    required: [true, "Total amount is required"],
    min: [0, "Total amount must be positive"],
  },
  bookingReference: {
    type: String,
    unique: true,
    required: [true, "Booking reference is required"],
    trim: true,
    maxlength: [20, "Booking reference cannot exceed 20 characters"],
  },
  paymentVerification: {
    method: {
      type: String,
      enum: ['stripe', 'bank_transfer'],
      default: null,
    },
    verifiedBy: {
      type: String,
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    paymentReference: {
      type: String,
      default: null,
    },
    bankTransactionId: {
      type: String,
      default: null,
    },
    verificationNotes: {
      type: String,
      maxlength: [500, "Verification notes cannot exceed 500 characters"],
      default: null,
    },
  },
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Custom validation to ensure checkOut is after checkIn
bookingSchema.pre('save', function(next) {
  if (this.checkOut <= this.checkIn) {
    return next(new Error('Check-out date must be after check-in date'));
  }
  next();
});

// Virtual for duration of stay
bookingSchema.virtual('duration').get(function() {
  return Math.ceil((this.checkOut - this.checkIn) / (1000 * 60 * 60 * 24));
});

module.exports = mongoose.model("Booking", bookingSchema);
