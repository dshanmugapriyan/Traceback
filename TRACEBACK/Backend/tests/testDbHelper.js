const { spawn } = require('child_process');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { connectDB, disconnectDB } = require('../config/db');

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function findLocalMongodBinary() {
  if (process.env.MONGOD_PATH && fs.existsSync(process.env.MONGOD_PATH)) {
    return process.env.MONGOD_PATH;
  }

  const programFilesBase = 'C:\\Program Files\\MongoDB\\Server';
  if (fs.existsSync(programFilesBase)) {
    const versions = fs.readdirSync(programFilesBase).sort().reverse();
    for (const ver of versions) {
      const candidate = path.join(programFilesBase, ver, 'bin', 'mongod.exe');
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return 'mongod';
}

function waitForPort(port, timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tryConnect = () => {
      const socket = net.createConnection({ port, host: '127.0.0.1' });
      socket.once('connect', () => {
        socket.destroy();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timed out waiting for test mongod on port ${port}`));
        } else {
          setTimeout(tryConnect, 150);
        }
      });
    };
    tryConnect();
  });
}

async function startTestDatabase() {
  if (process.env.TEST_MONGODB_URI) {
    await connectDB(process.env.TEST_MONGODB_URI);
    return {
      uri: process.env.TEST_MONGODB_URI,
      stop: async () => {
        await disconnectDB();
      },
    };
  }

  const port = await findFreePort();
  const dbPath = fs.mkdtempSync(path.join(os.tmpdir(), 'traceback-mongo-'));
  const mongodBin = findLocalMongodBinary();

  const child = spawn(
    mongodBin,
    ['--dbpath', dbPath, '--port', String(port), '--bind_ip', '127.0.0.1', '--nojournal'],
    {
      stdio: 'ignore',
      windowsHide: true,
    }
  );

  // MongoDB 8 removed --nojournal; fallback without --nojournal if it exited immediately
  let activeChild = child;
  const earlyExit = await new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), 400);
    child.once('exit', (code) => {
      clearTimeout(timer);
      resolve(code !== 0);
    });
  });

  if (earlyExit) {
    activeChild = spawn(
      mongodBin,
      ['--dbpath', dbPath, '--port', String(port), '--bind_ip', '127.0.0.1'],
      {
        stdio: 'ignore',
        windowsHide: true,
      }
    );
  }

  await waitForPort(port, 20000);
  const uri = `mongodb://127.0.0.1:${port}/traceback_test`;
  await connectDB(uri);

  return {
    uri,
    stop: async () => {
      await disconnectDB();
      if (activeChild && !activeChild.killed) {
        activeChild.kill('SIGTERM');
      }
      await new Promise((r) => setTimeout(r, 300));
      fs.rmSync(dbPath, { recursive: true, force: true });
    },
  };
}

module.exports = {
  startTestDatabase,
};
