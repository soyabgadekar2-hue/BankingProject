const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const pool = require("./config/db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || "banking-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, secure: false, maxAge: 60 * 60 * 1000 },
  })
);
app.use(express.static(path.join(__dirname, "public")));

function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Unauthorized. Please log in first." });
  }
  next();
}

async function getCurrentCustomer(req) {
  console.log("Session User ID:", req.session.userId);

  const [rows] = await pool.query(
    "SELECT * FROM customers WHERE user_id = ?",
    [req.session.userId]
  );

  console.log("Customer Found:", rows);

  return rows[0];
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Banking API is running" });
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { full_name, email, password } = req.body;
    if (!full_name || !email || !password) {
      return res.status(400).json({ error: "Full name, email, and password are required." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [userResult] = await pool.query(
      "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'customer')",
      [full_name, email, passwordHash]
    );

    const customerId = `CUST${Date.now()}`;
    await pool.query(
      "INSERT INTO customers (user_id, customer_id, full_name, email) VALUES (?, ?, ?, ?)",
      [userResult.insertId, customerId, full_name, email]
    );

    res.status(201).json({ message: "Registration successful. Please log in." });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "A user with this email already exists." });
    }
    res.status(500).json({ error: "Registration failed", details: error.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
    const user = rows[0];

    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    req.session.userId = user.id;
    req.session.fullName = user.full_name;
    req.session.role = user.role;

    res.json({ message: "Login successful", user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role } });
  } catch (error) {
    res.status(500).json({ error: "Login failed", details: error.message });
  }
});

app.post("/api/auth/logout", requireAuth, (req, res) => {
  req.session.destroy(() => {
    res.json({ message: "Logout successful" });
  });
});

