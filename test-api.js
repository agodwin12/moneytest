// test-api.js - Automated API Testing Script
// Run: node test-api.js

const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
const colors = {
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    reset: '\x1b[0m'
};

let testsPassed = 0;
let testsFailed = 0;
let transactionId = null;

// Helper function to log results
function log(message, type = 'info') {
    const color = {
        success: colors.green,
        error: colors.red,
        warning: colors.yellow,
        info: colors.blue
    }[type] || colors.reset;

    console.log(`${color}${message}${colors.reset}`);
}

function logTest(name, passed, message = '') {
    if (passed) {
        testsPassed++;
        log(`✅ ${name}`, 'success');
    } else {
        testsFailed++;
        log(`❌ ${name}${message ? ': ' + message : ''}`, 'error');
    }
}

// Test functions
async function test1_HealthCheck() {
    log('\n📋 Test 1: Health Check', 'info');
    try {
        const response = await axios.get(`${BASE_URL}/health`);
        logTest('Health check returns 200', response.status === 200);
        logTest('Health check has success field', response.data.success === true);
    } catch (error) {
        logTest('Health check', false, error.message);
    }
}

async function test2_InitiatePaymentSuccess() {
    log('\n📋 Test 2: Initiate Payment (Success)', 'info');
    try {
        const response = await axios.post(`${BASE_URL}/api/payments/initiate`, {
            phoneNumber: '237670000000',
            amount: 1000,
            serviceId: 1,
            email: 'test@example.com',
            customerName: 'John Doe'
        });

        logTest('Payment initiation returns 200', response.status === 200);
        logTest('Response has success field', response.data.success === true);
        logTest('Response has transaction', !!response.data.transaction);
        logTest('Transaction has ID', !!response.data.transaction?.id);

        // Save transaction ID for later tests
        if (response.data.transaction?.id) {
            transactionId = response.data.transaction.id;
            log(`📝 Saved transaction ID: ${transactionId}`, 'info');
        }
    } catch (error) {
        logTest('Payment initiation', false, error.response?.data?.message || error.message);
    }
}

async function test3_ValidationErrors() {
    log('\n📋 Test 3: Validation Errors', 'info');

    // Test missing phone number
    try {
        await axios.post(`${BASE_URL}/api/payments/initiate`, {
            amount: 1000,
            serviceId: 1
        });
        logTest('Missing phone number validation', false, 'Should have failed');
    } catch (error) {
        logTest('Missing phone number validation', error.response?.status === 400);
    }

    // Test invalid phone format
    try {
        await axios.post(`${BASE_URL}/api/payments/initiate`, {
            phoneNumber: '123456',
            amount: 1000,
            serviceId: 1
        });
        logTest('Invalid phone format validation', false, 'Should have failed');
    } catch (error) {
        logTest('Invalid phone format validation', error.response?.status === 400);
    }

    // Test amount too small
    try {
        await axios.post(`${BASE_URL}/api/payments/initiate`, {
            phoneNumber: '237670000000',
            amount: 50,
            serviceId: 1
        });
        logTest('Amount too small validation', false, 'Should have failed');
    } catch (error) {
        logTest('Amount too small validation', error.response?.status === 400);
    }

    // Test amount too large
    try {
        await axios.post(`${BASE_URL}/api/payments/initiate`, {
            phoneNumber: '237670000000',
            amount: 2000000,
            serviceId: 1
        });
        logTest('Amount too large validation', false, 'Should have failed');
    } catch (error) {
        logTest('Amount too large validation', error.response?.status === 400);
    }
}

async function test4_GetTransaction() {
    log('\n📋 Test 4: Get Transaction by ID', 'info');

    if (!transactionId) {
        log('⚠️  Skipping: No transaction ID available', 'warning');
        return;
    }

    try {
        const response = await axios.get(`${BASE_URL}/api/payments/${transactionId}`);
        logTest('Get transaction returns 200', response.status === 200);
        logTest('Response has transaction', !!response.data.transaction);
        logTest('Transaction ID matches', response.data.transaction?.id === transactionId);
    } catch (error) {
        logTest('Get transaction', false, error.response?.data?.message || error.message);
    }

    // Test invalid transaction ID
    try {
        await axios.get(`${BASE_URL}/api/payments/99999`);
        logTest('Invalid transaction ID returns 404', false, 'Should have failed');
    } catch (error) {
        logTest('Invalid transaction ID returns 404', error.response?.status === 404);
    }
}

