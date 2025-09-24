// Entry point for cPanel Node.js hosting
// This file is typically required by cPanel hosting providers

// Set production environment
process.env.NODE_ENV = 'production';

// Start the main server
require('./server.js');
