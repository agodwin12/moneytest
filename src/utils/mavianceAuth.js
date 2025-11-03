const crypto = require('crypto');
const Logger = require('./logger');

class MavianceAuth {
    /**
     * Generates S3P Authorization headers for Maviance API requests
     *
     * @param {string} method - HTTP method (GET, POST, PUT, DELETE)
     * @param {string} path - URL path (e.g., "/quotestd")
     * @param {object|null} body - Request body (null for GET requests)
     * @returns {object} Headers object with Authorization, Timestamp, and Nonce
     */
    static generateHeaders(method, path, body = null) {
        try {
            // Step 1: Generate timestamp (seconds since epoch)
            const timestamp = Math.floor(Date.now() / 1000);

            Logger.info('Generating S3P headers', { method, path, timestamp });

            // Step 2: Generate nonce (random string for uniqueness)
            const nonce = this.generateNonce();

            // Step 3: Prepare body string
            // - If body exists, stringify it
            // - If GET request, use empty string
            const bodyString = body ? JSON.stringify(body) : '';

            // Step 4: Create the signature
            const signature = this.createSignature(
                method,
                path,
                timestamp,
                nonce,
                bodyString
            );

            // Step 5: Build the Authorization header
            const authHeader = `S3P ${process.env.S3P_KEY}:${signature}`;

            // Step 6: Return all required headers
            const headers = {
                'Authorization': authHeader,
                'X-S3P-Timestamp': timestamp.toString(),
                'X-S3P-Nonce': nonce,
                'Content-Type': 'application/json'
            };

            Logger.info('S3P headers generated successfully');

            return headers;

        } catch (error) {
            Logger.error('Error generating S3P headers', error);
            throw new Error('Failed to generate authorization headers');
        }
    }

    /**
     * Creates the HMAC-SHA256 signature
     *
     * This is the heart of S3P authorization
     *
     * @param {string} method - HTTP method
     * @param {string} path - URL path
     * @param {number} timestamp - Unix timestamp
     * @param {string} nonce - Random nonce
     * @param {string} body - Stringified request body
     * @returns {string} Hex-encoded signature
     */
    static createSignature(method, path, timestamp, nonce, body) {
        const signatureString = [
            method.toUpperCase(),  // GET, POST, PUT, DELETE
            path,                  // /quotestd, /collectstd, etc.
            timestamp,             // 1678901234
            nonce,                 // a1b2c3d4e5f6
            body                   // {"payItemId":"12345"} or empty string
        ].join('\n');

        Logger.info('Signature string created', {
            preview: signatureString.substring(0, 100) + '...'
        });


        const signature = crypto
            .createHmac('sha256', process.env.S3P_SECRET)
            .update(signatureString)
            .digest('hex');  // Convert to hexadecimal string

        Logger.info('HMAC signature created', {
            signatureLength: signature.length
        });

        return signature;
    }


    static generateNonce() {
        // Generate 16 random bytes, convert to hex (32 characters)
        return crypto.randomBytes(16).toString('hex');
    }




    static validateCredentials() {
        if (!process.env.S3P_KEY) {
            throw new Error('S3P_KEY is not set in environment variables');
        }

        if (!process.env.S3P_SECRET) {
            throw new Error('S3P_SECRET is not set in environment variables');
        }

        if (!process.env.S3P_URL) {
            throw new Error('S3P_URL is not set in environment variables');
        }

        Logger.success('S3P credentials validated');
    }
}

module.exports = MavianceAuth;