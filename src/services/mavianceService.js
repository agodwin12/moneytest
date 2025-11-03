const axios = require('axios');
const MavianceAuth = require('../utils/mavianceAuth');
const Logger = require('../utils/logger');

class MavianceService {
    constructor() {
        this.baseURL = process.env.S3P_URL;

        // Validate on initialization
        if (!this.baseURL) {
            throw new Error('S3P_URL not configured');
        }

        Logger.info('MavianceService initialized', { baseURL: this.baseURL });
    }


    async getServiceInfo(serviceId) {
        try {
            Logger.info('Getting service info', { serviceId });

            // Build the request path
            const path = `/services/${serviceId}`;

            // Generate authorization headers
            const headers = MavianceAuth.generateHeaders('GET', path, null);

            // Make the request
            const response = await axios.get(`${this.baseURL}${path}`, {
                headers,
                timeout: 30000 // 30 second timeout
            });

            Logger.success('Service info retrieved', {
                serviceId,
                serviceName: response.data.title
            });

            return {
                success: true,
                data: response.data
            };

        } catch (error) {
            Logger.error('Failed to get service info', {
                serviceId,
                error: error.message,
                response: error.response?.data
            });

            return {
                success: false,
                error: this.formatError(error)
            };
        }
    }


    async requestQuote(payItemId, amount) {
        try {
            Logger.info('Requesting quote', { payItemId, amount });

            const path = '/quotestd';

            // Build request body
            const body = {
                payItemId: payItemId,
                amount: amount
            };

            // Generate authorization headers
            const headers = MavianceAuth.generateHeaders('POST', path, body);

            // Make the request
            const response = await axios.post(
                `${this.baseURL}${path}`,
                body,
                {
                    headers,
                    timeout: 30000
                }
            );

            const quote = response.data;

            Logger.success('Quote received', {
                quoteId: quote.quoteId,
                amount: quote.priceLocalCur,
                fees: quote.priceLocalCur - amount,
                totalAmount: quote.priceLocalCur
            });

            return {
                success: true,
                data: {
                    quoteId: quote.quoteId,
                    amount: amount,
                    fees: quote.priceLocalCur - amount,
                    totalAmount: quote.priceLocalCur,
                    expiresAt: quote.expiresAt
                }
            };

        } catch (error) {
            Logger.error('Failed to request quote', {
                payItemId,
                amount,
                error: error.message,
                response: error.response?.data
            });

            return {
                success: false,
                error: this.formatError(error)
            };
        }
    }


    async initiateCollection(collectionData) {
        try {
            Logger.info('Initiating collection', {
                quoteId: collectionData.quoteId,
                phoneNumber: collectionData.phoneNumber
            });

            const path = '/collectstd';

            // Build request body
            const body = {
                quoteId: collectionData.quoteId,
                customerPhonenumber: collectionData.phoneNumber,
                customerEmailaddress: collectionData.email || 'customer@example.com',
                customerName: collectionData.customerName || 'Customer',
                serviceNumber: collectionData.phoneNumber, // Phone number to debit FROM
                trid: collectionData.transactionId // Your unique transaction ID
            };

            // Generate authorization headers
            const headers = MavianceAuth.generateHeaders('POST', path, body);

            // Make the request
            const response = await axios.post(
                `${this.baseURL}${path}`,
                body,
                {
                    headers,
                    timeout: 30000
                }
            );

            const collection = response.data;

            Logger.success('Collection initiated', {
                ptn: collection.ptn,
                status: collection.status
            });

            return {
                success: true,
                data: {
                    ptn: collection.ptn,
                    status: collection.status,
                    message: 'Please check your phone and enter your PIN to confirm'
                }
            };

        } catch (error) {
            Logger.error('Failed to initiate collection', {
                error: error.message,
                response: error.response?.data
            });

            return {
                success: false,
                error: this.formatError(error)
            };
        }
    }


    async verifyTransaction(ptn) {
        try {
            Logger.info('Verifying transaction', { ptn });

            const path = `/verifytx?ptn=${ptn}`;

            // Generate authorization headers
            const headers = MavianceAuth.generateHeaders('GET', path, null);

            // Make the request
            const response = await axios.get(
                `${this.baseURL}${path}`,
                {
                    headers,
                    timeout: 30000
                }
            );

            const verification = response.data;

            Logger.info('Transaction status checked', {
                ptn,
                status: verification.status
            });

            return {
                success: true,
                data: {
                    ptn: verification.ptn,
                    status: verification.status,
                    amount: verification.priceLocalCur,
                    timestamp: verification.timestamp,
                    errorCode: verification.errorCode || null,
                    errorMessage: verification.errorMessage || null
                }
            };

        } catch (error) {
            Logger.error('Failed to verify transaction', {
                ptn,
                error: error.message,
                response: error.response?.data
            });

            return {
                success: false,
                error: this.formatError(error)
            };
        }
    }


    async pollTransactionStatus(ptn, maxAttempts = 12, intervalMs = 10000) {
        Logger.info('Starting transaction status polling', {
            ptn,
            maxAttempts,
            intervalMs
        });

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            Logger.info(`Polling attempt ${attempt}/${maxAttempts}`, { ptn });

            // Wait before checking (except first attempt)
            if (attempt > 1) {
                await this.sleep(intervalMs);
            }

            // Check status
            const result = await this.verifyTransaction(ptn);

            if (!result.success) {
                Logger.warn('Status check failed', { attempt, ptn });
                continue;
            }

            const status = result.data.status;

            // If no longer pending, return result
            if (status !== 'PENDING') {
                Logger.success('Final status received', {
                    ptn,
                    status,
                    attempts: attempt
                });

                return result;
            }

            Logger.info('Still pending, continuing to poll...', {
                attempt,
                ptn
            });
        }

        // Timeout reached
        Logger.warn('Polling timeout reached', { ptn, maxAttempts });

        return {
            success: false,
            error: {
                code: 'TIMEOUT',
                message: 'Transaction verification timeout. Please check status manually.'
            }
        };
    }


    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }


    formatError(error) {
        // If Maviance returned an error response
        if (error.response) {
            const data = error.response.data;

            return {
                code: data.code || 'API_ERROR',
                message: data.message || 'An error occurred with the payment provider',
                status: error.response.status,
                details: data
            };
        }

        // If request failed (network error, timeout, etc.)
        if (error.request) {
            return {
                code: 'NETWORK_ERROR',
                message: 'Could not reach payment provider. Please check your connection.',
                details: error.message
            };
        }

        // Other errors
        return {
            code: 'UNKNOWN_ERROR',
            message: error.message || 'An unexpected error occurred',
            details: error
        };
    }


    getErrorMessage(errorCode) {
        const errorMessages = {
            '42001': 'Invalid mobile money number. Please check and try again.',
            '703108': 'Insufficient funds in your mobile money account.',
            '703111': 'You have reached your daily transaction limit.',
            '703112': 'The recipient has reached their daily limit.',
            '703203': 'Invalid PIN entered. Transaction cancelled.',
            '703202': 'You cancelled the transaction.',
            '703201': 'Transaction timeout. You did not confirm in time.',
            '703117': 'Your account is not enabled for this service.',
            '702103': 'Amount exceeds the maximum allowed.',
        };

        return errorMessages[errorCode] || 'Transaction failed. Please try again.';
    }
}

module.exports = new MavianceService();