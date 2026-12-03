import { defineConfig } from 'vite';
export default defineConfig({ server: { proxy: { '/api': 'http://localhost:8795', '/room': { target: 'ws://localhost:8795', ws: true } } } });
