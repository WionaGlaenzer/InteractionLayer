const db = require('./database');

// Initialize database before handling requests
let dbInitialized = false;

const ensureDbInitialized = async () => {
  if (!dbInitialized) {
    await db.init();
    dbInitialized = true;
  }
};

module.exports = {
  ensureDbInitialized
};

