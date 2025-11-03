// routes/webhook.routes.js
const express = require('express');
const router = express.Router();
const Logger = require('../utils/logger');
const transactionService = require('../services/transactionService');




router.post('/maviance/payment', async (req, res) => {
    try {
        Logger.info('Maviance webhook received', req.body);

        const { ptn, status, amount, phoneNumber, timestamp, signature } = req.body;

        // Validate webhook signature (IMPORTANT for security)
        const isValid = validateMavianceSignature(req.body, signature);
        if (!isValid) {
            Logger.error('Invalid webhook signature', { body: req.body });
            return res.status(401).json({
                success: false,
                message: 'Invalid signature'
            });
        }

        // Update transaction status based on webhook
        if (ptn) {
            await transactionService.updateTransactionByPTN(ptn, {
                status: mapMavianceStatus(status),
                mavianceStatus: status,
                webhookReceivedAt: new Date()
            });

            Logger.info('Transaction updated from webhook', {
                ptn,
                status,
                amount
            });
        }

        // Always respond with 200 to acknowledge receipt
        return res.status(200).json({
            success: true,
            message: 'Webhook processed'
        });

    } catch (error) {
        Logger.error('Webhook processing failed', error);

        // Still return 200 to prevent retry storms
        return res.status(200).json({
            success: false,
            message: 'Webhook logged, processing failed'
        });
    }
});


router.post('/maviance/confirmation', async (req, res) => {
    try {
        Logger.info('Maviance confirmation webhook received', req.body);

        const { transactionId, confirmationCode, status } = req.body;

        // Update transaction with confirmation
        if (transactionId) {
            await transactionService.updateTransaction(transactionId, {
                confirmationCode,
                confirmedAt: new Date(),
                status: 'CONFIRMED'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Confirmation processed'
        });

    } catch (error) {
        Logger.error('Confirmation webhook processing failed', error);
        return res.status(200).json({
            success: false,
            message: 'Error logged'
        });
    }
});


function validateMavianceSignature(payload, signature) {
    // TODO: Implement actual signature validation
    // This should use your Maviance secret key to verify the signature

    const crypto = require('crypto');
    const secret = process.env.MAVIANCE_WEBHOOK_SECRET;

    if (!secret || !signature) {
        return false;
    }

    // Example HMAC validation (adjust based on Maviance documentation)
    const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(JSON.stringify(payload))
        .digest('hex');

    return signature === expectedSignature;
}


function mapMavianceStatus(mavianceStatus) {
    const statusMap = {
        'SUCCESSFUL': 'SUCCESS',
        'PENDING': 'PENDING',
        'FAILED': 'FAILED',
        'CANCELLED': 'CANCELLED',
        'EXPIRED': 'FAILED',
        'TIMEOUT': 'FAILED'
    };

    return statusMap[mavianceStatus] || 'PENDING';
}

module.exports = router;