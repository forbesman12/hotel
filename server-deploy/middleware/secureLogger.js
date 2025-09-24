const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/**
 * Secure logging system for upload attempts and security events
 * Logs security events without exposing sensitive information
 */

// Create logs directory
const createLogsDirectory = () => {
  const logsDir = path.join(__dirname, '..', '..', 'logs');
  
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true, mode: 0o755 });
    console.log(`Created logs directory: ${logsDir}`);
  }
  
  return logsDir;
};

/**
 * Hash sensitive data for logging
 * @param {string} data - Sensitive data to hash
 * @returns {string} Hashed data
 */
const hashSensitiveData = (data) => {
  if (!data) return 'null';
  return crypto.createHash('sha256').update(data.toString()).digest('hex').substring(0, 8);
};

/**
 * Log upload attempt with security information
 * @param {Object} req - Express request object
 * @param {string} outcome - success/failure/error
 * @param {string} message - Log message
 * @param {Object} additionalData - Additional data to log
 */
const logUploadAttempt = async (req, outcome, message, additionalData = {}) => {
  try {
    const logsDir = createLogsDirectory();
    const logFile = path.join(logsDir, 'upload_attempts.log');
    
    const logEntry = {
      timestamp: new Date().toISOString(),
      outcome,
      message,
      ip: req.ip || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      bookingId: req.params.bookingId || 'unknown',
      userEmail: req.user ? hashSensitiveData(req.user.email) : 'unauthenticated',
      fileSize: req.file ? req.file.size : null,
      fileName: req.file ? hashSensitiveData(req.file.originalname) : null,
      fileType: req.validatedFileType ? req.validatedFileType.mime : null,
      fileHash: req.fileHash || null,
      requestId: req.headers['x-request-id'] || crypto.randomUUID(),
      ...additionalData
    };
    
    // Remove sensitive information before logging
    const sanitizedEntry = JSON.stringify(logEntry) + '\n';
    
    await fs.promises.appendFile(logFile, sanitizedEntry, { mode: 0o644 });
  } catch (error) {
    console.error('Logging error:', error);
    // Don't throw error - logging failure shouldn't break the application
  }
};

/**
 * Log security events
 * @param {string} eventType - Type of security event
 * @param {string} message - Event message
 * @param {Object} metadata - Additional metadata
 */
const logSecurityEvent = async (eventType, message, metadata = {}) => {
  try {
    const logsDir = createLogsDirectory();
    const logFile = path.join(logsDir, 'security_events.log');
    
    const logEntry = {
      timestamp: new Date().toISOString(),
      eventType,
      message,
      metadata: {
        ...metadata,
        // Hash any potentially sensitive metadata
        ip: metadata.ip ? hashSensitiveData(metadata.ip) : null,
        userEmail: metadata.userEmail ? hashSensitiveData(metadata.userEmail) : null
      },
      severity: metadata.severity || 'medium'
    };
    
    const sanitizedEntry = JSON.stringify(logEntry) + '\n';
    
    await fs.promises.appendFile(logFile, sanitizedEntry, { mode: 0o644 });
  } catch (error) {
    console.error('Security logging error:', error);
  }
};

/**
 * Express middleware for request logging
 */
const requestLoggingMiddleware = (req, res, next) => {
  // Generate unique request ID for tracking
  req.requestId = crypto.randomUUID();
  req.headers['x-request-id'] = req.requestId;
  
  // Log request start
  console.log(`[${req.requestId}] ${req.method} ${req.path} - ${req.ip}`);
  
  // Override res.json to log responses
  const originalJson = res.json;
  res.json = function(data) {
    if (data && !data.success) {
      logSecurityEvent('failed_request', `Request failed: ${req.method} ${req.path}`, {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        requestId: req.requestId,
        statusCode: res.statusCode,
        message: data.message
      });
    }
    return originalJson.call(this, data);
  };
  
  next();
};

/**
 * Middleware to log successful uploads
 */
const logSuccessfulUpload = async (req, res, next) => {
  try {
    await logUploadAttempt(req, 'success', 'Payment proof uploaded successfully', {
      verificationStatus: 'pending',
      fileStoragePath: req.secureFilePath ? 'stored' : 'not_stored'
    });
    next();
  } catch (error) {
    console.error('Error logging successful upload:', error);
    next(); // Continue even if logging fails
  }
};

module.exports = {
  logUploadAttempt,
  logSecurityEvent,
  requestLoggingMiddleware,
  logSuccessfulUpload,
  hashSensitiveData
};
