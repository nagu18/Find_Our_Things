const mongoose = require("mongoose");

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function connectToDatabase() {
  const mongoUri =
    process.env.MONGO_URI || "mongodb://127.0.0.1:27017/lost-items-portal";
  const maxRetries = Number(process.env.MONGO_CONNECT_RETRIES || 1);
  const retryDelayMs = Number(process.env.MONGO_CONNECT_RETRY_DELAY_MS || 3000);

  mongoose.set("strictQuery", true);

  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
      });
      console.log("Connected to MongoDB");
      return;
    } catch (error) {
      if (attempt === maxRetries) {
        throw error;
      }

      console.error(
        `MongoDB connection attempt ${attempt}/${maxRetries} failed: ${error.message}`
      );
      console.log(`Retrying MongoDB connection in ${retryDelayMs}ms...`);
      await sleep(retryDelayMs);
    }
  }
}

module.exports = connectToDatabase;
