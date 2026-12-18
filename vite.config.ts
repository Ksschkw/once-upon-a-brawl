import { defineConfig } from 'vite';

const PAGES = ['index', 'dev/index', 'dev/training', 'dev/animations', 'dev/moves', 'dev/gallery', 'dev/cutscenes', 'dev/lab', 'dev/audio', 'dev/vfx', 'dev/preview', 'dev/cover', 'dev/cast', 'dev/prop', 'dev/portraits'];

export default defineConfig({
  base: './',
  build: { target: 'es2022', rollupOptions: { input: Object.fromEntries(PAGES.map((p) => [p.replace('/', '-'), `${p}.html`])) } },
  plugins: [{
    // "/dev" without the slash means the desk too
    name: 'dev-slash',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/dev') return next();
        res.writeHead(302, { Location: '/dev/' });
        res.end();
      });
    },
  }],
});
