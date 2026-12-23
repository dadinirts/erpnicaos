require('./registerAliases');
const path = require('path');

// Make sure we are running Node.js 20+
const [major] = process.versions.node.split('.').map(parseFloat);
if (major < 20) {
  console.log('Please upgrade your Node.js version to at least 20 or greater.\n');
  process.exit(1);
}

// Load environment variables from backend/.env and backend/.env.local if present
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
require('dotenv').config({ path: path.join(__dirname, '..', '.env.local') });

const { isConfigured, connectDatabase, prisma } = require('./config/database');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Logins will fail until it is configured.');
}

if (isConfigured()) {
  connectDatabase()
    .then(() => {
      console.log('PostgreSQL connected via Prisma.');
    })
    .catch((error: unknown) => {
      const err = error as { message?: string };
      console.error(`PostgreSQL connection failed: ${err?.message}`);
    });
} else {
  console.warn('DATABASE_URL is not set. Configure it before handling database requests.');
}

const app = require('./app');
app.set('port', process.env.PORT || 8888);
const server = app.listen(app.get('port'), () => {
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : app.get('port');
  console.log(`Express running -> On PORT : ${port}`);
});

const shutdown = async () => {
  server.close(async () => {
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export {};
