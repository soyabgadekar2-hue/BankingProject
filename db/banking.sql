CREATE DATABASE IF NOT EXISTS banking_project;
USE banking_project;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'customer') DEFAULT 'customer',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  customer_id VARCHAR(20) UNIQUE NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL,
  phone VARCHAR(15) DEFAULT NULL,
  address VARCHAR(255) DEFAULT NULL,
  dob DATE DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS accounts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  account_number VARCHAR(20) UNIQUE NOT NULL,
  customer_id INT NOT NULL,
  account_type ENUM('savings', 'checking', 'credit') DEFAULT 'savings',
  balance DECIMAL(12,2) DEFAULT 0.00,
  status ENUM('active', 'inactive', 'blocked') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS beneficiaries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  account_number VARCHAR(20) NOT NULL,
  bank_name VARCHAR(100) NOT NULL,
  nickname VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  account_id INT NOT NULL,
  transaction_type ENUM('deposit', 'withdrawal', 'transfer', 'payment') NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  description VARCHAR(255) DEFAULT NULL,
  reference_no VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS loans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  loan_type VARCHAR(50) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  interest_rate DECIMAL(5,2) DEFAULT 0.00,
  term_months INT NOT NULL,
  status ENUM('approved', 'pending', 'rejected') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS cards (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  card_type ENUM('debit', 'credit') NOT NULL,
  card_number VARCHAR(20) UNIQUE NOT NULL,
  expiry_month INT NOT NULL,
  expiry_year INT NOT NULL,
  cvv VARCHAR(4) NOT NULL,
  status ENUM('active', 'inactive', 'blocked') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);

INSERT INTO users (full_name, email, password_hash, role) VALUES
('Admin User', 'admin@bank.com', '$2a$10$Rufx6cXXk/F1A9vYvH0vY.3D4E8mBVAFaSdmMUf3c.AXd4k2I9QTK', 'admin');

INSERT INTO customers (user_id, customer_id, full_name, email, phone, address)
VALUES (1, 'CUST1001', 'Admin User', 'admin@bank.com', '5550001111', 'Main Street 100');

INSERT INTO accounts (account_number, customer_id, account_type, balance, status)
VALUES ('ACC1001', 1, 'savings', 12000.00, 'active');

INSERT INTO beneficiaries (customer_id, name, account_number, bank_name, nickname)
VALUES (1, 'Jane Doe', 'ACC2001', 'City Bank', 'Jane');

INSERT INTO transactions (account_id, transaction_type, amount, description, reference_no)
VALUES (1, 'deposit', 12000.00, 'Initial deposit', 'TXN1001');

INSERT INTO loans (customer_id, loan_type, amount, interest_rate, term_months, status)
VALUES (1, 'Home Loan', 500000.00, 7.25, 60, 'approved');

INSERT INTO cards (customer_id, card_type, card_number, expiry_month, expiry_year, cvv, status)
VALUES (1, 'debit', '4111111111111111', 12, 2030, '123', 'active');
