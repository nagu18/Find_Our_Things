const express = require("express");

const Item = require("../models/Item");
const User = require("../models/User");
const { requireAdmin } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();

router.get(
  "/",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const [
      totalUsers,
      totalItems,
      lostItems,
      foundItems,
      openItems,
      recoveredItems,
      latestUsers,
      latestItems,
    ] = await Promise.all([
      User.countDocuments({ role: "user" }),
      Item.countDocuments(),
      Item.countDocuments({ type: "lost" }),
      Item.countDocuments({ type: "found" }),
      Item.countDocuments({ status: { $in: ["open", "matched"] } }),
      Item.countDocuments({ status: "recovered" }),
      User.find().sort({ createdAt: -1 }).limit(5),
      Item.find().sort({ createdAt: -1 }).limit(8).populate("reporter", "name"),
    ]);

    res.render("admin/index", {
      pageTitle: "Admin Dashboard",
      stats: {
        totalUsers,
        totalItems,
        lostItems,
        foundItems,
        openItems,
        recoveredItems,
      },
      latestUsers,
      latestItems,
    });
  })
);

module.exports = router;
