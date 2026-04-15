const express = require("express");
const fs = require("fs/promises");
const path = require("path");
const multer = require("multer");

const Item = require("../models/Item");
const { requireAuth } = require("../middleware/auth");
const uploadItemImage = require("../middleware/itemUpload");
const asyncHandler = require("../utils/asyncHandler");
const { ITEM_CATEGORIES, ITEM_STATUSES, ITEM_TYPES } = require("../utils/constants");
const { setFlash } = require("../utils/flash");
const { findPotentialMatches } = require("../utils/matchItems");

const router = express.Router();

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getItemPayload(body) {
  return {
    type: body.type?.trim() || "",
    title: body.title?.trim() || "",
    description: body.description?.trim() || "",
    category: body.category?.trim() || "",
    location: body.location?.trim() || "",
    incidentDate: body.incidentDate?.trim() || "",
  };
}

function getImageUrlFromFile(file) {
  if (!file) {
    return "";
  }

  return `/uploads/items/${file.filename}`;
}

async function removeItemImage(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith("/uploads/")) {
    return;
  }

  const imagePath = path.join(
    __dirname,
    "..",
    "..",
    "public",
    imageUrl.replace(/^\//, "")
  );

  try {
    await fs.unlink(imagePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

function validateItem(payload) {
  if (!ITEM_TYPES.includes(payload.type)) {
    return "Please choose whether the item is lost or found.";
  }

  if (!payload.title || !payload.description || !payload.location) {
    return "Title, description, and location are required.";
  }

  if (!ITEM_CATEGORIES.includes(payload.category)) {
    return "Please select a valid category.";
  }

  const incidentDate = new Date(payload.incidentDate);
  if (Number.isNaN(incidentDate.valueOf())) {
    return "Please provide a valid incident date.";
  }

  return null;
}

async function getAuthorizedItem(itemId, currentUser) {
  const item = await Item.findById(itemId);

  if (!item) {
    return null;
  }

  const isOwner = String(item.reporter) === String(currentUser._id);
  const isAdmin = currentUser.role === "admin";

  if (!isOwner && !isAdmin) {
    return false;
  }

  return item;
}

function renderNewItemForm(res, formData, message, statusCode = 422) {
  res.locals.message = {
    type: "error",
    text: message,
  };

  return res.status(statusCode).render("items/new", {
    pageTitle: "Report an Item",
    categories: ITEM_CATEGORIES,
    types: ITEM_TYPES,
    formData,
  });
}

function handleItemImageUpload(req, res, next) {
  uploadItemImage.single("itemImage")(req, res, (error) => {
    if (!error) {
      return next();
    }

    let message = "Unable to upload the item image.";

    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      message = "Image must be 5MB or smaller.";
    } else if (error.message === "INVALID_IMAGE_TYPE") {
      message = "Please upload a JPG, PNG, WEBP, or GIF image.";
    }

    const finishWithError = () =>
      renderNewItemForm(res, getItemPayload(req.body), message);

    if (!req.file) {
      return finishWithError();
    }

    removeItemImage(getImageUrlFromFile(req.file))
      .catch((cleanupError) => {
        console.error("Failed to remove invalid uploaded image:", cleanupError);
      })
      .finally(finishWithError);
  });
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const filters = {};
    const keyword = req.query.q?.trim() || "";
    const type = req.query.type?.trim() || "";
    const category = req.query.category?.trim() || "";
    const status = req.query.status?.trim() || "";
    const location = req.query.location?.trim() || "";

    if (ITEM_TYPES.includes(type)) {
      filters.type = type;
    }

    if (ITEM_CATEGORIES.includes(category)) {
      filters.category = category;
    }

    if (ITEM_STATUSES.includes(status)) {
      filters.status = status;
    }

    if (location) {
      filters.location = new RegExp(escapeRegex(location), "i");
    }

    if (keyword) {
      const keywordRegex = new RegExp(escapeRegex(keyword), "i");
      filters.$or = [
        { title: keywordRegex },
        { description: keywordRegex },
        { category: keywordRegex },
        { location: keywordRegex },
      ];
    }

    const items = await Item.find(filters)
      .sort({ createdAt: -1 })
      .populate("reporter", "name email phone");

    res.render("items/index", {
      pageTitle: "Browse Items",
      items,
      categories: ITEM_CATEGORIES,
      statuses: ITEM_STATUSES,
      filters: {
        q: keyword,
        type,
        category,
        status,
        location,
      },
    });
  })
);

