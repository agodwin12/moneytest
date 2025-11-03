// routes/payment.routes.js
const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { validatePayment, validateTransactionId } = require('../middleware/validation');


// ═══════════════════════════════════════════════════════════════════════
// PAYMENT ROUTES
// Base URL: /api/payments
// ═══════════════════════════════════════════════════════════════════════



router.post('/initiate', validatePayment, paymentController.initiatePayment);


router.get('/:id', validateTransactionId, paymentController.getTransaction);


router.get('/', paymentController.getTransactions);


router.get('/:id/verify', validateTransactionId, paymentController.verifyTransaction);

module.exports = router;