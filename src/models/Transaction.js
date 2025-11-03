const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Define Transaction model
const Transaction = sequelize.define('Transaction', {
    // Primary key
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },

    // User who initiated transaction
    userId: {
        type: DataTypes.UUID,
        allowNull: true, // For now, we don't have user auth
        field: 'user_id'
    },

    // Maviance Payment Transaction Number (returned after collection)
    ptn: {
        type: DataTypes.STRING(100),
        allowNull: true,
        unique: true
    },

    // Quote ID from Maviance
    quoteId: {
        type: DataTypes.STRING(100),
        allowNull: true,
        field: 'quote_id'
    },

    // Transaction details
    amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        validate: {
            min: 100,  // Minimum 100 XAF
            max: 1000000 // Maximum 1 million XAF
        }
    },

    // Fees charged by provider
    fees: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0
    },

    // Total amount (amount + fees)
    totalAmount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true,
        field: 'total_amount'
    },

    // Phone number to debit from
    phoneNumber: {
        type: DataTypes.STRING(20),
        allowNull: false,
        field: 'phone_number',
        validate: {
            is: /^237[0-9]{9}$/  // Cameroon phone format
        }
    },

    // Service ID (MTN, Orange, etc.)
    serviceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'service_id'
    },

    // Transaction status
    status: {
        type: DataTypes.ENUM(
            'INITIATED',
            'QUOTE_REQUESTED',
            'PENDING',
            'SUCCESS',
            'FAILED',
            'TIMEOUT'
        ),
        defaultValue: 'INITIATED'
    },

    errorCode: {
        type: DataTypes.STRING(20),
        allowNull: true,
        field: 'error_code'
    },

    errorMessage: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'error_message'
    },

    completedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: 'completed_at'
    }
}, {
    tableName: 'transactions',
    timestamps: true, // Adds createdAt and updatedAt automatically
    underscored: true // Use snake_case for auto-generated fields
});

// Sync model with database (creates table if doesn't exist)
Transaction.sync({ alter: true })
    .then(() => console.log('✅ Transaction table synced'))
    .catch(err => console.error('❌ Error syncing Transaction table:', err));

module.exports = Transaction;