async function test5_GetTransactions() {
    log('\n📋 Test 5: Get Transaction List', 'info');

    try {
        const response = await axios.get(`${BASE_URL}/api/payments`);
        logTest('Get all transactions returns 200', response.status === 200);
        logTest('Response has transactions array', Array.isArray(response.data.transactions));
        logTest('Response has count', typeof response.data.count === 'number');
    } catch (error) {
        logTest('Get all transactions', false, error.message);
    }

    // Test with filters
    try {
        const response = await axios.get(`${BASE_URL}/api/payments?status=SUCCESS&limit=10`);
        logTest('Filtered transactions returns 200', response.status === 200);
    } catch (error) {
        logTest('Filtered transactions', false, error.message);
    }
}

async function test6_VerifyTransaction() {
    log('\n📋 Test 6: Verify Transaction', 'info');

    if (!transactionId) {
        log('⚠️  Skipping: No transaction ID available', 'warning');
        return;
    }

    try {
        const response = await axios.get(`${BASE_URL}/api/payments/${transactionId}/verify`);
        logTest('Verify transaction returns 200', response.status === 200);
        logTest('Response has transaction', !!response.data.transaction);
    } catch (error) {
        logTest('Verify transaction', false, error.response?.data?.message || error.message);
    }
}

async function test7_Webhooks() {
    log('\n📋 Test 7: Webhooks', 'info');

    // Test payment webhook
    try {
        const response = await axios.post(`${BASE_URL}/api/webhooks/maviance/payment`, {
            ptn: 'CM-20240101-123456',
            status: 'SUCCESSFUL',
            amount: 1000,
            phoneNumber: '237670000000',
            timestamp: new Date().toISOString(),
            signature: 'test_signature'
        });
        logTest('Payment webhook returns 200', response.status === 200);
    } catch (error) {
        logTest('Payment webhook', false, error.message);
    }

    // Test confirmation webhook
    try {
        const response = await axios.post(`${BASE_URL}/api/webhooks/maviance/confirmation`, {
            transactionId: transactionId || 1,
            confirmationCode: 'CONF-123456',
            status: 'CONFIRMED'
        });
        logTest('Confirmation webhook returns 200', response.status === 200);
    } catch (error) {
        logTest('Confirmation webhook', false, error.message);
    }
}

// Run all tests
async function runAllTests() {
    console.log('\n' + '='.repeat(60));
    log('🧪 MAVIANCE PAYMENT API - AUTOMATED TESTS', 'info');
    console.log('='.repeat(60));
    log(`🌐 Testing: ${BASE_URL}`, 'info');
    log(`📅 Started: ${new Date().toLocaleString()}\n`, 'info');

    try {
        await test1_HealthCheck();
        await test2_InitiatePaymentSuccess();
        await test3_ValidationErrors();
        await test4_GetTransaction();
        await test5_GetTransactions();
        await test6_VerifyTransaction();
        await test7_Webhooks();
    } catch (error) {
        log(`\n❌ Fatal error: ${error.message}`, 'error');
    }

    // Summary
    console.log('\n' + '='.repeat(60));
    log('📊 TEST SUMMARY', 'info');
    console.log('='.repeat(60));
    log(`✅ Passed: ${testsPassed}`, 'success');
    log(`❌ Failed: ${testsFailed}`, testsFailed > 0 ? 'error' : 'success');
    log(`📈 Success Rate: ${((testsPassed / (testsPassed + testsFailed)) * 100).toFixed(2)}%`, 'info');
    console.log('='.repeat(60) + '\n');

    // Exit with error code if tests failed
    if (testsFailed > 0) {
        process.exit(1);
    }
}

// Check if server is running
async function checkServer() {
    try {
        await axios.get(`${BASE_URL}/health`, { timeout: 3000 });
        return true;
    } catch (error) {
        return false;
    }
}

// Main
(async () => {
    const serverRunning = await checkServer();

    if (!serverRunning) {
        log('❌ Server is not running!', 'error');
        log(`Please start your server on ${BASE_URL}`, 'warning');
        log('Run: npm start or node server.js', 'info');
        process.exit(1);
    }

    await runAllTests();
})();