const { db } = require('../db');
const bcrypt = require('bcryptjs');
const { generateToken } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password credentials' });
  }

  const token = generateToken(user);
  res.json({
    token,
    user: {
      id: user.id,
      org_id: user.org_id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
}

function register(req, res) {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'User with this email already exists' });
  }

  const userId = `usr_${uuidv4().substring(0, 8)}`;
  const passwordHash = bcrypt.hashSync(password, 10);
  const userRole = role || 'DEVELOPER';
  const orgId = 'org_default_01';

  db.prepare(`
    INSERT INTO users (id, org_id, name, email, password_hash, role)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userId, orgId, name, email, passwordHash, userRole);

  const newUser = { id: userId, org_id: orgId, name, email, role: userRole };
  const token = generateToken(newUser);

  res.status(201).json({ token, user: newUser });
}

function getCurrentUser(req, res) {
  res.json({ user: req.user });
}

module.exports = {
  login,
  register,
  getCurrentUser
};
