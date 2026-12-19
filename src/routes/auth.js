const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { requireAffiliateAuth } = require('../middleware/auth');
const { buildReferralCode } = require('../utils/referralCode');

const router = express.Router();

const ALLOWED_TRAFFIC = new Set([
  'instagram',
  'youtube',
  'blog',
  'whatsapp',
  'telegram',
  'email',
  'ads',
  'other',
]);

function formatReferralLink(code) {
  const base = (process.env.APP_BASE_URL || 'http://localhost:4200').replace(/\/+$/, '');
  return `${base}/?ref=${encodeURIComponent(code)}`;
}

function signToken(affiliate) {
  return jwt.sign(
    {
      sub: String(affiliate.id),
      referralCode: affiliate.referral_code,
      status: affiliate.status,
      tier: affiliate.tier,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function parseTrafficSources(input) {
  if (!Array.isArray(input) || input.length === 0) return ['other'];
  const filtered = input
    .map((v) => String(v).trim().toLowerCase())
    .filter((v) => ALLOWED_TRAFFIC.has(v));
  return filtered.length ? [...new Set(filtered)] : ['other'];
}

function mapAffiliateResponse(row) {
  const sources =
    typeof row.traffic_sources === 'string'
      ? JSON.parse(row.traffic_sources)
      : row.traffic_sources || ['other'];

  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    companyOrBrand: row.company_or_brand,
    referralCode: row.referral_code,
    referralLink: formatReferralLink(row.referral_code),
    referredBy: row.referred_by,
    trafficSources: sources,
    websiteOrSocialUrl: row.website_or_social_url,
    commissionRatePercent: Number(row.commission_rate_percent),
    tier: row.tier,
    status: row.status,
    payoutDetails: {
      method: row.payout_method,
      upiId: row.upi_id,
      bankAccountHolder: row.bank_account_holder,
      bankAccountLast4: row.bank_account_last4,
      ifscCode: row.ifsc_code,
      paypalEmail: row.paypal_email,
      taxIdOrPan: row.tax_id_or_pan,
      minimumPayoutInr: row.minimum_payout_inr,
    },
    stats: {
      clicks: row.clicks,
      conversions: row.conversions,
      pendingCommissionInr: Number(row.pending_commission_inr),
      paidCommissionInr: Number(row.paid_commission_inr),
    },
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
  };
}

// POST /api/auth/register
// router.post('/register', async (req, res) => {
//   try {
//     const {
//       fullName,
//       email,
//       password,
//       phone,
//       companyOrBrand,
//       referredByCode,
//       trafficSources,
//       websiteOrSocialUrl,
//       payoutMethod,
//       upiId,
//       bankAccountHolder,
//       bankAccountNumber,
//       ifscCode,
//       paypalEmail,
//       taxIdOrPan,
//       acceptTerms,
//     } = req.body;

//     if (!fullName || !email || !password) {
//       return res.status(400).json({ message: 'fullName, email, and password are required' });
//     }
//     if (String(password).length < 8) {
//       return res.status(400).json({ message: 'Password must be at least 8 characters' });
//     }
//     if (!acceptTerms) {
//       return res.status(400).json({ message: 'You must accept the affiliate program terms' });
//     }

//     const normalizedEmail = String(email).trim().toLowerCase();

//     const [existingRows] = await pool.execute(
//       'SELECT id FROM affiliates WHERE email = ? LIMIT 1',
//       [normalizedEmail]
//     );
//     if (existingRows.length > 0) {
//       return res.status(409).json({ message: 'An affiliate account with this email already exists' });
//     }

//     let referredBy = null;
//     if (referredByCode) {
//       const [parentRows] = await pool.execute(
//         'SELECT id FROM affiliates WHERE referral_code = ? AND status = ? LIMIT 1',
//         [String(referredByCode).trim().toUpperCase(), 'active']
//       );
//       if (parentRows.length > 0) {
//         referredBy = parentRows[0].id;
//       }
//     }

//     let referralCode = buildReferralCode(fullName);
//     for (let attempt = 0; attempt < 10; attempt += 1) {
//       const [codeRows] = await pool.execute(
//         'SELECT id FROM affiliates WHERE referral_code = ? LIMIT 1',
//         [referralCode]
//       );
//       if (codeRows.length === 0) break;
//       referralCode = buildReferralCode(fullName);
//     }

//     const passwordHash = await bcrypt.hash(String(password), 12);
//     const defaultRate = Number(process.env.DEFAULT_COMMISSION_RATE || 10);
//     const status = process.env.AUTO_APPROVE_AFFILIATES === 'true' ? 'active' : 'pending';
//     const cleanBankDigits = String(bankAccountNumber || '').replace(/\D/g, '');
//     const bankAccountLast4 = cleanBankDigits ? cleanBankDigits.slice(-4) : '';
//     const method = ['upi', 'bank', 'paypal'].includes(payoutMethod) ? payoutMethod : 'upi';
//     const sourcesJson = JSON.stringify(parseTrafficSources(trafficSources));

//     const [result] = await pool.execute(
//       `INSERT INTO affiliates (
//         full_name, email, password_hash, phone, company_or_brand,
//         referral_code, referred_by, traffic_sources, website_or_social_url,
//         commission_rate_percent, status, terms_accepted_at,
//         payout_method, upi_id, bank_account_holder, bank_account_last4,
//         ifsc_code, paypal_email, tax_id_or_pan
//       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?)`,
//       [
//         String(fullName).trim(),
//         normalizedEmail,
//         passwordHash,
//         phone ? String(phone).trim() : '',
//         companyOrBrand ? String(companyOrBrand).trim() : '',
//         referralCode,
//         referredBy,
//         sourcesJson,
//         websiteOrSocialUrl ? String(websiteOrSocialUrl).trim() : '',
//         Number.isFinite(defaultRate) ? defaultRate : 10,
//         status,
//         method,
//         upiId ? String(upiId).trim().toLowerCase() : '',
//         bankAccountHolder ? String(bankAccountHolder).trim() : '',
//         bankAccountLast4,
//         ifscCode ? String(ifscCode).trim().toUpperCase() : '',
//         paypalEmail ? String(paypalEmail).trim().toLowerCase() : '',
//         taxIdOrPan ? String(taxIdOrPan).trim().toUpperCase() : '',
//       ]
//     );

//     const [rows] = await pool.execute(
//       'SELECT * FROM affiliates WHERE id = ? LIMIT 1',
//       [result.insertId]
//     );
//     const affiliate = rows[0];
//     const token = signToken(affiliate);

//     return res.status(201).json({
//       message:
//         status === 'active'
//           ? 'Affiliate account created and active'
//           : 'Affiliate registration submitted for approval',
//       token,
//       affiliate: mapAffiliateResponse(affiliate),
//     });
//   } catch (err) {
//     if (err.code === 'ER_DUP_ENTRY') {
//       return res.status(409).json({ message: 'Email or referral code already exists' });
//     }
//     console.error('Register error:', err);
//     return res.status(500).json({ message: 'Failed to register affiliate' });
//   }
// });

router.post('/register', async(req, res)=>{
  const {
    fullName,
    email,
    password,
    phone,
    companyOrBrand,
    referredByCode,
    trafficSources,
    websiteOrSocialUrl,
    payoutMethod,
    upiId,
    bankAccountHolder,
    bankAccountNumber,
    ifscCode,
    paypalEmail,
    taxIdOrPan,
    acceptTerms,
  } = req.body || {};
  
  const normalizedEmail = req.body?.email
    ? String(req.body.email).trim().toLowerCase()
    : '';
  // Inside POST /api/auth/register
const conn = await pool.getConnection();
try {
  const [existingUsers] = await conn.execute(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    [normalizedEmail]
  );
  if (existingUsers.length > 0) {
    return res.status(409).json({ message: 'An affiliate account with this email already exists' });
  }

  let referredByAffiliateId = null;
  if (referredByCode) {
    const [parentRows] = await conn.execute(
      'SELECT id FROM affiliates WHERE referral_code = ? AND status = ? LIMIT 1',
      [String(referredByCode).trim().toUpperCase(), 'active']
    );
    if (parentRows.length > 0) {
      referredByAffiliateId = parentRows[0].id;
    }
  }

  let referralCode = buildReferralCode(fullName);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const [codeRows] = await conn.execute(
      'SELECT id FROM affiliates WHERE referral_code = ? LIMIT 1',
      [referralCode]
    );
    if (codeRows.length === 0) break;
    referralCode = buildReferralCode(fullName);
  }

  const passwordHash = await bcrypt.hash(String(password), 12);
  const defaultRate = Number(process.env.DEFAULT_COMMISSION_RATE || 10);
  const status = process.env.AUTO_APPROVE_AFFILIATES === 'true' ? 'active' : 'pending';
  const cleanBankDigits = String(bankAccountNumber || '').replace(/\D/g, '');
  const bankAccountLast4 = cleanBankDigits ? cleanBankDigits.slice(-4) : '';
  const method = ['upi', 'bank', 'paypal'].includes(payoutMethod) ? payoutMethod : 'upi';
  const sourcesJson = JSON.stringify(parseTrafficSources(trafficSources));

  await conn.beginTransaction();

  const [userResult] = await conn.execute(
    `INSERT INTO users (full_name, email, password_hash, phone, role)
     VALUES (?, ?, ?, ?, 'affiliate')`,
    [String(fullName).trim(), normalizedEmail, passwordHash, phone ? String(phone).trim() : '']
  );

  const userId = userResult.insertId;

  const [affResult] = await conn.execute(
    `INSERT INTO affiliates (
      user_id, company_or_brand, referral_code, referred_by_affiliate_id,
      traffic_sources, website_or_social_url, commission_rate_percent, status,
      terms_accepted_at, payout_method, upi_id, bank_account_holder,
      bank_account_last4, ifsc_code, paypal_email, tax_id_or_pan
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      companyOrBrand ? String(companyOrBrand).trim() : '',
      referralCode,
      referredByAffiliateId,
      sourcesJson,
      websiteOrSocialUrl ? String(websiteOrSocialUrl).trim() : '',
      Number.isFinite(defaultRate) ? defaultRate : 10,
      status,
      method,
      upiId ? String(upiId).trim().toLowerCase() : '',
      bankAccountHolder ? String(bankAccountHolder).trim() : '',
      bankAccountLast4,
      ifscCode ? String(ifscCode).trim().toUpperCase() : '',
      paypalEmail ? String(paypalEmail).trim().toLowerCase() : '',
      taxIdOrPan ? String(taxIdOrPan).trim().toUpperCase() : '',
    ]
  );

  await conn.commit();

  const [rows] = await conn.execute(
    `SELECT a.*, u.full_name, u.email, u.phone, u.last_login_at
     FROM affiliates a
     INNER JOIN users u ON u.id = a.user_id
     WHERE a.id = ? LIMIT 1`,
    [affResult.insertId]
  );

  const affiliate = rows[0];
  const token = signToken(affiliate);

  return res.status(201).json({
    message:
      status === 'active'
        ? 'Affiliate account created and active'
        : 'Affiliate registration submitted for approval',
    token,
    affiliate: mapAffiliateResponse(affiliate),
  });
} catch (err) {
  await conn.rollback();
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ message: 'Email or referral code already exists' });
  }
  console.error('Register error:', err);
  return res.status(500).json({ message: 'Failed to register affiliate' });
} finally {
  conn.release();
}

})

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'email and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const [rows] = await pool.execute(
      'SELECT * FROM affiliates WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const affiliate = rows[0];
    const passwordValid = await bcrypt.compare(String(password), affiliate.password_hash);
    if (!passwordValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (affiliate.status === 'suspended' || affiliate.status === 'rejected') {
      return res.status(403).json({
        message: `Affiliate account is ${affiliate.status}. Contact support for review.`,
      });
    }

    await pool.execute(
      'UPDATE affiliates SET last_login_at = NOW() WHERE id = ?',
      [affiliate.id]
    );
    affiliate.last_login_at = new Date();

    const token = signToken(affiliate);

    return res.json({
      token,
      affiliate: mapAffiliateResponse(affiliate),
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ message: 'Failed to log in' });
  }
});

// GET /api/auth/me
router.get('/me', requireAffiliateAuth, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM affiliates WHERE id = ? LIMIT 1',
      [req.affiliate.sub]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Affiliate not found' });
    }

    return res.json({ affiliate: mapAffiliateResponse(rows[0]) });
  } catch (err) {
    console.error('Profile error:', err);
    return res.status(500).json({ message: 'Failed to fetch affiliate profile' });
  }
});

module.exports = router;
