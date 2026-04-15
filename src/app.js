require("dotenv").config();

const express = require("express");
const path = require("path");
const session = require("express-session");

const { attachUser } = require("./middleware/auth");
const authRoutes = require("./routes/auth");
const itemRoutes = require("./routes/items");
const adminRoutes = require("./routes/admin");
const indexRoutes = require("./routes/index");

const app = express();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.locals.formatDate = (value) => {
  if (!value) {
    return "Not specified";
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(new Date(value));
};

app.locals.capitalize = (value = "") => {
  if (!value) {
    return "";
  }

  return value.charAt(0).toUpperCase() + value.slice(1);
};

app.locals.truncate = (value = "", length = 120) => {
  if (value.length <= length) {
    return value;
  }

  return `${value.slice(0, length).trim()}...`;
};

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));
app.use(
  session({
    secret: process.env.SESSION_SECRET || "replace-this-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  })
);

app.use(attachUser);
app.use((req, res, next) => {
  res.locals.currentUser = req.currentUser || null;
  res.locals.activePath = req.path;
  res.locals.query = req.query || {};
  res.locals.message = req.session.message || null;
  delete req.session.message;
  next();
});

app.use("/", indexRoutes);
app.use("/", authRoutes);
app.use("/items", itemRoutes);
app.use("/admin", adminRoutes);

app.use((req, res) => {
  res.status(404).render("404", {
    pageTitle: "Page Not Found",
  });
});

app.use((error, req, res, next) => {
  console.error(error);

  if (res.headersSent) {
    return next(error);
  }

  res.status(500).render("500", {
    pageTitle: "Something Went Wrong",
    error,
  });
});

module.exports = app;
