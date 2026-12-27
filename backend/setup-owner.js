const path = require("node:path");
const fs = require("node:fs");
const readline = require("node:readline/promises");
const mongoose = require("mongoose");
const OTPAuth = require("otpauth");
const User = require("./models/User");
const file = path.join(__dirname, ".env");
require("dotenv").config({ path: file });
async function setup() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.OWNER_USER_ID ||
    process.env.OWNER_TOTP_SECRET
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
    if (!process.argv.includes("--totp")) {
      fs.appendFileSync(
        file,
        "\nOWNER_USER_ID=" + account.id + "\nLOCAL_OWNER_PASSWORD_ONLY=true\n",
        { mode: 0o600 },
      );
      console.log(
        "Local owner configured. Restart the backend and sign in again.",
      );
      return;
    }
    const secret = new OTPAuth.Secret({ size: 20 });
    console.log(
      "Private setup key for your authenticator (time based, SHA1, 6 digits, 30 seconds). Keep it offline and do not share:",
      secret.base32,
    );
    const code = (
      await rl.question("Confirm the current authenticator code: ")
    ).trim();
    if (new OTPAuth.TOTP({ secret }).validate({ token: code }) === null)
      throw Error();
    fs.appendFileSync(
      file,
      "\nOWNER_USER_ID=" +
        account.id +
        "\nOWNER_TOTP_SECRET=" +
        secret.base32 +
        "\n",
      { mode: 0o600 },
    );
    console.log(
      "Owner configured. Restart your backend and sign in with a fresh code.",
    );
  } finally {
    rl.close();
    await mongoose.disconnect();
  }
}
setup().catch(() => {
  console.error(
    "Setup stopped. Check the development DB, existing owner settings and authenticator.",
  );
  process.exitCode = 1;
});
