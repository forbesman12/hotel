const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_APP_PASSWORD
      }
    });
  }

  // Send email with error handling
  async sendEmail(to, subject, htmlContent) {
    try {
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: to,
        subject: subject,
        html: htmlContent
      };

      const result = await this.transporter.sendMail(mailOptions);
      console.log(`Email sent successfully to ${to}:`, result.messageId);
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error(`Failed to send email to ${to}:`, error.message);
      return { success: false, error: error.message };
    }
  }

  // Generate customer confirmation email
  generateCustomerConfirmationEmail(booking) {
    const checkInDate = new Date(booking.checkIn).toLocaleDateString();
    const checkOutDate = new Date(booking.checkOut).toLocaleDateString();
    const duration = booking.duration || Math.ceil((new Date(booking.checkOut) - new Date(booking.checkIn)) / (1000 * 60 * 60 * 24));

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Booking Confirmation</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #2c3e50; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9f9f9; }
          .booking-details { background: white; padding: 20px; margin: 20px 0; border-radius: 5px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          .highlight { color: #e74c3c; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🏨 Hotel Booking Confirmation</h1>
          </div>
          
          <div class="content">
            <h2>Dear ${booking.name} ${booking.surname},</h2>
            
            <p>Thank you for choosing our hotel! Your booking has been confirmed.</p>
            
            <div class="booking-details">
              <h3>📋 Booking Details</h3>
              <p><strong>Booking ID:</strong> <span class="highlight">${booking._id}</span></p>
              <p><strong>Room Number:</strong> ${booking.roomId}</p>
              <p><strong>Check-in Date:</strong> ${checkInDate}</p>
              <p><strong>Check-out Date:</strong> ${checkOutDate}</p>
              <p><strong>Duration:</strong> ${duration} night(s)</p>
              <p><strong>Guest:</strong> ${booking.name} ${booking.surname}</p>
              <p><strong>Email:</strong> ${booking.email}</p>
              <p><strong>Address:</strong> ${booking.address}</p>
            </div>
            
            <p><strong>Important Information:</strong></p>
            <ul>
              <li>Check-in time: 3:00 PM</li>
              <li>Check-out time: 11:00 AM</li>
              <li>Please bring a valid ID for check-in</li>
              <li>Free cancellation up to 24 hours before check-in</li>
            </ul>
            
            <p>If you have any questions or need to modify your booking, please contact us at <a href="mailto:support@hotel.com">support@hotel.com</a> or call us at +1-555-123-4567.</p>
            
            <p>We look forward to welcoming you!</p>
            
            <p>Best regards,<br>The Hotel Team</p>
          </div>
          
          <div class="footer">
            <p>This is an automated email. Please do not reply to this message.</p>
            <p>© 2025 De-HillTop Hotel & Apartments. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  // Generate admin notification email
  generateAdminNotificationEmail(booking) {
    const checkInDate = new Date(booking.checkIn).toLocaleDateString();
    const checkOutDate = new Date(booking.checkOut).toLocaleDateString();
    const duration = booking.duration || Math.ceil((new Date(booking.checkOut) - new Date(booking.checkIn)) / (1000 * 60 * 60 * 24));

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>New Booking Notification</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #27ae60; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9f9f9; }
          .booking-details { background: white; padding: 20px; margin: 20px 0; border-radius: 5px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          .highlight { color: #e74c3c; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🔔 New Booking Notification</h1>
          </div>
          
          <div class="content">
            <h2>New booking received!</h2>
            
            <div class="booking-details">
              <h3>📋 Booking Information</h3>
              <p><strong>Booking ID:</strong> <span class="highlight">${booking._id}</span></p>
              <p><strong>Room Number:</strong> ${booking.roomId}</p>
              <p><strong>Check-in Date:</strong> ${checkInDate}</p>
              <p><strong>Check-out Date:</strong> ${checkOutDate}</p>
              <p><strong>Duration:</strong> ${duration} night(s)</p>
              <p><strong>Guest Name:</strong> ${booking.name} ${booking.surname}</p>
              <p><strong>Guest Email:</strong> ${booking.email}</p>
              <p><strong>Guest Address:</strong> ${booking.address}</p>
              <p><strong>Booking Date:</strong> ${new Date(booking.createdAt).toLocaleString()}</p>
            </div>
            
            <p><strong>Action Required:</strong></p>
            <ul>
              <li>Prepare room ${booking.roomId} for guest arrival</li>
              <li>Ensure room is available for check-in on ${checkInDate}</li>
              <li>Review guest preferences and special requests</li>
            </ul>
            
            <p>You can view all bookings in the admin dashboard.</p>
          </div>
          
          <div class="footer">
            <p>This is an automated notification from the booking system.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  // Send booking confirmation to customer
  async sendBookingConfirmation(booking) {
    const subject = `Booking Confirmation - Room ${booking.roomId}`;
    const htmlContent = this.generateCustomerConfirmationEmail(booking);
    
    return await this.sendEmail(booking.email, subject, htmlContent);
  }

  // Send notification to admin
  async sendAdminNotification(booking) {
    const subject = `New Booking - Room ${booking.roomId} - ${booking.name} ${booking.surname}`;
    const htmlContent = this.generateAdminNotificationEmail(booking);
    
    return await this.sendEmail(process.env.ADMIN_EMAIL, subject, htmlContent);
  }

  // Send booking notifications (both customer and admin)
  async sendBookingNotifications(booking) {
    const results = {
      customer: null,
      admin: null
    };

    // Send customer confirmation
    if (booking.email) {
      results.customer = await this.sendBookingConfirmation(booking);
    }

    // Send admin notification
    if (process.env.ADMIN_EMAIL) {
      results.admin = await this.sendAdminNotification(booking);
    }

    return results;
  }

  // Generate booking confirmation email with payment access link
  generateBookingConfirmationWithPaymentLink(booking, bookingToken, bookingReference, accessUrl) {
    const checkInDate = new Date(booking.checkIn).toLocaleDateString();
    const checkOutDate = new Date(booking.checkOut).toLocaleDateString();
    const duration = booking.duration || Math.ceil((new Date(booking.checkOut) - new Date(booking.checkIn)) / (1000 * 60 * 60 * 24));

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Booking Confirmation & Payment Instructions</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #2c3e50; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9f9f9; }
          .booking-details { background: white; padding: 20px; margin: 20px 0; border-radius: 5px; border-left: 4px solid #3498db; }
          .payment-section { background: #e8f5e8; padding: 20px; margin: 20px 0; border-radius: 5px; border: 2px solid #27ae60; }
          .payment-button { display: inline-block; background: #27ae60; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; margin: 10px 0; }
          .reference { background: #f39c12; color: white; padding: 10px; border-radius: 5px; font-weight: bold; text-align: center; font-size: 18px; }
          .warning { background: #e74c3c; color: white; padding: 15px; border-radius: 5px; margin: 10px 0; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          .highlight { color: #e74c3c; font-weight: bold; }
          .bank-details { background: #ecf0f1; padding: 15px; border-radius: 5px; margin: 10px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🏨 Booking Confirmed - Payment Required</h1>
          </div>
          
          <div class="content">
            <h2>Dear ${booking.name} ${booking.surname},</h2>
            
            <p>Your booking has been confirmed! Please complete your payment to secure your reservation.</p>
            
            <div class="reference">
              📋 BOOKING REFERENCE: ${bookingReference}
            </div>
            
            <div class="booking-details">
              <h3>📋 Booking Details</h3>
              <p><strong>Booking ID:</strong> ${booking._id}</p>
              <p><strong>Room:</strong> ${booking.roomName}</p>
              <p><strong>Check-in Date:</strong> ${checkInDate}</p>
              <p><strong>Check-out Date:</strong> ${checkOutDate}</p>
              <p><strong>Duration:</strong> ${duration} night(s)</p>
              <p><strong>Guest:</strong> ${booking.name} ${booking.surname}</p>
              <p><strong>Email:</strong> ${booking.email}</p>
              <p><strong>Total Amount:</strong> <span class="highlight">₦${booking.totalAmount.toLocaleString()}</span></p>
            </div>
            
            <div class="payment-section">
              <h3>💳 Complete Your Payment</h3>
              <p><strong>Payment Method:</strong> Bank Transfer</p>
              
              <div class="bank-details">
                <h4>Bank Account Details:</h4>
                <p><strong>Bank:</strong> Example Bank</p>
                <p><strong>Account Name:</strong> CyberTrace Hotel Ltd</p>
                <p><strong>Account Number:</strong> 1234567890</p>
                <p><strong>Routing Number:</strong> 021000021</p>
              </div>
              
              <div class="warning">
                <strong>⚠️ IMPORTANT:</strong> Include your booking reference <strong>${bookingReference}</strong> in the payment description!
              </div>
              
              <p><strong>After making the transfer:</strong></p>
              <a href="${accessUrl}" class="payment-button">
                📤 Upload Payment Proof
              </a>
              
              <p style="font-size: 12px; color: #666;">Or copy this link: ${accessUrl}</p>
            </div>
            
            <div class="booking-details">
              <h3>📞 Need Help?</h3>
              <ul>
                <li>Email: <a href="mailto:bookings@cybertrace.com">bookings@cybertrace.com</a></li>
                <li>Phone: +1 (555) 123-4567</li>
                <li>Reference: <strong>${bookingReference}</strong></li>
              </ul>
            </div>
            
            <p><strong>Important Information:</strong></p>
            <ul>
              <li>Check-in time: 3:00 PM</li>
              <li>Check-out time: 11:00 AM</li>
              <li>Payment must be completed within 24 hours to secure your booking</li>
              <li>Please bring a valid ID for check-in</li>
            </ul>
            
            <p>We look forward to welcoming you!</p>
            <p>Best regards,<br>The CyberTrace Hotel Team</p>
          </div>
          
          <div class="footer">
            <p>This is an automated email. Please do not reply to this message.</p>
            <p>© 2025 CyberTrace Hotel & Apartments. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  // Generate admin notification email with booking reference
  generateAdminBookingNotificationWithReference(booking, bookingReference) {
    const checkInDate = new Date(booking.checkIn).toLocaleDateString();
    const checkOutDate = new Date(booking.checkOut).toLocaleDateString();
    const duration = booking.duration || Math.ceil((new Date(booking.checkOut) - new Date(booking.checkIn)) / (1000 * 60 * 60 * 24));

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>New Booking Alert - Admin Notification</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #e74c3c; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9f9f9; }
          .booking-details { background: white; padding: 20px; margin: 20px 0; border-radius: 5px; border-left: 4px solid #e74c3c; }
          .reference { background: #f39c12; color: white; padding: 10px; border-radius: 5px; font-weight: bold; text-align: center; font-size: 18px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          .highlight { color: #e74c3c; font-weight: bold; }
          .amount { color: #27ae60; font-weight: bold; font-size: 16px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🚨 NEW BOOKING ALERT</h1>
          </div>
          
          <div class="content">
            <h2>Dear Admin,</h2>
            
            <p>A new booking has been created and payment is pending confirmation.</p>
            
            <div class="reference">
              📋 BOOKING REFERENCE: ${bookingReference}
            </div>
            
            <div class="booking-details">
              <h3>📋 Booking Details</h3>
              <p><strong>Booking ID:</strong> ${booking._id}</p>
              <p><strong>Room:</strong> ${booking.roomName}</p>
              <p><strong>Check-in Date:</strong> ${checkInDate}</p>
              <p><strong>Check-out Date:</strong> ${checkOutDate}</p>
              <p><strong>Duration:</strong> ${duration} night(s)</p>
              <p><strong>Guest:</strong> ${booking.name} ${booking.surname}</p>
              <p><strong>Email:</strong> ${booking.email}</p>
              <p><strong>Phone:</strong> ${booking.phone}</p>
              <p><strong>Address:</strong> ${booking.address}</p>
              <p><strong>Total Amount:</strong> <span class="amount">₦${booking.totalAmount.toLocaleString()}</span></p>
              <p><strong>Payment Method:</strong> Bank Transfer</p>
              <p><strong>Status:</strong> Pending Payment</p>
            </div>
            
            <div class="booking-details">
              <h3>⚠️ Action Required:</h3>
              <ul>
                <li>Customer will make bank transfer with reference: <strong>${bookingReference}</strong></li>
                <li>Monitor bank account for incoming payment</li>
                <li>Confirm payment in admin panel using reference: <strong>${bookingReference}</strong></li>
                <li>Ensure room ${booking.roomName} is available for ${checkInDate}</li>
              </ul>
            </div>
            
            <p><strong>Special Requests:</strong> ${booking.specialRequest || 'None'}</p>
            
            <p>Please monitor for the bank transfer and confirm payment in the admin system.</p>
            
            <p>Admin Panel: <a href="http://localhost:5174">http://localhost:5174</a></p>
          </div>
          
          <div class="footer">
            <p>This is an automated admin notification.</p>
            <p>© 2025 CyberTrace Hotel & Apartments. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  // Generate booking confirmation with bank transfer instructions
  generateBookingConfirmationWithBankTransfer(booking, bookingReference) {
    const checkInDate = new Date(booking.checkIn).toLocaleDateString();
    const checkOutDate = new Date(booking.checkOut).toLocaleDateString();
    const duration = booking.duration || Math.ceil((new Date(booking.checkOut) - new Date(booking.checkIn)) / (1000 * 60 * 60 * 24));

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Booking Confirmation & Payment Instructions</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #2c3e50; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9f9f9; }
          .booking-details { background: white; padding: 20px; margin: 20px 0; border-radius: 5px; border-left: 4px solid #3498db; }
          .payment-section { background: #e8f5e8; padding: 20px; margin: 20px 0; border-radius: 5px; border: 2px solid #27ae60; }
          .reference { background: #f39c12; color: white; padding: 10px; border-radius: 5px; font-weight: bold; text-align: center; font-size: 18px; }
          .warning { background: #e74c3c; color: white; padding: 15px; border-radius: 5px; margin: 10px 0; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          .highlight { color: #e74c3c; font-weight: bold; }
          .bank-details { background: #ecf0f1; padding: 15px; border-radius: 5px; margin: 10px 0; }
          .amount { color: #27ae60; font-weight: bold; font-size: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🏨 Booking Confirmed - Bank Transfer Required</h1>
          </div>
          
          <div class="content">
            <h2>Dear ${booking.name} ${booking.surname},</h2>
            
            <p>Your booking has been confirmed! Please complete your bank transfer payment to secure your reservation.</p>
            
            <div class="reference">
              📋 BOOKING REFERENCE: ${bookingReference}
            </div>
            
            <div class="booking-details">
              <h3>📋 Booking Details</h3>
              <p><strong>Booking ID:</strong> ${booking._id}</p>
              <p><strong>Room:</strong> ${booking.roomName}</p>
              <p><strong>Check-in Date:</strong> ${checkInDate}</p>
              <p><strong>Check-out Date:</strong> ${checkOutDate}</p>
              <p><strong>Duration:</strong> ${duration} night(s)</p>
              <p><strong>Guest:</strong> ${booking.name} ${booking.surname}</p>
              <p><strong>Email:</strong> ${booking.email}</p>
              <p><strong>Total Amount:</strong> <span class="amount">₦${booking.totalAmount.toLocaleString()}</span></p>
            </div>
            
            <div class="payment-section">
              <h3>💳 Bank Transfer Payment Instructions</h3>
              
              <div class="bank-details">
                <h4>🏦 Bank Account Details:</h4>
                <p><strong>Bank Name:</strong> ${process.env.BANK_NAME || 'CyberTrace Bank'}</p>
                <p><strong>Account Name:</strong> ${process.env.BANK_ACCOUNT_NAME || 'CyberTrace Hotel Ltd'}</p>
                <p><strong>Account Number:</strong> ${process.env.BANK_ACCOUNT_NUMBER || '1234567890'}</p>
                <p><strong>Sort Code:</strong> ${process.env.BANK_SORT_CODE || '12-34-56'}</p>
              </div>
              
              <div class="warning">
                <strong>⚠️ CRITICAL:</strong> You MUST include "<strong>${bookingReference}</strong>" in your payment reference/description!
              </div>
              
              <div class="booking-details">
                <h4>📝 Payment Instructions:</h4>
                <ol>
                  <li><strong>Transfer exactly:</strong> <span class="amount">₦${booking.totalAmount.toLocaleString()}</span></li>
                  <li><strong>To account number:</strong> ${process.env.BANK_ACCOUNT_NUMBER || '1234567890'}</li>
                  <li><strong>Payment reference:</strong> ${bookingReference}</li>
                  <li><strong>Complete within:</strong> 24 hours to secure booking</li>
                </ol>
              </div>
              
              <p><strong>After making the payment:</strong></p>
              <ul>
                <li>Our admin will verify the payment within 24-48 hours</li>
                <li>You will receive confirmation email once verified</li>
                <li>No need to upload payment proof - we'll check our bank account</li>
              </ul>
            </div>
            
            <div class="booking-details">
              <h3>📞 Need Help?</h3>
              <ul>
                <li>Email: <a href="mailto:${process.env.SUPPORT_EMAIL || 'bookings@cybertrace.com'}">${process.env.SUPPORT_EMAIL || 'bookings@cybertrace.com'}</a></li>
                <li>Phone: ${process.env.SUPPORT_PHONE || '+1 (555) 123-4567'}</li>
                <li>Reference: <strong>${bookingReference}</strong></li>
              </ul>
            </div>
            
            <p><strong>Important Information:</strong></p>
            <ul>
              <li>Check-in time: 3:00 PM</li>
              <li>Check-out time: 11:00 AM</li>
              <li>Payment must be completed within 24 hours</li>
              <li>Please bring a valid ID for check-in</li>
            </ul>
            
            <p>We look forward to welcoming you!</p>
            <p>Best regards,<br>The CyberTrace Hotel Team</p>
          </div>
          
          <div class="footer">
            <p>This is an automated email. Please do not reply to this message.</p>
            <p>© 2025 CyberTrace Hotel & Apartments. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }


}

module.exports = new EmailService();
