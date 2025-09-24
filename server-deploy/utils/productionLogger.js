// Production-safe logging utility
const isDevelopment = process.env.NODE_ENV !== 'production';

const logger = {
  log: isDevelopment ? console.log.bind(console) : () => {},
  warn: console.warn.bind(console), // Always show warnings
  error: console.error.bind(console), // Always show errors
  info: isDevelopment ? console.info.bind(console) : () => {},
  debug: isDevelopment ? console.debug.bind(console) : () => {}
};

module.exports = logger;
