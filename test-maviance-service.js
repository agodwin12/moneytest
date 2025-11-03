require('dotenv').config();
const mavianceService = require('./src/services/mavianceService');
const Logger = require('./src/utils/logger');

async function testMavianceService() {
    console.log('\n========== TESTING MAVIANCE SERVICE ==========\n');

    // Test configuration
    const SERVICE_ID = 20052; // MTN Mobile Money (from your .env)
    const TEST_PHONE = '237677389120'; // Replace with actual test phone number
    const TEST_AMOUNT = 5000; // 100 XAF

    try {
        // TEST 1: Get Service Info
        console.log('\n--- TEST 1: Get Service Info ---\n');
        const serviceInfo = await mavianceService.getServiceInfo(SERVICE_ID);

        if (!serviceInfo.success) {
            Logger.error('Service info test failed', serviceInfo.error);
            return;
        }

        Logger.success('Service info retrieved');
        console.log('Service Name:', serviceInfo.data.title);
        console.log('Service Type:', serviceInfo.data.type);
        console.log('Status:', serviceInfo.data.status);
        console.log('Country:', serviceInfo.data.country);

        // Get payItemId for next steps
        const payItemId = serviceInfo.data.payItemId;
        console.log('\nPayment Item ID:', payItemId);

        // TEST 2: Request Quote
        console.log('\n--- TEST 2: Request Quote ---\n');
        const quote = await mavianceService.requestQuote(payItemId, TEST_AMOUNT);

        if (!quote.success) {
            Logger.error('Quote test failed', quote.error);
            return;
        }

        Logger.success('Quote received');
        console.log('Amount:', quote.data.amount, 'XAF');
        console.log('Fees:', quote.data.fees, 'XAF');
        console.log('Total Amount:', quote.data.totalAmount, 'XAF');
        console.log('Quote ID:', quote.data.quoteId);

        // TEST 3: Initiate Collection
        console.log('\n--- TEST 3: Initiate Collection ---\n');
        console.log('⚠️  WARNING: This will send a real payment prompt to the phone!');
        console.log('Phone number:', TEST_PHONE);
        console.log('\nWaiting 3 seconds... (Cancel with Ctrl+C if needed)');

        await mavianceService.sleep(3000);

        const collectionData = {
            quoteId: quote.data.quoteId,
            phoneNumber: TEST_PHONE,
            email: 'test@example.com',
            customerName: 'Test Customer',
            transactionId: `TEST-${Date.now()}` // Unique transaction ID
        };

        const collection = await mavianceService.initiateCollection(collectionData);

        if (!collection.success) {
            Logger.error('Collection test failed', collection.error);
            return;
        }

        Logger.success('Collection initiated');
        console.log('PTN:', collection.data.ptn);
        console.log('Status:', collection.data.status);
        console.log('Message:', collection.data.message);

        // TEST 4: Poll Transaction Status
        console.log('\n--- TEST 4: Poll Transaction Status ---\n');
        console.log('🔄 Checking transaction status...');
        console.log('Please confirm on your phone (you have 2 minutes)\n');

        const finalStatus = await mavianceService.pollTransactionStatus(
            collection.data.ptn,
            12,  // 12 attempts
            10000 // 10 seconds between attempts
        );

        if (!finalStatus.success) {
            Logger.error('Status polling failed', finalStatus.error);
            return;
        }

        console.log('\n--- FINAL RESULT ---');
        console.log('PTN:', finalStatus.data.ptn);
        console.log('Status:', finalStatus.data.status);
        console.log('Amount:', finalStatus.data.amount, 'XAF');

        if (finalStatus.data.status === 'SUCCESS') {
            Logger.success('✅ TRANSACTION SUCCESSFUL!');
        } else {
            Logger.error('❌ TRANSACTION FAILED');
            console.log('Error Code:', finalStatus.data.errorCode);
            console.log('Error Message:',
                mavianceService.getErrorMessage(finalStatus.data.errorCode)
            );
        }

    } catch (error) {
        Logger.error('Test failed with exception', error);
    }
}

// Run the test
testMavianceService()
    .then(() => {
        console.log('\n========== TEST COMPLETED ==========\n');
        process.exit(0);
    })
    .catch(error => {
        Logger.error('Test suite failed', error);
        process.exit(1);
    });