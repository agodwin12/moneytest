const { Sequelize } = require('sequelize');
require('dotenv').config();

// Create database connection
const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
        host: process.env.DB_HOST,
        port: process.env.DB_PORT,
        dialect: 'mysql',
        logging: false, // Set to console.log to see SQL queries
        pool: {
            max: 5,      // Maximum connections in pool
            min: 0,      // Minimum connections
            acquire: 30000, // Maximum time to get connection
            idle: 10000  // Maximum time connection can be idle
        }
    }
);

// Test connection
sequelize.authenticate()
    .then(() => console.log('✅ Database connected successfully'))
    .catch(err => console.error('❌ Unable to connect to database:', err));

module.exports = sequelize;