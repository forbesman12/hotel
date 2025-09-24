const emailService = require('./emailService');

class NotificationService {
  // Send notifications for new booking
  async sendBookingNotifications(booking) {
    try {
      console.log(`📧 Sending notifications for booking ${booking._id}...`);
      
      const results = await emailService.sendBookingNotifications(booking);
      
      // Log results
      if (results.customer?.success) {
        console.log(`✅ Customer confirmation sent to ${booking.email}`);
      } else if (results.customer) {
        console.log(`Failed to send customer confirmation: ${results.customer.error}`);
      }
      
      
      return results;
    } catch (error) {
      console.error(' Error sending notifications:', error.message);
      return {
        customer: { success: false, error: error.message },
        admin: { success: false, error: error.message }
      };
    }
  }

  // Send booking update notification
  async sendBookingUpdateNotification(booking, previousData) {
    try {
      console.log(`📧 Sending update notification for booking ${booking._id}...`);
      
      // You can implement update notifications here
      // For now, we'll just send a simple notification
      const subject = `Booking Updated - Room ${booking.roomId}`;
      const htmlContent = `
        <h2>Booking Updated</h2>
        <p>Your booking has been successfully updated.</p>
        <p><strong>Booking ID:</strong> ${booking._id}</p>
        <p><strong>Room:</strong> ${booking.roomId}</p>
        <p><strong>Check-in:</strong> ${new Date(booking.checkIn).toLocaleDateString()}</p>
        <p><strong>Check-out:</strong> ${new Date(booking.checkOut).toLocaleDateString()}</p>
      `;
      
      const result = await emailService.sendEmail(booking.email, subject, htmlContent);
      
      if (result.success) {
        console.log(`✅ Update notification sent to ${booking.email}`);
      } else {
        console.log(`Failed to send update notification: ${result.error}`);
      }
      
      return result;
    } catch (error) {
      console.error(' Error sending update notification:', error.message);
      return { success: false, error: error.message };
    }
  }

  // Send booking cancellation notification
  async sendBookingCancellationNotification(booking) {
    try {
      console.log(`📧 Sending cancellation notification for booking ${booking._id}...`);
      
      const subject = `Booking Cancelled - Room ${booking.roomId}`;
      const htmlContent = `
        <h2>Booking Cancelled</h2>
        <p>Your booking has been successfully cancelled.</p>
        <p><strong>Booking ID:</strong> ${booking._id}</p>
        <p><strong>Room:</strong> ${booking.roomId}</p>
        <p><strong>Guest:</strong> ${booking.name} ${booking.surname}</p>
        <p>If you have any questions, please contact us.</p>
      `;
      
      const result = await emailService.sendEmail(booking.email, subject, htmlContent);
      
      if (result.success) {
        console.log(` Cancellation notification sent to ${booking.email}`);
      } else {
        console.log(` Failed to send cancellation notification: ${result.error}`);
      }
      
      return result;
    } catch (error) {
      console.error('Error sending cancellation notification:', error.message);
      return { success: false, error: error.message };
    }
  }

  // Check if email service is configured
  isEmailConfigured() {
    return !!(process.env.EMAIL_USER && process.env.EMAIL_APP_PASSWORD);
  }


  // Send booking confirmation with bank transfer instructions
  async sendBookingConfirmationWithBankTransfer(booking, bookingReference) {
    try {
      console.log(`📧 Sending booking confirmation with bank transfer instructions for booking ${booking._id}...`);
      
      // Customer confirmation with bank transfer instructions
      const customerSubject = `Booking Confirmed - Bank Transfer Payment Required - Reference: ${bookingReference}`;
      const customerHtml = emailService.generateBookingConfirmationWithBankTransfer(booking, bookingReference);
      
      const result = await emailService.sendEmail(booking.email, customerSubject, customerHtml);
      
      if (result.success) {
        console.log(`✅ Booking confirmation with bank transfer instructions sent to ${booking.email}`);
      } else {
        console.log(`❌ Failed to send customer confirmation: ${result.error}`);
      }
      
      return result;
    } catch (error) {
      console.error('❌ Error sending booking confirmation with bank transfer instructions:', error.message);
      return { success: false, error: error.message };
    }
  }


  // Send admin notification for new booking
  async sendAdminBookingNotification(booking, bookingReference) {
    try {
      console.log(`📧 Sending admin notification for booking ${booking._id}...`);
      
      const adminSubject = `New Booking Alert - ${booking.name} ${booking.surname} - Reference: ${bookingReference}`;
      const adminHtml = emailService.generateAdminBookingNotificationWithReference(booking, bookingReference);
      
      const result = await emailService.sendEmail(process.env.ADMIN_EMAIL, adminSubject, adminHtml);
      
      if (result.success) {
        console.log(`✅ Admin booking notification sent to ${process.env.ADMIN_EMAIL}`);
      } else {
        console.log(`❌ Failed to send admin notification: ${result.error}`);
      }
      
      return result;
    } catch (error) {
      console.error('❌ Error sending admin booking notification:', error.message);
      return { success: false, error: error.message };
    }
  }

  // Get notification status
  getNotificationStatus() {
    return {
      emailConfigured: this.isEmailConfigured(),
      emailUser: process.env.EMAIL_USER || 'Not configured'
    };
  }
}

module.exports = new NotificationService();
