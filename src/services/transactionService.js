const Transaction = require('../models/Transaction');
const mavianceService = require('./mavianceService');
const Logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

class TransactionService {

    async processPayment(paymentData) {
        let transaction = null;

        try {
            Logger.info('Starting payment process', {
                phoneNumber: paymentData.phoneNumber,
                amount: paymentData.amount
            });

            // STEP 0: Validate input
            this.validatePaymentData(paymentData);

            // STEP 1: Create transaction record (Status: INITIATED)
            transaction = await this.createTransaction(paymentData);
            Logger.info('Transaction created', { id: transaction.id });

            // STEP 2: Get service information
            const serviceInfo = await mavianceService.getServiceInfo(paymentData.serviceId);

            if (!serviceInfo.success) {
                throw new Error('Failed to get service information: ' + serviceInfo.error.message);
            }

            const payItemId = serviceInfo.data.payItemId;
            Logger.info('Service info retrieved', { payItemId });

            // STEP 3: Request quote (get fees)
            await this.updateTransactionStatus(transaction.id, 'QUOTE_REQUESTED');

            const quote = await mavianceService.requestQuote(payItemId, paymentData.amount);

            if (!quote.success) {
                await this.handleTransactionError(transaction.id, quote.error);
                throw new Error('Failed to get quote: ' + quote.error.message);
            }

            // Update transaction with quote details
            await transaction.update({
                quoteId: quote.data.quoteId,
                fees: quote.data.fees,
                totalAmount: quote.data.totalAmount
            });

            Logger.info('Quote received', {
                quoteId: quote.data.quoteId,
                totalAmount: quote.data.totalAmount
            });

            // STEP 4: Initiate collection
            const collectionData = {
                quoteId: quote.data.quoteId,
                phoneNumber: paymentData.phoneNumber,
                email: paymentData.email || 'customer@example.com',
                customerName: paymentData.customerName || 'Customer',
                transactionId: transaction.id
            };

            const collection = await mavianceService.initiateCollection(collectionData);

            if (!collection.success) {
                await this.handleTransactionError(transaction.id, collection.error);
                throw new Error('Failed to initiate collection: ' + collection.error.message);
            }

            // Update transaction with PTN
            await transaction.update({
                ptn: collection.data.ptn,
                status: 'PENDING'
            });

            Logger.success('Collection initiated', { ptn: collection.data.ptn });

            // STEP 5: Poll transaction status
            Logger.info('Starting status polling', { ptn: collection.data.ptn });

            const finalStatus = await mavianceService.pollTransactionStatus(
                collection.data.ptn,
                12,    // 12 attempts
                10000  // 10 seconds between attempts
            );

            // STEP 6: Update transaction with final status
            if (finalStatus.success) {
                const status = finalStatus.data.status === 'SUCCESS' ? 'SUCCESS' : 'FAILED';

                await transaction.update({
                    status: status,
                    errorCode: finalStatus.data.errorCode,
                    errorMessage: finalStatus.data.errorMessage,
                    completedAt: new Date()
                });

                Logger.success('Transaction completed', {
                    id: transaction.id,
                    status: status
                });

                return {
                    success: status === 'SUCCESS',
                    transaction: await Transaction.findByPk(transaction.id)
                };
            } else {
                // Timeout or error during polling
                await transaction.update({
                    status: 'TIMEOUT',
                    errorMessage: 'Transaction verification timeout',
                    completedAt: new Date()
                });

                return {
                    success: false,
                    message: 'Transaction timeout. Please check status manually.',
                    transaction: await Transaction.findByPk(transaction.id)
                };
            }

        } catch (error) {
            Logger.error('Payment process failed', {
                error: error.message,
                transactionId: transaction?.id
            });

            // If transaction was created, mark as failed
            if (transaction) {
                await this.handleTransactionError(
                    transaction.id,
                    { message: error.message, code: 'PROCESS_ERROR' }
                );
            }

            throw error;
        }
    }


    async createTransaction(paymentData) {
        try {
            const transaction = await Transaction.create({
                id: uuidv4(),
                amount: paymentData.amount,
                phoneNumber: paymentData.phoneNumber,
                serviceId: paymentData.serviceId,
                status: 'INITIATED'
            });

            Logger.info('Transaction record created', { id: transaction.id });
            return transaction;

        } catch (error) {
            Logger.error('Failed to create transaction', error);
            throw new Error('Failed to create transaction record');
        }
    }


