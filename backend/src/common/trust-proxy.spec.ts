import express from 'express';
import {
  configureTrustedReverseProxy,
  TRUSTED_REVERSE_PROXY_IP,
} from './trust-proxy.js';

describe('configureTrustedReverseProxy', () => {
  it('trusts only the exact Caddy address on the internal Compose network', () => {
    const app = express();
    configureTrustedReverseProxy(app);

    const trustProxy = app.get('trust proxy fn') as (
      address: string,
      hop: number,
    ) => boolean;

    expect(app.get('trust proxy')).toBe(TRUSTED_REVERSE_PROXY_IP);
    expect(trustProxy(TRUSTED_REVERSE_PROXY_IP, 0)).toBe(true);
    expect(trustProxy('172.30.0.4', 0)).toBe(false);
    expect(trustProxy('198.51.100.10', 0)).toBe(false);
  });
});
