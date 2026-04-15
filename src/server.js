const app = require("./app");
const connectToDatabase = require("./config/database");
const seedAdmin = require("./config/seedAdmin");

const PORT = process.env.PORT || 3000;

async function startServer() {
  await connectToDatabase();
  await seedAdmin();

  app.listen(PORT, () => {
    console.log(`Lost and Found Portal running at http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("Failed to start the server:", error);
  process.exit(1);
});
