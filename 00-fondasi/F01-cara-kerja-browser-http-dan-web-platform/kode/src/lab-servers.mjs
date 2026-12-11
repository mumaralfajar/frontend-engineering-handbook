// File: src/lab-servers.mjs
import { createAppServer } from './app-server.mjs';
import { createApiServer } from './api-server.mjs';

const appPort = Number(process.env.APP_PORT ?? 3101);
const apiPort = Number(process.env.API_PORT ?? 3102);

const appServer = createAppServer();
const apiServer = createApiServer({
  allowedOrigins: [`http://127.0.0.1:${appPort}`, `http://localhost:${appPort}`],
  allowCredentials: true,
  secureCookies: false,
});

appServer.listen(appPort, '127.0.0.1', () => {
  console.log(`App server berjalan di http://127.0.0.1:${appPort}`);
});

apiServer.listen(apiPort, '127.0.0.1', () => {
  console.log(`API server berjalan di http://127.0.0.1:${apiPort}`);
});

function shutdown() {
  appServer.close();
  apiServer.close();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
