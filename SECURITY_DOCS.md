# Secure Payment Proof Upload System

This document outlines the comprehensive security implementation for the payment proof upload system.

## Security Features Implemented

### 1. Authentication & Authorization ✅
- **JWT Token Authentication**: All upload endpoints require valid JWT tokens
- **Booking Ownership Verification**: Users can only upload proof for bookings they own
- **Email-based Authorization**: Verification based on email matching between JWT and booking record

### 2. File Validation ✅
- **Magic Number Validation**: File types validated using file headers, not just MIME types
- **Allowed File Types**: Only JPEG, PNG, GIF images and PDF files
- **File Size Limits**: Maximum 5MB per file
- **Malware Scanning**: Multi-layered security scanning including:
  - Executable file detection
  - Suspicious pattern matching
  - Polyglot file detection
  - ZIP bomb protection

### 3. Data Validation ✅
- **Booking Reference Validation**: Ensures booking exists and user has access
- **Amount Verification**: Submitted amount must match booking amount (±$0.01 tolerance)
- **Guest Information Verification**: Name and email must match booking record exactly
- **Booking Status Validation**: Only allows uploads for valid booking statuses

### 4. Secure Storage ✅
- **Outside Web Root**: Files stored in `/secure_uploads/payment_proofs/` directory
- **Unique Filenames**: Generated using UUID + timestamp + random bytes
- **Proper File Permissions**: Files saved with restricted permissions (0o644)
- **Secure File Organization**: Files organized by booking reference

### 5. Security Protections ✅
- **Helmet.js Security Headers**: Comprehensive HTTP security headers
- **Rate Limiting**: 5 uploads per 15 minutes per IP for upload endpoints
- **General Rate Limiting**: 100 requests per 15 minutes per IP
- **CSRF Protection**: Via security headers and SameSite cookies
- **XSS Protection**: Content Security Policy and XSS filtering
- **Request Size Limits**: Prevents large payload attacks

### 6. Secure Logging ✅
- **Upload Attempt Logging**: All upload attempts logged with hashed sensitive data
- **Security Event Logging**: Suspicious activities and errors logged
- **Data Privacy**: Email addresses and filenames hashed in logs
- **Request Tracking**: Unique request IDs for audit trails

### 7. Error Handling & Response Security ✅
- **Sanitized Error Messages**: No internal system details exposed
- **Structured Error Responses**: Consistent error format
- **Security Event Logging**: Failed attempts logged for monitoring

### 8. Notification System ✅
- **Customer Notifications**: Confirmation emails upon successful upload
- **Admin Notifications**: Manual verification alerts with file metadata
- **Asynchronous Processing**: Notifications don't block response

## API Endpoints

### Upload Payment Proof
```
POST /api/payments/proof/:bookingId
```

**Headers:**
```
Authorization: Bearer <jwt_token>
Content-Type: multipart/form-data
```

**Form Data:**
- `paymentProof`: File (JPEG, PNG, GIF, or PDF, max 5MB)
- `totalAmount`: Number (must match booking amount)
- `guestName`: String (must match booking name)
- `guestEmail`: String (must match booking email)

**Response:**
```json
{
  "success": true,
  "message": "Payment proof uploaded successfully",
  "data": {
    "bookingId": "booking_id",
    "uploadedAt": "2023-12-01T10:00:00.000Z",
    "verificationStatus": "pending",
    "fileSize": 1024000,
    "fileType": "image/jpeg"
  }
}
```

### Get Payment Proof Status
```
GET /api/payments/proof/:bookingId
```

**Headers:**
```
Authorization: Bearer <jwt_token>
```

**Response:**
```json
{
  "success": true,
  "message": "Payment proof status retrieved",
  "data": {
    "bookingId": "booking_id",
    "uploadedAt": "2023-12-01T10:00:00.000Z",
    "verificationStatus": "pending",
    "fileSize": 1024000,
    "fileType": "image/jpeg"
  }
}
```

## Security Middleware Stack

The upload endpoint uses the following security middleware in order:

