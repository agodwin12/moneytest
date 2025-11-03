// middleware/validation.js
const Logger = require('../utils/logger');


const validatePayment = (req, res, next) => {
    const { phoneNumber, amount, serviceId } = req.body;

    // Check required fields
    if (!phoneNumber) {
        return res.status(400).json({
            success: false,
            message: 'Phone number is required'
        });
    }

    if (!amount) {
        return res.status(400).json({
            success: false,
            message: 'Amount is required'
        });
    }

    if (!serviceId) {
        return res.status(400).json({
            success: false,
            message: 'Service ID is required'
        });
    }

    // Validate phone number format (Cameroon)
    const phoneRegex = /^(237)?6[0-9]{8}$/;
    const cleanPhone = phoneNumber.replace(/\s+/g, '');

    if (!phoneRegex.test(cleanPhone)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid phone number format. Expected: 6XXXXXXXX or 2376XXXXXXXX'
        });
    }

    // Validate amount
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Amount must be a positive number'
        });
    }

    // Validate minimum amount (100 XAF)
    if (parsedAmount < 100) {
        return res.status(400).json({
            success: false,
            message: 'Minimum amount is 100 XAF'
        });
    }

    // Validate maximum amount (1,000,000 XAF)
    if (parsedAmount > 1000000) {
        return res.status(400).json({
            success: false,
            message: 'Maximum amount is 1,000,000 XAF'
        });
    }

    // Validate serviceId
    const parsedServiceId = parseInt(serviceId);
    if (isNaN(parsedServiceId)) {
        return res.status(400).json({
            success: false,
            message: 'Service ID must be a valid number'
        });
    }

    // Log validation success
    Logger.info('Payment validation passed', {
        phoneNumber: cleanPhone,
        amount: parsedAmount,
        serviceId: parsedServiceId
    });

    next();
};


const validateTransactionId = (req, res, next) => {
    const { id } = req.params;

    if (!id) {
        return res.status(400).json({
            success: false,
            message: 'Transaction ID is required'
        });
    }

    // Check if ID is a valid number
    const parsedId = parseInt(id);
    if (isNaN(parsedId) || parsedId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid transaction ID format'
        });
    }

    next();
};


const validateTransactionQuery = (req, res, next) => {
    const { limit } = req.query;

    if (limit) {
        const parsedLimit = parseInt(limit);
        if (isNaN(parsedLimit) || parsedLimit <= 0 || parsedLimit > 100) {
            return res.status(400).json({
                success: false,
                message: 'Limit must be a number between 1 and 100'
            });
        }
    }

    next();
};

module.exports = {
    validatePayment,
    validateTransactionId,
    validateTransactionQuery
};