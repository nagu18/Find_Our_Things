const express = require("express");

const { requireAuth } = require("../middleware/auth");
const Item = require("../models/Item");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const [recentItems, totalItems, openItems, userCount] = await Promise.all([
      Item.find()
        .sort({ createdAt: -1 })
        .limit(6)
        .populate("reporter", "name"),
      Item.countDocuments(),
      Item.countDocuments({ status: { $in: ["open", "matched"] } }),
      User.countDocuments({ role: "user" }),
    ]);

    res.render("home", {
      pageTitle: "Online Lost and Found Portal",
      recentItems,
      stats: {
        totalItems,
        openItems,
        userCount,
      },
    });
  })
);

router.get("/dashboard", requireAuth, (req, res) => {
  res.redirect("/items/dashboard");
});

module.exports = router;