    async updateTransactionStatus(transactionId, status) {
        try {
            await Transaction.update(
                { status },
                { where: { id: transactionId } }
            );

            Logger.info('Transaction status updated', { transactionId, status });

        } catch (error) {
            Logger.error('Failed to update transaction status', error);
        }
    }


    async handleTransactionError(transactionId, error) {
        try {
            await Transaction.update(
                {
                    status: 'FAILED',
                    errorCode: error.code,
                    errorMessage: error.message,
                    completedAt: new Date()
                },
                { where: { id: transactionId } }
            );

            Logger.error('Transaction marked as failed', {
                transactionId,
                errorCode: error.code,
                errorMessage: error.message
            });

        } catch (updateError) {
            Logger.error('Failed to update transaction error', updateError);
        }
    }


    validatePaymentData(paymentData) {
        // Validate phone number (Cameroon format: 237XXXXXXXXX)
        if (!paymentData.phoneNumber) {
            throw new Error('Phone number is required');
        }

        const phoneRegex = /^237[0-9]{9}$/;
        if (!phoneRegex.test(paymentData.phoneNumber)) {
            throw new Error('Invalid phone number format. Must be: 237XXXXXXXXX');
        }

        // Validate amount
        if (!paymentData.amount || paymentData.amount <= 0) {
            throw new Error('Invalid amount. Must be greater than 0');
        }

        if (paymentData.amount < 100) {
            throw new Error('Minimum amount is 100 XAF');
        }

        if (paymentData.amount > 1000000) {
            throw new Error('Maximum amount is 1,000,000 XAF');
        }

        // Validate service ID
        if (!paymentData.serviceId) {
            throw new Error('Service ID is required');
        }

        Logger.info('Payment data validated successfully');
    }


    async getTransaction(transactionId) {
        try {
            const transaction = await Transaction.findByPk(transactionId);

            if (!transaction) {
                throw new Error('Transaction not found');
            }

            return transaction;

        } catch (error) {
            Logger.error('Failed to get transaction', { transactionId, error: error.message });
            throw error;
        }
    }


    async getTransactionByPTN(ptn) {
        try {
            const transaction = await Transaction.findOne({ where: { ptn } });

            if (!transaction) {
                throw new Error('Transaction not found');
            }

            return transaction;

        } catch (error) {
            Logger.error('Failed to get transaction by PTN', { ptn, error: error.message });
            throw error;
        }
    }


    async getTransactions(filters = {}) {
        try {
            const where = {};

            // Filter by status
            if (filters.status) {
                where.status = filters.status;
            }

            // Filter by phone number
            if (filters.phoneNumber) {
                where.phoneNumber = filters.phoneNumber;
            }

            const transactions = await Transaction.findAll({
                where,
                order: [['createdAt', 'DESC']],
                limit: filters.limit || 50
            });

            return transactions;

        } catch (error) {
            Logger.error('Failed to get transactions', error);
            throw error;
        }
    }


    async verifyTransactionStatus(transactionId) {
        try {
            const transaction = await this.getTransaction(transactionId);

            if (!transaction.ptn) {
                throw new Error('Transaction does not have PTN yet');
            }

            Logger.info('Manually verifying transaction', {
                id: transactionId,
                ptn: transaction.ptn
            });

            const result = await mavianceService.verifyTransaction(transaction.ptn);

            if (!result.success) {
                throw new Error('Failed to verify transaction');
            }

            // Update transaction with latest status
            const status = result.data.status === 'SUCCESS' ? 'SUCCESS' :
                result.data.status === 'PENDING' ? 'PENDING' : 'FAILED';

            await transaction.update({
                status: status,
                errorCode: result.data.errorCode,
                errorMessage: result.data.errorMessage,
                completedAt: status !== 'PENDING' ? new Date() : null
            });

            Logger.success('Transaction status verified', {
                id: transactionId,
                status: status
            });

            return {
                success: true,
                transaction: await Transaction.findByPk(transactionId)
            };

        } catch (error) {
            Logger.error('Failed to verify transaction status', {
                transactionId,
                error: error.message
            });
            throw error;
        }
    }
}

module.exports = new TransactionService();
