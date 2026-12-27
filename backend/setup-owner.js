const path = require("node:path");
const fs = require("node:fs");
const readline = require("node:readline/promises");
const mongoose = require("mongoose");
const User = require("./models/User");
const file = path.join(__dirname, ".env");
require("dotenv").config({ path: file });
async function setup() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.OWNER_USER_ID
  )
    throw Error();
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    const email = (await rl.question("Your registered local Ignite AI email: "))
      .trim()
      .toLowerCase();
    await mongoose.connect(process.env.DEV_MONGO_URI || process.env.MONGO_URI, {
      dbName: "ignite_admin_dev",
      serverSelectionTimeoutMS: 6000,
    });
    const account = await User.findOne({
      email,
      suspended: { $ne: true },
    }).select("_id");
    if (!account) return console.log("Sign up in the local workspace first.");
    fs.appendFileSync(file, "\nOWNER_USER_ID=" + account.id + "\n", { mode: 0o600 });
    console.log("Local owner configured. Restart the backend and sign in again.");
  } finally {
    rl.close();
    await mongoose.disconnect();
  }
}
setup().catch(() => {
  console.error(
    "Setup stopped. Check the development DB, existing owner settings.",
  );
  process.exitCode = 1;
});
