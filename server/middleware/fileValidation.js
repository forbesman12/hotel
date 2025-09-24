const { fileTypeFromBuffer } = require('file-type');
const crypto = require('crypto');
const Booking = require('../models/booking');

/**
 * File validation middleware for payment proof uploads
 * Validates file type using magic numbers, not just MIME type
 */
const validatePaymentProofFile = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const file = req.file;

    // Check file size (5MB limit)
    const maxSize = 5 * 1024 * 1024; // 5MB in bytes
    if (file.size > maxSize) {
      return res.status(400).json({
        success: false,
        message: 'File size exceeds 5MB limit'
      });
    }

    // Validate file type using magic numbers (file buffer inspection)
    const fileType = await fileTypeFromBuffer(file.buffer);
    
    if (!fileType) {
      return res.status(400).json({
        success: false,
        message: 'Unable to determine file type'
      });
    }

    // Allowed file types
    const allowedTypes = [
      'image/jpeg',
      'image/png', 
      'image/gif',
      'application/pdf'
    ];

    if (!allowedTypes.includes(fileType.mime)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file type. Only JPEG, PNG, GIF images and PDF files are allowed'
      });
    }

    // Additional security checks
    // Check for embedded executable content (basic check)
    const suspiciousPatterns = [
      /<%\s*eval/i,        // PHP eval
      /<\s*script/i,       // Script tags
      /javascript:/i,      // JavaScript protocol
      /vbscript:/i,        // VBScript protocol
      /onload\s*=/i,       // Event handlers
      /onerror\s*=/i,
      /onclick\s*=/i,
    ];

    const fileContent = file.buffer.toString('utf8', 0, Math.min(file.buffer.length, 1024));
    for (const pattern of suspiciousPatterns) {
      if (pattern.test(fileContent)) {
        console.warn(`Suspicious content detected in uploaded file: ${file.originalname}`);
        return res.status(400).json({
          success: false,
          message: 'File contains potentially malicious content'
        });
      }
    }

    // Basic malware scanning - check for suspicious file signatures
    const malwarePatterns = [
      Buffer.from([0x4D, 0x5A]), // PE executable
      Buffer.from([0x7F, 0x45, 0x4C, 0x46]), // ELF executable
      Buffer.from([0xCA, 0xFE, 0xBA, 0xBE]), // Mach-O executable
      Buffer.from([0xFE, 0xED, 0xFA, 0xCE]), // Mach-O executable (reverse)
    ];

    for (const pattern of malwarePatterns) {
      if (file.buffer.indexOf(pattern) === 0) {
        console.warn(`Executable file detected in upload: ${file.originalname}`);
        return res.status(400).json({
          success: false,
          message: 'Executable files are not allowed'
        });
      }
    }

    // Check for ZIP bombs (basic check for high compression ratio)
    if (fileType.mime === 'application/pdf' && file.buffer.length < 1000 && file.size > 1000000) {
      console.warn(`Possible ZIP bomb detected: ${file.originalname}`);
      return res.status(400).json({
        success: false,
        message: 'File appears to be corrupted or malicious'
      });
    }

    // Store validated file type info for later use
    req.validatedFileType = fileType;
    
    next();
  } catch (error) {
    console.error('File validation error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error validating file'
    });
  }
};

/**
 * Rate limiting configuration for file uploads
 */
const uploadRateLimit = require('express-rate-limit')({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs
  message: {
    success: false,
    message: 'Too many upload attempts. Please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    console.warn(`Rate limit exceeded for IP: ${req.ip}`);
    res.status(429).json({
      success: false,
      message: 'Too many upload attempts. Please try again later.'
    });
  }
});

/**
 * Validate booking data for payment proof upload
 * Ensures all required data matches booking record
 */
