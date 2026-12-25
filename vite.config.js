import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    strictPort: true,
    allowedHosts: ['.app.github.dev'],
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyReq, req) => {
            if (req.headers.host) proxyReq.setHeader('x-forwarded-host', req.headers.host);
            proxyReq.setHeader('x-forwarded-proto', req.headers['x-forwarded-proto'] || 'https');
          });
        }
      }
    }
  }
});
