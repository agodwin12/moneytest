require('dotenv').config();
const MavianceAuth = require('./src/utils/mavianceAuth');
const Logger = require('./src/utils/logger');

// Test 1: Validate credentials
console.log('\n========== TEST 1: Validate Credentials ==========\n');
try {
    MavianceAuth.validateCredentials();
    Logger.success('Credentials are properly configured');
} catch (error) {
    Logger.error('Credential validation failed', error.message);
    process.exit(1);
}

// Test 2: Generate headers for GET request
console.log('\n========== TEST 2: GET Request Headers ==========\n');
const getHeaders = MavianceAuth.generateHeaders('GET', '/services/20052');
console.log('Headers for GET request:');
console.log(JSON.stringify(getHeaders, null, 2));

// Test 3: Generate headers for POST request
console.log('\n========== TEST 3: POST Request Headers ==========\n');
const postBody = {
    payItemId: "S-112-948-MTNMOMO-20052-200840001-1",
    amount: 1000
};
const postHeaders = MavianceAuth.generateHeaders('POST', '/quotestd', postBody);
console.log('Headers for POST request:');
console.log(JSON.stringify(postHeaders, null, 2));

// Test 4: Show signature components
console.log('\n========== TEST 4: Signature Breakdown ==========\n');
const method = 'POST';
const path = '/collectstd';
const timestamp = Math.floor(Date.now() / 1000);
const nonce = MavianceAuth.generateNonce();
const body = JSON.stringify({ quoteId: "test-123" });

console.log('Signature Components:');
console.log(`Method: ${method}`);
console.log(`Path: ${path}`);
console.log(`Timestamp: ${timestamp}`);
console.log(`Nonce: ${nonce}`);
console.log(`Body: ${body}`);
console.log('\nSignature String:');
console.log(`${method}\n${path}\n${timestamp}\n${nonce}\n${body}`);

const signature = MavianceAuth.createSignature(method, path, timestamp, nonce, body);
console.log(`\nGenerated Signature: ${signature}`);
console.log(`Signature Length: ${signature.length} characters`);

console.log('\n========== ALL TESTS COMPLETED ==========\n');