router.get("/new", requireAuth, (req, res) => {
  res.render("items/new", {
    pageTitle: "Report an Item",
    categories: ITEM_CATEGORIES,
    types: ITEM_TYPES,
    formData: {},
  });
});

router.post(
  "/",
  requireAuth,
  handleItemImageUpload,
  asyncHandler(async (req, res) => {
    const formData = getItemPayload(req.body);
    const validationError = validateItem(formData);
    const imageUrl = getImageUrlFromFile(req.file);

    if (validationError) {
      await removeItemImage(imageUrl);
      return renderNewItemForm(res, formData, validationError);
    }

    const item = await Item.create({
      ...formData,
      incidentDate: new Date(formData.incidentDate),
      imageUrl,
      reporter: req.currentUser._id,
    });

    setFlash(
      req,
      "success",
      "Item posted successfully. Review the suggested matches below."
    );
    res.redirect(`/items/${item._id}`);
  })
);

router.get(
  "/dashboard",
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await Item.find({ reporter: req.currentUser._id }).sort({
      createdAt: -1,
    });

    const stats = {
      total: items.length,
      open: items.filter((item) => item.status === "open").length,
      matched: items.filter((item) => item.status === "matched").length,
      recovered: items.filter((item) => item.status === "recovered").length,
    };

    res.render("items/dashboard", {
      pageTitle: "Your Dashboard",
      items,
      stats,
    });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const item = await Item.findById(req.params.id).populate(
      "reporter",
      "name email phone"
    );

    if (!item) {
      return res.status(404).render("404", {
        pageTitle: "Item Not Found",
      });
    }

    const reporterId = item.reporter ? String(item.reporter._id) : "";
    const suggestedMatches = await findPotentialMatches(item, 5);

    res.render("items/show", {
      pageTitle: item.title,
      item,
      suggestedMatches,
      statuses: ITEM_STATUSES,
      canManage:
        req.currentUser &&
        (reporterId === String(req.currentUser._id) ||
          req.currentUser.role === "admin"),
    });
  })
);

router.post(
  "/:id/status",
  requireAuth,
  asyncHandler(async (req, res) => {
    const item = await getAuthorizedItem(req.params.id, req.currentUser);

    if (item === false) {
      setFlash(req, "error", "You are not allowed to update that item.");
      return res.redirect("/items");
    }

    if (!item) {
      return res.status(404).render("404", {
        pageTitle: "Item Not Found",
      });
    }

    const status = req.body.status?.trim() || "";

    if (!ITEM_STATUSES.includes(status)) {
      setFlash(req, "error", "Invalid status selected.");
      return res.redirect(`/items/${req.params.id}`);
    }

    item.status = status;
    await item.save();

    setFlash(req, "success", "Item status updated.");
    res.redirect(`/items/${req.params.id}`);
  })
);

router.post(
  "/:id/delete",
  requireAuth,
  asyncHandler(async (req, res) => {
    const item = await getAuthorizedItem(req.params.id, req.currentUser);

    if (item === false) {
      setFlash(req, "error", "You are not allowed to delete that item.");
      return res.redirect("/items");
    }

    if (!item) {
      return res.status(404).render("404", {
        pageTitle: "Item Not Found",
      });
    }

    await removeItemImage(item.imageUrl);
    await item.deleteOne();
    setFlash(req, "success", "Item deleted successfully.");
    res.redirect(req.currentUser.role === "admin" ? "/admin" : "/dashboard");
  })
);

module.exports = router;
