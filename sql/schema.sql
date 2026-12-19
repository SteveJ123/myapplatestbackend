CREATE DATABASE IF NOT EXISTS affiliate_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE affiliate_db;

CREATE TABLE IF NOT EXISTS affiliates (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(30) NOT NULL DEFAULT '',
  company_or_brand VARCHAR(150) NOT NULL DEFAULT '',

  referral_code VARCHAR(32) NOT NULL UNIQUE,
  referred_by BIGINT UNSIGNED NULL,
  traffic_sources JSON NOT NULL,
  website_or_social_url VARCHAR(255) NOT NULL DEFAULT '',
  commission_rate_percent DECIMAL(5, 2) NOT NULL DEFAULT 10.00,
  tier ENUM('bronze', 'silver', 'gold', 'platinum') NOT NULL DEFAULT 'bronze',
  status ENUM('pending', 'active', 'suspended', 'rejected') NOT NULL DEFAULT 'pending',
  terms_accepted_at DATETIME NOT NULL,

  payout_method ENUM('upi', 'bank', 'paypal') NOT NULL DEFAULT 'upi',
  upi_id VARCHAR(120) NOT NULL DEFAULT '',
  bank_account_holder VARCHAR(150) NOT NULL DEFAULT '',
  bank_account_last4 VARCHAR(4) NOT NULL DEFAULT '',
  ifsc_code VARCHAR(20) NOT NULL DEFAULT '',
  paypal_email VARCHAR(190) NOT NULL DEFAULT '',
  tax_id_or_pan VARCHAR(30) NOT NULL DEFAULT '',
  minimum_payout_inr INT UNSIGNED NOT NULL DEFAULT 1000,

  clicks INT UNSIGNED NOT NULL DEFAULT 0,
  conversions INT UNSIGNED NOT NULL DEFAULT 0,
  pending_commission_inr DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  paid_commission_inr DECIMAL(12, 2) NOT NULL DEFAULT 0.00,

  last_login_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_affiliates_referred_by (referred_by),
  CONSTRAINT fk_affiliates_referred_by
    FOREIGN KEY (referred_by) REFERENCES affiliates(id)
    ON DELETE SET NULL
);
