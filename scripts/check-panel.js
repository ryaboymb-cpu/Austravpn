// Run BEFORE going live:  npm run check
// Verifies that your tokens and panel URL are correct, without touching real users.
import { config } from '../src/config/index.js';
import { panelService } from '../src/services/PanelService.js';
import { cryptoPayService } from '../src/services/CryptoPayService.js';

async function main() {
  console.log(`\n=== ${config.brand} — connectivity check ===\n`);

  console.log('1) CryptoPay getMe …');
  try {
    const me = await cryptoPayService.getMe();
    console.log('   OK:', JSON.stringify(me));
  } catch (err) {
    console.error('   FAILED:', err.message, '→ check CRYPTO_PAY_TOKEN');
  }

  console.log('\n2) Remnawave /system/health …');
  try {
    const health = await panelService.healthCheck();
    console.log('   OK:', JSON.stringify(health));
  } catch (err) {
    console.error('   FAILED:', err.message, '→ check REMNAWAVE_BASE_URL / REMNAWAVE_TOKEN');
  }

  console.log('\n3) Remnawave lookup by telegram id (id=0, expect empty) …');
  try {
    const user = await panelService.getUserByTelegramId(0);
    console.log('   OK, returned:', JSON.stringify(user));
  } catch (err) {
    console.error('   FAILED:', err.message);
  }

  console.log('\nDone. If all three are OK, you are ready to start the bot.\n');
  process.exit(0);
}

main();
