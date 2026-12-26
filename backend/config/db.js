const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    console.log("Connecting...");

    const prod=process.env.NODE_ENV==="production";
    await mongoose.connect(prod ? process.env.MONGO_URI : (process.env.DEV_MONGO_URI || process.env.MONGO_URI), {
      ...(!prod && {dbName:"ignite_admin_dev"}),
      serverSelectionTimeoutMS: 5000,
    });

    console.log("✅ MongoDB Connected");
  } catch (error) {
    console.error("❌ MongoDB Error:");
    console.error(error);
  }
};

module.exports = connectDB;