1. **Rate Limiting** (`uploadRateLimit`)
2. **Authentication** (`authenticateToken`)
3. **Booking Ownership Verification** (`verifyBookingOwnership`)
4. **File Upload** (`uploadToMemory.single('paymentProof')`)
5. **File Type Validation** (`validatePaymentProofFile`)
6. **Advanced Malware Scanning** (`advancedMalwareScanning`)
7. **Booking Data Validation** (`validateBookingData`)
8. **Success Logging** (`logSuccessfulUpload`)
9. **Controller** (`uploadPaymentProof`)

## File Storage Security

- Files stored outside web root in `/secure_uploads/payment_proofs/`
- Unique filenames: `proof_{bookingId}_{timestamp}_{random}.{ext}`
- File permissions: 0o644 (read/write owner, read group/others)
- Directory permissions: 0o755
- No direct web access to uploaded files

## Logging & Monitoring

### Upload Attempts Log (`logs/upload_attempts.log`)
```json
{
  "timestamp": "2023-12-01T10:00:00.000Z",
  "outcome": "success",
  "message": "Payment proof uploaded successfully",
  "ip": "192.168.1.1",
  "userAgent": "Mozilla/5.0...",
  "bookingId": "booking_id",
  "userEmail": "hashed_email",
  "fileSize": 1024000,
  "fileName": "hashed_filename",
  "fileType": "image/jpeg",
  "fileHash": "abc123...",
  "requestId": "uuid"
}
```

### Security Events Log (`logs/security_events.log`)
```json
{
  "timestamp": "2023-12-01T10:00:00.000Z",
  "eventType": "malware_detected",
  "message": "Suspicious file upload blocked",
  "metadata": {
    "ip": "hashed_ip",
    "userEmail": "hashed_email",
    "fileType": "application/pdf",
    "reason": "embedded_javascript"
  },
  "severity": "high"
}
```

## Environment Variables Required

```env
# JWT Authentication
JWT_SECRET=your_jwt_secret_key

# File Upload Security
FRONTEND_URL=http://localhost:3000

# Email Notifications
EMAIL_USER=your_email@gmail.com
EMAIL_APP_PASSWORD=your_app_password
ADMIN_EMAIL=admin@hotel.com

# Database
MONGO_URI=mongodb://localhost:27017/hotel_booking

# Stripe (existing)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

## Usage Examples

### JavaScript/Node.js Client
```javascript
const formData = new FormData();
formData.append('paymentProof', file);
formData.append('totalAmount', '299.99');
formData.append('guestName', 'John Doe');
formData.append('guestEmail', 'john@example.com');

const response = await fetch(`/api/payments/proof/${bookingId}`, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${jwtToken}`
  },
  body: formData
});

const result = await response.json();
```

### cURL Example
```bash
curl -X POST \
  "http://localhost:4001/api/payments/proof/booking_id_here" \
  -H "Authorization: Bearer your_jwt_token" \
  -F "paymentProof=@payment_receipt.jpg" \
  -F "totalAmount=299.99" \
  -F "guestName=John Doe" \
  -F "guestEmail=john@example.com"
```

## Error Responses

All error responses follow this format:
```json
{
  "success": false,
  "message": "Error description without sensitive details"
}
```

Common error scenarios:
- `401`: Authentication required or token expired
- `403`: Invalid token or unauthorized access to booking
- `400`: Invalid file type, size, or booking data mismatch
- `404`: Booking not found
- `409`: Payment proof already uploaded
- `429`: Rate limit exceeded
- `500`: Internal server error

## Security Monitoring

Monitor these log files for security events:
- `logs/upload_attempts.log` - All upload attempts
- `logs/security_events.log` - Security violations and suspicious activity

Key events to monitor:
- Failed authentication attempts
- File validation failures
- Malware detection
- Rate limit violations
- Data validation failures
- Unauthorized access attempts

## Best Practices for Deployment

1. **Environment Configuration**:
   - Use strong JWT secrets (256-bit minimum)
   - Configure proper CORS origins
   - Set up SSL/TLS certificates

2. **File System Security**:
   - Ensure upload directory is outside web root
   - Set proper file and directory permissions
   - Regular cleanup of old files

3. **Monitoring**:
   - Set up log rotation for security logs
   - Monitor for suspicious patterns
   - Alert on repeated security violations

4. **Backup & Recovery**:
   - Regular backup of uploaded files
   - Secure backup storage
   - Disaster recovery procedures
