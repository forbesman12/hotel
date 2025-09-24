# 🏨 Hotel Booking API - Bank Transfer System

## 📋 Overview
This API provides a simplified booking system where users book rooms and pay via bank transfer. The admin manually verifies payments and updates booking status.

## 🔗 Base URL
- **Development:** `http://localhost:4001`
- **Frontend:** `http://localhost:3000`

---

## 📚 API Endpoints

### 🟢 **Health & Status**
- `GET /health` - Check API health and database connection
- `GET /` - API status and available endpoints
- `GET /notifications/status` - Email service status

### 🟡 **Booking Management**

#### **Create Booking**
- **`POST /api/bookings`**
- Creates new booking and sends email with bank transfer instructions
- **Body:**
  ```json
  {
    "roomId": 101,
    "roomName": "Deluxe Ocean View",
    "name": "John",
    "surname": "Doe",
    "email": "john.doe@gmail.com",
    "address": "123 Main Street, City, Country",
    "phone": "+1234567890",
    "checkIn": "2025-09-10",
    "checkOut": "2025-09-13",
    "specialRequest": "Late check-in",
    "paymentMethod": "reserve",
    "totalAmount": 150000
  }
  ```
- **Response:** Booking ID, reference number, confirmation

#### **Lookup Booking**
- **`POST /api/bookings/lookup`**
- Find booking using reference and email
- **Body:**
  ```json
  {
    "bookingReference": "BK123456ABCD1234",
    "email": "john.doe@gmail.com"
  }
  ```

#### **Get All Bookings**
- **`GET /api/bookings`**
- Query parameters: `roomId`, `email`, `page`, `limit`

#### **Get Single Booking**
- **`GET /api/bookings/:id`**

#### **Update Booking**
- **`PUT /api/bookings/:id`**

#### **Delete Booking**
- **`DELETE /api/bookings/:id`**

### 💳 **Payment Management**

#### **Admin: Verify Bank Transfer**
- **`POST /api/bookings/admin/verify-payment/:id`**
- Admin manually verifies bank transfer payment
- **Body:**
  ```json
  {
    "verifiedBy": "Admin Name",
    "paymentReference": "BK123456ABCD1234", 
    "bankTransactionId": "TXN987654321",
    "verificationNotes": "Payment verified from bank statement"
  }
  ```
- **Response:** Updated booking status and confirmation email sent

#### **Stripe Integration (Alternative)**
- **`POST /api/payments/initiate`** - Create Stripe payment session
- **`GET /api/payments/verify/:reference`** - Verify Stripe payment
- **`POST /api/payments/webhook`** - Stripe webhook handler

---

## 🏦 Bank Transfer Flow

### 1. **User Books Room**
```
POST /api/bookings
→ Creates booking with "Pending Payment" status
→ Generates unique booking reference (e.g., BK123456ABCD1234)
→ Sends email with bank transfer instructions
```

### 2. **Email Contains:**
- Booking details and reference number
- Bank account information:
  - **Bank Name:** CyberTrace Bank
  - **Account Name:** CyberTrace Hotel Ltd  
  - **Account Number:** 1234567890
  - **Sort Code:** 12-34-56
- **Critical instruction:** Include booking reference in payment description

### 3. **User Makes Payment**
- Transfers exact amount (e.g., ₦150,000) to provided bank account
- **Must include booking reference in payment description**

### 4. **Admin Verifies Payment**
- Checks bank account for incoming transfer
- Matches booking reference and amount
- Calls admin API to confirm payment:
```
POST /api/bookings/admin/verify-payment/BOOKING_ID
```

### 5. **User Notified**
- Backend updates booking status to "Confirmed"
- Sends confirmation email to user
- Booking is now secured

---

## 📧 Email Templates

### **Booking Confirmation (User)**
- Bank transfer instructions
- Booking reference prominent
- Bank account details
- Payment deadline (24 hours)

### **Booking Notification (Admin)**  
- New booking details
- Expected payment amount
- Booking reference to monitor
- Timeline expectations

### **Payment Confirmation (User)**
- Booking confirmed message
- Check-in instructions
- Hotel contact information

---

## 🗃️ Database Schema

### **Booking Model**
```javascript
{
  roomId: Number,
  roomName: String,
  name: String,
  surname: String, 
  email: String,
  address: String,
  phone: String,
  checkIn: Date,
  checkOut: Date,
  status: String, // 'Pending Payment', 'Confirmed', 'Payment Failed', 'Cancelled'
  specialRequest: String,
  paymentMethod: String,
  totalAmount: Number,
  
  // Payment verification (added by admin)
  paymentVerification: {
    method: String, // 'bank_transfer' or 'stripe'
    verifiedBy: String,
    verifiedAt: Date,
    paymentReference: String,
    bankTransactionId: String,
    verificationNotes: String
  }
}
```

---

## ⚙️ Environment Variables

```bash
# Database
MONGO_URI=mongodb://localhost:27017/cybertrace_hotel

# Email Configuration  
EMAIL_USER=your_gmail@gmail.com
EMAIL_APP_PASSWORD=your_gmail_app_password
ADMIN_EMAIL=admin@cybertrace.com

# Bank Transfer Details
BANK_NAME=CyberTrace Bank
BANK_ACCOUNT_NAME=CyberTrace Hotel Ltd
BANK_ACCOUNT_NUMBER=1234567890
BANK_SORT_CODE=12-34-56

# Contact Information
SUPPORT_EMAIL=bookings@cybertrace.com
SUPPORT_PHONE=+1 (555) 123-4567
HOTEL_ADDRESS=123 CyberTrace Street, Hotel City

# Server
NODE_ENV=development
PORT=4001
FRONTEND_URL=http://localhost:3000
```

---

## 🧪 Testing

### **Run Complete Flow Test**
```bash
node test_bank_transfer_flow.js
```

### **Show API Endpoints**
```bash
node test_bank_transfer_flow.js --endpoints
```

### **Show Admin Example**
```bash
node test_bank_transfer_flow.js --admin-example
```

---

## 🔄 Current Status

✅ **Working:**
- User booking creation
- Email notifications (user + admin)
- Bank transfer instructions in email
- Booking lookup by reference + email
- Admin payment verification API
- Payment confirmation emails

🔄 **To Be Implemented Separately:**
- Admin authentication system
- Frontend admin dashboard
- Advanced payment verification UI

---

## 💡 Key Features

- **Simple Flow:** No file uploads, no complex authentication
- **Email Driven:** All instructions sent via email
- **Reference Based:** Unique booking references for payment tracking
- **Admin Friendly:** Simple API for payment verification
- **Secure:** Input validation, rate limiting, CORS protection
- **Scalable:** Ready for admin authentication layer

This system is production-ready for the core booking and bank transfer flow!
