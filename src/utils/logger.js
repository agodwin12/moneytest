class Logger {
    static info(message, data = {}) {
        console.log(`ℹ️  [INFO] ${new Date().toISOString()} - ${message}`, data);
    }

    static error(message, error = {}) {
        console.error(`❌ [ERROR] ${new Date().toISOString()} - ${message}`, error);
    }

    static success(message, data = {}) {
        console.log(`✅ [SUCCESS] ${new Date().toISOString()} - ${message}`, data);
    }

    static warn(message, data = {}) {
        console.warn(`⚠️  [WARN] ${new Date().toISOString()} - ${message}`, data);
    }
}

module.exports = Logger;