const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    suspended: {type:Boolean,default:false},
    otpStep: {type:Number,select:false},
    lastLogin: Date,
    resetHash:{type:String,select:false,index:true,sparse:true},
    resetSentAt:{type:Date,select:false},
    resetUntil:{type:Date,select:false},
    sessionVersion:{type:Number,default:0},
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 6,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);