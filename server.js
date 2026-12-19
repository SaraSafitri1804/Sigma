const path = require('path');
const crypto = require('crypto');

try {
  require('dotenv').config({ path: path.join(__dirname, '.env') });
} catch {
  // dotenv optional if env vars are provided directly
}

process.env.GATEWAY_PORT = process.env.GATEWAY_PORT || process.env.PORT || '3000';
process.env.AUTH_PORT = process.env.AUTH_PORT || '3001';
process.env.DOCUMENT_PORT = process.env.DOCUMENT_PORT || '3002';
process.env.SIGNING_PORT = process.env.SIGNING_PORT || '3003';
process.env.QRPDF_PORT = process.env.QRPDF_PORT || '3004';
process.env.VERIFICATION_PORT = process.env.VERIFICATION_PORT || '3005';
process.env.JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
process.env.INTERNAL_KEY = process.env.INTERNAL_KEY || crypto.randomBytes(32).toString('hex');

async function main() {
  const { start: startAuth } = require('./auth-service');
  const { start: startQrPdf } = require('./qrpdf-service');
  const { start: startDoc } = require('./document-service');
  const { start: startSigning } = require('./signing-service');
  const { start: startVerification } = require('./verification-service');
  const { start: startGateway } = require('./gateway');

  await Promise.all([
    startAuth(),
    startQrPdf(),
    startDoc(),
    startSigning(),
    startVerification(),
  ]);

  await startGateway();
}

main().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
