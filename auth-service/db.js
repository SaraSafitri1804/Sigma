const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { createPoolWithFallback } = require('../mock-pg');

const pool = createPoolWithFallback(
  {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.AUTH_DB_NAME || 'auth_db',
  },
  'auth_db'
);

module.exports = pool;
