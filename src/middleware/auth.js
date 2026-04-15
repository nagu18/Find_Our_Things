const User = require("../models/User");
const { setFlash } = require("../utils/flash");

async function attachUser(req, res, next) {
  if (!req.session.userId) {
    return next();
  }

  try {
    const user = await User.findById(req.session.userId);

    if (!user) {
      delete req.session.userId;
      return next();
    }

    req.currentUser = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireAuth(req, res, next) {
  if (req.currentUser) {
    return next();
  }

  setFlash(req, "error", "Please log in to continue.");
  return res.redirect("/login");
}

function requireGuest(req, res, next) {
  if (!req.currentUser) {
    return next();
  }

  setFlash(req, "info", "You are already logged in.");
  return res.redirect(req.currentUser.role === "admin" ? "/admin" : "/dashboard");
}

function requireAdmin(req, res, next) {
  if (req.currentUser?.role === "admin") {
    return next();
  }

  setFlash(req, "error", "Admin access is required for that page.");
  return res.redirect("/login");
}

module.exports = {
  attachUser,
  requireAuth,
  requireGuest,
  requireAdmin,
};
