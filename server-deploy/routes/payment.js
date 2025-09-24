const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');

// POST /api/payments/initiate - Create Stripe payment session
router.post('/initiate', paymentController.initiatePayment);

// GET /api/payments/verify/:reference - Verify Stripe payment status
router.get('/verify/:reference', paymentController.verifyPayment);

// POST /api/payments/webhook - Stripe webhook for payment confirmations
router.post('/webhook', express.raw({ type: 'application/json' }), paymentController.stripeWebhook);

// POST /api/payments/verify-bank-transfer/:bookingId - Admin route to verify bank transfer
router.post('/verify-bank-transfer/:bookingId', paymentController.verifyBankTransfer);

module.exports = router;
