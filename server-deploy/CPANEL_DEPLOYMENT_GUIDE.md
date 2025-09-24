# cPanel Node.js Deployment Guide

## Prerequisites
- cPanel hosting with Node.js support
- MongoDB database (either hosted separately or through your hosting provider)
- Domain or subdomain configured for your app

## Environment Variables Setup
Before deployment, you need to configure these environment variables in your cPanel:

### Required Environment Variables:
```
NODE_ENV=production
PORT=3000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
STRIPE_SECRET_KEY=your_stripe_secret_key
SMTP_HOST=your_smtp_host
SMTP_PORT=your_smtp_port
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
FRONTEND_URL=https://yourdomain.com
```

## Deployment Steps

### Step 1: Access cPanel
1. Log into your cPanel account
2. Look for "Node.js Selector" or "Node.js Apps" in the Software section

### Step 2: Create Node.js App
1. Click on "Node.js Selector"
2. Click "Create Application"
3. Select the latest stable Node.js version (18.x or 20.x recommended)
4. Set application mode to "Production"
5. Set application root to a subdirectory (e.g., `nodejs-app` or `api`)
6. Set application URL (this will be your API endpoint)
7. Set startup file to `app.js`
8. Click "Create"

### Step 3: Upload Files
1. In cPanel, go to "File Manager"
2. Navigate to your Node.js application directory
3. Upload the contents of this deployment folder
4. Alternatively, upload the zip file and extract it

### Step 4: Install Dependencies
1. In the Node.js Selector, find your application
2. Click "NPM Install" or use the terminal to run:
   ```
   npm install --production
   ```

### Step 5: Configure Environment Variables
1. In Node.js Selector, click on your app
2. Add environment variables in the "Environment variables" section
3. Add all the required variables listed above

### Step 6: Start Application
1. Click "Restart" in the Node.js Selector
2. Your application should now be running

### Step 7: Configure Database
1. Ensure your MongoDB connection string is correct
2. If using cPanel's MongoDB, create the database through cPanel
3. Update the MONGO_URI environment variable accordingly

### Step 8: Test Deployment
Visit your application URL and test these endpoints:
- `GET /` - API status
- `GET /health` - Health check
- `GET /notifications/status` - Notification status

## Common Issues and Solutions

### Issue: Application won't start
- Check the error logs in cPanel
- Verify all environment variables are set
- Ensure MongoDB connection is working

### Issue: CORS errors
- Update the `allowedOrigins` array in server.js
- Add your domain to the FRONTEND_URL environment variable

### Issue: File upload problems
- Check file permissions in cPanel
- Verify upload directories exist and are writable

### Issue: Database connection fails
- Verify MONGO_URI is correct
- Check if your hosting provider firewall allows MongoDB connections
- Consider using MongoDB Atlas for external hosting

## Security Notes
1. Never commit .env files with real secrets to version control
2. Use strong, unique values for JWT_SECRET
3. Regularly update dependencies
4. Monitor application logs for security issues
5. Enable SSL/TLS for your domain

## Monitoring
- Check application logs regularly through cPanel
- Monitor resource usage (CPU, Memory)
- Set up uptime monitoring
- Review security logs

## Support
If you encounter issues:
1. Check cPanel error logs
2. Contact your hosting provider for Node.js support
3. Ensure your hosting plan supports Node.js applications
