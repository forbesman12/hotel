const Booking = require('../models/booking');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const notificationService = require('../services/notificationService');

// Initiate payment (for Stripe online payments)
exports.initiatePayment = async (req, res) => {
  try {
    const { bookingId, amount } = req.body;
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    
    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: { name: `Hotel Booking #${bookingId}` },
          unit_amount: Math.round(amount * 100),
        },
        quantity: 1,
      }],
      mode: 'payment',
      success_url: `${process.env.FRONTEND_URL}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL}/payment-cancel?session_id={CHECKOUT_SESSION_ID}`,
      metadata: { bookingId }
    });
    
    return res.json({ 
      success: true, 
      message: 'Payment link created', 
      data: { url: session.url, sessionId: session.id } 
    });
  } catch (error) {
    console.error('Payment initiation error:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Payment gateway error', 
      error: error.message 
    });
  }
};

// Verify Stripe payment
exports.verifyPayment = async (req, res) => {
  try {
    const { reference } = req.params; // reference = session_id
    const session = await stripe.checkout.sessions.retrieve(reference);
    
    if (!session) {
      return res.status(404).json({ success: false, message: 'Payment session not found' });
    }
    
    const bookingId = session.metadata.bookingId;
    const booking = await Booking.findById(bookingId);
    
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    
    if (session.payment_status === 'paid') {
      booking.status = 'Confirmed';
      await booking.save();
      
      // Send payment confirmation email
      try {
        await notificationService.sendPaymentConfirmation(booking);
        console.log(`✅ Payment confirmation sent to ${booking.email}`);
      } catch (emailError) {
        console.error('❌ Failed to send payment confirmation:', emailError);
      }
      
      return res.json({ 
        success: true, 
        message: 'Payment successful, booking confirmed', 
        data: booking 
      });
    } else {
      booking.status = 'Payment Failed';
      await booking.save();
      return res.json({ 
        success: false, 
        message: 'Payment failed', 
        data: booking 
      });
    }
  } catch (error) {
    console.error('Payment verification error:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Payment verification error', 
      error: error.message 
    });
  }
};

// Stripe webhook endpoint
exports.stripeWebhook = async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  
  try {
    event = stripe.webhooks.constructEvent(req.rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return res.status(400).json({ success: false, message: `Webhook Error: ${err.message}` });
  }
  
  // Handle successful payment
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const bookingId = session.metadata.bookingId;
    const booking = await Booking.findById(bookingId);
    
    if (booking) {
      booking.status = 'Confirmed';
      await booking.save();
      
      // Send payment confirmation email
      try {
        await notificationService.sendPaymentConfirmation(booking);
        console.log(`✅ Payment confirmation sent via webhook to ${booking.email}`);
      } catch (emailError) {
        console.error('❌ Failed to send payment confirmation via webhook:', emailError);
      }
    }
  }
  
  res.json({ received: true });
};

// Admin route: Verify bank transfer payment manually
exports.verifyBankTransfer = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { 
      verifiedBy, 
      paymentReference, 
      bankTransactionId, 
      verificationNotes,
      adminKey 
    } = req.body;
    
    // Basic admin authentication (you can enhance this)
    if (adminKey !== process.env.ADMIN_KEY) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Invalid admin key'
      });
    }
    
    // Validate required fields
    if (!verifiedBy || !paymentReference) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: verifiedBy and paymentReference are required'
      });
    }
    
    // Find booking
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }
    
    // Check if already paid
    if (booking.status === 'Confirmed' || booking.status === 'Paid') {
      return res.status(400).json({
        success: false,
        message: 'Booking is already marked as paid'
      });
    }
    
    // Update booking status and add payment verification info
    booking.status = 'Confirmed';
    booking.paymentVerification = {
      method: 'bank_transfer',
      verifiedBy: verifiedBy,
      verifiedAt: new Date(),
      paymentReference: paymentReference,
      bankTransactionId: bankTransactionId,
      verificationNotes: verificationNotes
    };
    
    await booking.save();
    
    // Send payment confirmation email to user
    try {
      await notificationService.sendPaymentConfirmation(booking);
      console.log(`✅ Payment confirmation sent to ${booking.email}`);
    } catch (emailError) {
      console.error('❌ Failed to send payment confirmation:', emailError);
    }
    
    return res.status(200).json({
      success: true,
      message: 'Bank transfer payment verified and booking confirmed',
      data: {
        bookingId: booking._id,
        status: booking.status,
        paymentVerification: booking.paymentVerification,
        guestEmail: booking.email
      }
    });
    
  } catch (error) {
    console.error('Bank transfer verification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error verifying bank transfer payment'
    });
  }
};
