const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
  productId: { type: String, required: true, trim: true, unique: true },
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  featured: { type: Boolean, required: true },
  rating: { type: Number, min: 0, max: 5 },
  createdAt: { type: Date, required: true },
  company: { type: String, required: true, trim: true }
}, { versionKey: false });

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  passwordSalt: { type: String, required: true, select: false },
  passwordHash: { type: String, required: true, select: false }
});

const Product = mongoose.model("Product", productSchema);
const User = mongoose.model("User", userSchema);

async function connectDatabase(mongodbUri) {
  await mongoose.connect(mongodbUri, {
    serverSelectionTimeoutMS: 5000,
    bufferCommands: false
  });

  // Wait for the unique indexes before accepting requests.
  await Promise.all([Product.init(), User.init()]);
}

module.exports = { Product, User, connectDatabase };