app.get("/api/auth/me", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    res.json({ user: { id: req.session.userId, full_name: req.session.fullName, role: req.session.role }, customer });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/customers", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    if (!customer) {
      return res.status(404).json({ error: "Customer profile not found" });
    }
    res.json(customer);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/customers", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const { phone, address, dob } = req.body;
    await pool.query(
      "UPDATE customers SET phone = ?, address = ?, dob = ? WHERE id = ?",
      [phone || null, address || null, dob || null, customer.id]
    );
    res.status(201).json({ message: "Customer profile updated" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/customers/:id", requireAuth, async (req, res) => {
  try {
    const { phone, address, dob } = req.body;
    await pool.query("UPDATE customers SET phone = ?, address = ?, dob = ? WHERE id = ? AND user_id = ?", [phone, address, dob, req.params.id, req.session.userId]);
    res.json({ message: "Customer updated" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/customers/:id", requireAuth, async (req, res) => {
  try {
    await pool.query("DELETE FROM customers WHERE id = ? AND user_id = ?", [req.params.id, req.session.userId]);
    res.json({ message: "Customer deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/accounts", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const [rows] = await pool.query("SELECT * FROM accounts WHERE customer_id = ? ORDER BY created_at DESC", [customer.id]);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/accounts", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const { account_type, balance, status } = req.body;
    const accountNumber = `ACC${Date.now()}`;
    const [result] = await pool.query(
      "INSERT INTO accounts (account_number, customer_id, account_type, balance, status) VALUES (?, ?, ?, ?, ?)",
      [accountNumber, customer.id, account_type || "savings", balance || 0, status || "active"]
    );
    res.status(201).json({ id: result.insertId, account_number: accountNumber, customer_id: customer.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/accounts/:id", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const { account_type, balance, status } = req.body;
    await pool.query(
      "UPDATE accounts SET account_type = ?, balance = ?, status = ? WHERE id = ? AND customer_id = ?",
      [account_type, balance, status, req.params.id, customer.id]
    );
    res.json({ message: "Account updated" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/accounts/:id", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    await pool.query("DELETE FROM accounts WHERE id = ? AND customer_id = ?", [req.params.id, customer.id]);
    res.json({ message: "Account deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/transactions", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const [rows] = await pool.query(
      "SELECT t.* FROM transactions t JOIN accounts a ON a.id = t.account_id WHERE a.customer_id = ? ORDER BY t.created_at DESC",
      [customer.id]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/transactions", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const { account_id, transaction_type, amount, description, reference_no } = req.body;
    const [accountRows] = await pool.query("SELECT id FROM accounts WHERE id = ? AND customer_id = ?", [account_id, customer.id]);
    if (!accountRows.length) {
      return res.status(404).json({ error: "Account not found for this customer" });
    }
    const [result] = await pool.query(
      "INSERT INTO transactions (account_id, transaction_type, amount, description, reference_no) VALUES (?, ?, ?, ?, ?)",
      [account_id, transaction_type || "deposit", amount || 0, description || "", reference_no || `TXN${Date.now()}`]
    );
    res.status(201).json({ id: result.insertId, account_id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/transactions/:id", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const { description } = req.body;
    await pool.query(
      "UPDATE transactions t JOIN accounts a ON a.id = t.account_id SET t.description = ? WHERE t.id = ? AND a.customer_id = ?",
      [description, req.params.id, customer.id]
    );
    res.json({ message: "Transaction updated" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/transactions/:id", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    await pool.query(
      "DELETE t FROM transactions t JOIN accounts a ON a.id = t.account_id WHERE t.id = ? AND a.customer_id = ?",
      [req.params.id, customer.id]
    );
    res.json({ message: "Transaction deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/loans", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const [rows] = await pool.query("SELECT * FROM loans WHERE customer_id = ? ORDER BY created_at DESC", [customer.id]);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/loans", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const { loan_type, amount, interest_rate, term_months, status } = req.body;
    const [result] = await pool.query(
      "INSERT INTO loans (customer_id, loan_type, amount, interest_rate, term_months, status) VALUES (?, ?, ?, ?, ?, ?)",
      [customer.id, loan_type || "personal", amount || 0, interest_rate || 0, term_months || 12, status || "pending"]
    );
    res.status(201).json({ id: result.insertId, customer_id: customer.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/loans/:id", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const { status } = req.body;
    await pool.query("UPDATE loans SET status = ? WHERE id = ? AND customer_id = ?", [status, req.params.id, customer.id]);
    res.json({ message: "Loan updated" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/loans/:id", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    await pool.query("DELETE FROM loans WHERE id = ? AND customer_id = ?", [req.params.id, customer.id]);
    res.json({ message: "Loan deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/cards", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const [rows] = await pool.query("SELECT * FROM cards WHERE customer_id = ? ORDER BY created_at DESC", [customer.id]);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/cards", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const { card_type, card_number, expiry_month, expiry_year, cvv, status } = req.body;
    const [result] = await pool.query(
      "INSERT INTO cards (customer_id, card_type, card_number, expiry_month, expiry_year, cvv, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [customer.id, card_type || "debit", card_number || `4111${Date.now().toString().slice(-8)}`, expiry_month || 12, expiry_year || 2030, cvv || "123", status || "active"]
    );
    res.status(201).json({ id: result.insertId, customer_id: customer.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/cards/:id", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const { status } = req.body;
    await pool.query("UPDATE cards SET status = ? WHERE id = ? AND customer_id = ?", [status, req.params.id, customer.id]);
    res.json({ message: "Card updated" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/cards/:id", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    await pool.query("DELETE FROM cards WHERE id = ? AND customer_id = ?", [req.params.id, customer.id]);
    res.json({ message: "Card deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/beneficiaries", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const [rows] = await pool.query("SELECT * FROM beneficiaries WHERE customer_id = ? ORDER BY created_at DESC", [customer.id]);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/beneficiaries", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const { name, account_number, bank_name, nickname } = req.body;
    const [result] = await pool.query(
      "INSERT INTO beneficiaries (customer_id, name, account_number, bank_name, nickname) VALUES (?, ?, ?, ?, ?)",
      [customer.id, name, account_number, bank_name, nickname || ""]
    );
    res.status(201).json({ id: result.insertId, customer_id: customer.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put("/api/beneficiaries/:id", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    const { name, account_number, bank_name, nickname } = req.body;
    await pool.query(
      "UPDATE beneficiaries SET name = ?, account_number = ?, bank_name = ?, nickname = ? WHERE id = ? AND customer_id = ?",
      [name, account_number, bank_name, nickname, req.params.id, customer.id]
    );
    res.json({ message: "Beneficiary updated" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete("/api/beneficiaries/:id", requireAuth, async (req, res) => {
  try {
    const customer = await getCurrentCustomer(req);
    await pool.query("DELETE FROM beneficiaries WHERE id = ? AND customer_id = ?", [req.params.id, customer.id]);
    res.json({ message: "Beneficiary deleted" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Banking app is running on http://localhost:${PORT}`);
});
