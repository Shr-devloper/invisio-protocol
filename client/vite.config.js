import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * @param {{ mode: string }}
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Must match server PORT (default 5050). Override: VITE_DEV_PROXY_TARGET=http://127.0.0.1:5000
  const target = env.VITE_DEV_PROXY_TARGET || env.VITE_API_PROXY || 'http://127.0.0.1:5050';

  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api/, '')
        }
      }
    }
  };
});
