require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { verifyDB } = require('./config/db');
const authRoutes = require('./routes/auth');

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'affiliate-auth-mysql' });
});

app.use('/api/auth', authRoutes);

async function startServer() {
  try {
    await verifyDB();
    const port = Number(process.env.PORT || 5000);
    app.listen(port, () => {
      console.log(`Affiliate Auth API (MySQL) running on port ${port}`);
    });
  } catch (err) {
    console.error('Startup failed:', err);
    process.exit(1);
  }
}

startServer();
