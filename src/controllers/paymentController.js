const transactionService = require('../services/transactionService');
const Logger = require('../utils/logger');

class PaymentController {

    async initiatePayment(req, res) {
        try {
            Logger.info('Payment initiation request received', req.body);

            const { phoneNumber, amount, serviceId, email, customerName } = req.body;

            // Validate required fields
            if (!phoneNumber || !amount || !serviceId) {
                return res.status(400).json({
                    success: false,
                    message: 'Missing required fields: phoneNumber, amount, serviceId'
                });
            }

            // Process payment
            const result = await transactionService.processPayment({
                phoneNumber,
                amount: parseFloat(amount),
                serviceId: parseInt(serviceId),
                email,
                customerName
            });

            if (result.success) {
                return res.status(200).json({
                    success: true,
                    message: 'Payment successful',
                    transaction: {
                        id: result.transaction.id,
                        ptn: result.transaction.ptn,
                        amount: result.transaction.amount,
                        fees: result.transaction.fees,
                        totalAmount: result.transaction.totalAmount,
                        status: result.transaction.status,
                        createdAt: result.transaction.createdAt
                    }
                });
            } else {
                return res.status(400).json({
                    success: false,
                    message: result.message || 'Payment failed',
                    transaction: {
                        id: result.transaction.id,
                        status: result.transaction.status,
                        errorCode: result.transaction.errorCode,
                        errorMessage: result.transaction.errorMessage
                    }
                });
            }

        } catch (error) {
            Logger.error('Payment initiation failed', error);

            return res.status(500).json({
                success: false,
                message: error.message || 'Internal server error'
            });
        }
    }


    async getTransaction(req, res) {
        try {
            const { id } = req.params;

            const transaction = await transactionService.getTransaction(id);

            return res.status(200).json({
                success: true,
                transaction
            });

        } catch (error) {
            Logger.error('Failed to get transaction', error);

            return res.status(404).json({
                success: false,
                message: error.message
            });
        }
    }


    async getTransactions(req, res) {
        try {
            const { status, phoneNumber, limit } = req.query;

            const transactions = await transactionService.getTransactions({
                status,
                phoneNumber,
                limit: parseInt(limit) || 50
            });

            return res.status(200).json({
                success: true,
                count: transactions.length,
                transactions
            });

        } catch (error) {
            Logger.error('Failed to get transactions', error);

            return res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }


    async verifyTransaction(req, res) {
        try {
            const { id } = req.params;

            const result = await transactionService.verifyTransactionStatus(id);

            return res.status(200).json({
                success: true,
                transaction: result.transaction
            });

        } catch (error) {
            Logger.error('Failed to verify transaction', error);

            return res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }
}

module.exports = new PaymentController();