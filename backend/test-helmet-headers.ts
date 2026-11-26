/**
 * Test script to validate Helmet security headers
 * Run: npx ts-node test-helmet-headers.ts
 * Or:  node -r tsx test-helmet-headers.ts
 */

import http from 'http';

async function testHelmetHeaders() {
  console.log('🔐 Testing Helmet Security Headers...\n');

  const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/api',
    method: 'GET',
    headers: {
      'Authorization': 'Bearer test-token'
    }
  };

  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      console.log(`📊 Status Code: ${res.statusCode}\n`);
      console.log('🛡️  Security Headers Found:\n');

      const securityHeaders = [
        'strict-transport-security',
        'x-frame-options',
        'x-content-type-options',
        'x-xss-protection',
        'content-security-policy',
        'referrer-policy',
        'x-dns-prefetch-control',
        'x-download-options',
        'x-permitted-cross-domain-policies'
      ];

      let foundHeaders = 0;
      securityHeaders.forEach(header => {
        const value = res.headers[header];
        if (value) {
          console.log(`✅ ${header}: ${value}`);
          foundHeaders++;
        } else {
          console.log(`❌ ${header}: NOT FOUND`);
        }
      });

      console.log(`\n📈 Summary: ${foundHeaders}/${securityHeaders.length} security headers present`);

      if (foundHeaders >= 7) {
        console.log('\n✅ HELMET CONFIGURATION VALIDATED SUCCESSFULLY');
      } else {
        console.log('\n⚠️  WARNING: Some headers are missing');
      }

      resolve(true);
    });

    req.on('error', (error) => {
      console.error('❌ Error connecting to server:', error.message);
      console.error('\nMake sure backend is running: npm run start:dev');
      reject(error);
    });

    req.end();
  });
}

testHelmetHeaders()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('\n❌ Test failed:', err);
    process.exit(1);
  });
