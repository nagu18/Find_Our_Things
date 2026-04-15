const express = require("express");

const User = require("../models/User");
const { requireAuth, requireGuest } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { setFlash } = require("../utils/flash");

const router = express.Router();

router.get("/register", requireGuest, (req, res) => {
  res.render("auth/register", {
    pageTitle: "Create Account",
    formData: {},
  });
});

router.post(
  "/register",
  requireGuest,
  asyncHandler(async (req, res) => {
    const formData = {
      name: req.body.name?.trim() || "",
      email: req.body.email?.trim().toLowerCase() || "",
      phone: req.body.phone?.trim() || "",
    };

    const password = req.body.password || "";
    const confirmPassword = req.body.confirmPassword || "";

    if (!formData.name || !formData.email || !password) {
      res.locals.message = {
        type: "error",
        text: "Name, email, and password are required.",
      };

      return res.status(422).render("auth/register", {
        pageTitle: "Create Account",
        formData,
      });
    }

    if (password.length < 8) {
      res.locals.message = {
        type: "error",
        text: "Password must be at least 8 characters long.",
      };

      return res.status(422).render("auth/register", {
        pageTitle: "Create Account",
        formData,
      });
    }

    if (password !== confirmPassword) {
      res.locals.message = {
        type: "error",
        text: "Password confirmation does not match.",
      };

      return res.status(422).render("auth/register", {
        pageTitle: "Create Account",
        formData,
      });
    }

    const existingUser = await User.findOne({ email: formData.email });

    if (existingUser) {
      res.locals.message = {
        type: "error",
        text: "An account with that email already exists.",
      };

      return res.status(409).render("auth/register", {
        pageTitle: "Create Account",
        formData,
      });
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({
      ...formData,
      passwordHash,
    });

    req.session.userId = user._id.toString();
    setFlash(req, "success", "Welcome to the portal. Your account is ready.");
    res.redirect("/dashboard");
  })
);

router.get("/login", requireGuest, (req, res) => {
  res.render("auth/login", {
    pageTitle: "Login",
    formData: {},
  });
});

router.post(
  "/login",
  requireGuest,
  asyncHandler(async (req, res) => {
    const formData = {
      email: req.body.email?.trim().toLowerCase() || "",
    };
    const password = req.body.password || "";

    if (!formData.email || !password) {
      res.locals.message = {
        type: "error",
        text: "Email and password are required.",
      };

      return res.status(422).render("auth/login", {
        pageTitle: "Login",
        formData,
      });
    }

    const user = await User.findOne({ email: formData.email });
    const isPasswordValid = user
      ? await user.comparePassword(password)
      : false;

    if (!user || !isPasswordValid) {
      res.locals.message = {
        type: "error",
        text: "Invalid email or password.",
      };

      return res.status(401).render("auth/login", {
        pageTitle: "Login",
        formData,
      });
    }

    req.session.userId = user._id.toString();
    setFlash(req, "success", `Welcome back, ${user.name}.`);
    res.redirect(user.role === "admin" ? "/admin" : "/dashboard");
  })
);

router.post("/logout", requireAuth, (req, res, next) => {
  req.session.destroy((error) => {
    if (error) {
      return next(error);
    }

    res.clearCookie("connect.sid");
    return res.redirect("/");
  });
});

module.exports = router;
