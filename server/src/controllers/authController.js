const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const createToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      organization_id: user.organization_id
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
};

// Existing customer registration is preserved.
// Customers can provide an organisation slug; otherwise they join Legacy Workspace.
const register = async (req, res) => {
  try {
    const { name, email, password, organizationSlug } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        message: "Name, email and password are required"
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [normalizedEmail]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    const workspaceSlug = organizationSlug?.trim().toLowerCase()
      || "legacy-workspace";

    const organizationResult = await pool.query(
      "SELECT id, name, slug FROM organizations WHERE slug = $1",
      [workspaceSlug]
    );

    if (organizationResult.rows.length === 0) {
      return res.status(404).json({
        message: "Organisation not found. Check the organisation code."
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users
       (name, email, password_hash, role, organization_id)
       VALUES ($1, $2, $3, 'customer', $4)
       RETURNING id, name, email, role, organization_id`,
      [
        name.trim(),
        normalizedEmail,
        passwordHash,
        organizationResult.rows[0].id
      ]
    );

    const user = {
      ...result.rows[0],
      organization: organizationResult.rows[0].name,
      organization_slug: organizationResult.rows[0].slug
    };

    res.status(201).json({
      message: "Account created successfully",
      token: createToken(user),
      user
    });
  } catch (error) {
    console.error("Customer registration error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    res.status(500).json({
      message: "Unable to create account"
    });
  }
};

// First registrant becomes the organisation administrator.
const registerOrganization = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      organizationName,
      name,
      email,
      password
    } = req.body;

    if (
      !organizationName?.trim() ||
      !name?.trim() ||
      !email?.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Organisation name, your name, email and password are required"
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters"
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await client.query(
      "SELECT id FROM users WHERE email = $1",
      [normalizedEmail]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    const slug = organizationName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    if (!slug) {
      return res.status(400).json({
        message: "Please enter a valid organisation name"
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await client.query("BEGIN");

    const organizationResult = await client.query(
      `INSERT INTO organizations (name, slug)
       VALUES ($1, $2)
       RETURNING id, name, slug`,
      [organizationName.trim(), slug]
    );

    const organization = organizationResult.rows[0];

    const userResult = await client.query(
      `INSERT INTO users
       (name, email, password_hash, role, organization_id)
       VALUES ($1, $2, $3, 'admin', $4)
       RETURNING id, name, email, role, organization_id`,
      [
        name.trim(),
        normalizedEmail,
        passwordHash,
        organization.id
      ]
    );

    await client.query("COMMIT");

    const user = {
      ...userResult.rows[0],
      organization: organization.name,
      organization_slug: organization.slug
    };

    res.status(201).json({
      message: "Organisation created successfully",
      token: createToken(user),
      user,
      organization
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Organisation registration error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        message: "This email or organisation name is already registered"
      });
    }

    res.status(500).json({
      message: "Unable to create organisation"
    });
  } finally {
    client.release();
  }
};

const login = async (req, res) => {
  try {
    const { email, password, role } = req.body;
    const requestedRole = String(role || "").toLowerCase();

    if (!["customer", "agent", "admin"].includes(requestedRole)) {
      return res.status(400).json({
        message: "Please select a valid account type."
      });
    }

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    const result = await pool.query(
      `SELECT
         u.id,
         u.name,
         u.email,
         u.password_hash,
         u.role,
         u.organization_id,
         u.avatar_url,
         o.name AS organization,
         o.slug AS organization_slug
       FROM users u
       JOIN organizations o ON o.id = u.organization_id
       WHERE u.email = $1`,
      [email.trim().toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    const user = result.rows[0];

    const passwordMatch = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    if (user.role !== requestedRole) {
      const roleLabels = {
        customer: "Customer",
        agent: "Agent",
        admin: "Admin"
      };

      return res.status(403).json({
        message: `Access denied. Please use a ${roleLabels[requestedRole]} Profile.`
      });
    }

    delete user.password_hash;

    res.json({
      message: "Login successful",
      token: createToken(user),
      user
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      message: "Unable to login"
    });
  }
};

const getMe = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         u.id,
         u.name,
         u.email,
         u.role,
         u.organization_id,
         u.created_at,
         u.avatar_url,
         o.name AS organization,
         o.slug AS organization_slug
       FROM users u
       JOIN organizations o ON o.id = u.organization_id
       WHERE u.id = $1
       AND u.organization_id = $2`,
      [req.user.id, req.user.organization_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.json({
      user: result.rows[0]
    });
  } catch (error) {
    console.error("Get profile error:", error);

    res.status(500).json({
      message: "Unable to fetch user profile"
    });
  }
};

module.exports = {
  register,
  registerOrganization,
  login,
  getMe
};
