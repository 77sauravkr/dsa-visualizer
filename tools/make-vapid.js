#!/usr/bin/env node
// Prints the keys for the daily reminder. Paste them into Vercel → Settings → Environment Variables; do not commit them.
const crypto = require('crypto');
const jwk = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' });
const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');
console.log(`VAPID_PUBLIC_KEY=${pub}\nVAPID_PRIVATE_KEY=${jwk.d}\nCRON_SECRET=${crypto.randomBytes(24).toString('base64url')}`);