const validateBookingData = async (req, res, next) => {
  try {
    const { totalAmount, guestName, guestEmail } = req.body;
    const booking = req.booking; // Set by verifyBookingOwnership middleware

    // Validate required fields
    if (!totalAmount || !guestName || !guestEmail) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: totalAmount, guestName, and guestEmail are required'
      });
    }

    // Validate total amount matches booking
    const submittedAmount = parseFloat(totalAmount);
    if (isNaN(submittedAmount) || submittedAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid total amount format'
      });
    }

    // Check if amount matches booking (allow small rounding differences)
    const amountDifference = Math.abs(submittedAmount - booking.totalAmount);
    if (amountDifference > 0.01) {
      console.warn(`Amount mismatch for booking ${booking._id}: submitted ${submittedAmount}, expected ${booking.totalAmount}`);
      return res.status(400).json({
        success: false,
        message: 'Submitted amount does not match booking amount'
      });
    }

    // Validate guest name matches booking
    const expectedName = `${booking.name} ${booking.surname}`.toLowerCase().trim();
    const submittedName = guestName.toLowerCase().trim();
    
    if (expectedName !== submittedName) {
      console.warn(`Name mismatch for booking ${booking._id}: submitted '${guestName}', expected '${booking.name} ${booking.surname}'`);
      return res.status(400).json({
        success: false,
        message: 'Guest name does not match booking record'
      });
    }

    // Validate guest email matches booking
    if (booking.email.toLowerCase() !== guestEmail.toLowerCase()) {
      console.warn(`Email mismatch for booking ${booking._id}: submitted '${guestEmail}', expected '${booking.email}'`);
      return res.status(400).json({
        success: false,
        message: 'Guest email does not match booking record'
      });
    }

    // Check if booking already has payment proof uploaded
    if (booking.paymentProof.fileName) {
      return res.status(409).json({
        success: false,
        message: 'Payment proof has already been uploaded for this booking'
      });
    }

    // Check if booking is in valid state for proof upload
    const validStatuses = ['Pending Payment', 'Payment Failed'];
    if (!validStatuses.includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot upload payment proof for booking with status: ${booking.status}`
      });
    }

    next();
  } catch (error) {
    console.error('Booking data validation error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error validating booking data'
    });
  }
};

/**
 * Enhanced malware scanning using multiple detection methods
 */
const advancedMalwareScanning = async (req, res, next) => {
  try {
    const file = req.file;
    const buffer = file.buffer;

    // Calculate file hash for logging and tracking
    const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');
    req.fileHash = fileHash;

    // Advanced pattern matching for various file types
    const advancedPatterns = {
      pdf: [
        /\/JavaScript\s*\(/i,     // JavaScript in PDF
        /\/JS\s*\(/i,           // JS in PDF
        /\/OpenAction/i,        // Auto-execute actions
        /\/Launch/i,            // Launch external programs
      ],
      image: [
        /EXIF.*script/i,        // Script in EXIF data
        /<!--.*script.*-->/i,   // HTML script in image
        /data:.*script/i,       // Data URI with script
      ]
    };

    const fileType = req.validatedFileType.mime;
    let patternsToCheck = [];

    if (fileType === 'application/pdf') {
      patternsToCheck = advancedPatterns.pdf;
    } else if (fileType.startsWith('image/')) {
      patternsToCheck = advancedPatterns.image;
    }

    // Convert buffer to string for pattern matching
    const fileContentUtf8 = buffer.toString('utf8');
    const fileContentLatin1 = buffer.toString('latin1');

    for (const pattern of patternsToCheck) {
      if (pattern.test(fileContentUtf8) || pattern.test(fileContentLatin1)) {
        console.warn(`Advanced malware pattern detected in file: ${file.originalname}, Hash: ${fileHash}`);
        return res.status(400).json({
          success: false,
          message: 'File failed security scan'
        });
      }
    }

    // Check for polyglot files (files that are valid in multiple formats)
    if (fileType.mime.startsWith('image/')) {
      // Check if image also contains PDF header
      const pdfSignature = Buffer.from('%PDF');
      if (buffer.indexOf(pdfSignature) !== -1) {
        console.warn(`Polyglot file detected: ${file.originalname}`);
        return res.status(400).json({
          success: false,
          message: 'File contains mixed format signatures'
        });
      }
    }

    next();
  } catch (error) {
    console.error('Advanced malware scanning error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error performing security scan'
    });
  }
};

module.exports = {
  validatePaymentProofFile,
  uploadRateLimit,
  validateBookingData,
  advancedMalwareScanning
};
