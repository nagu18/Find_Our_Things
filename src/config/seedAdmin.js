const User = require("../models/User");

async function seedAdmin() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD?.trim();

  if (!adminEmail || !adminPassword) {
    return;
  }

  const existingAdmin = await User.findOne({ email: adminEmail });

  if (existingAdmin) {
    return;
  }

  const passwordHash = await User.hashPassword(adminPassword);

  await User.create({
    name: process.env.ADMIN_NAME?.trim() || "Portal Admin",
    email: adminEmail,
    phone: process.env.ADMIN_PHONE?.trim() || "",
    passwordHash,
    role: "admin",
  });

  console.log(`Seeded admin account for ${adminEmail}`);
}

module.exports = seedAdmin;
