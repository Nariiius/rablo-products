const { Router } = require("express");
const mongoose = require("mongoose");
const { Product } = require("../models");
const { ApiError, sendSuccess } = require("../responses");
const { readProduct, readThreshold, validationError } = require("../validation");
const { requireAuth } = require("./auth");

function publicProduct(product) {
  const { productId, name, price, featured, rating, createdAt, company } = product;
  return { id: product.id, productId, name, price, featured, rating, createdAt, company };
}

async function listProducts(response, filter) {
  const products = await Product.find(filter).sort({ createdAt: -1, _id: -1 });
  const productList = [];
  for (const product of products) {
    productList.push(publicProduct(product));
  }
  return sendSuccess(response, 200, "Products retrieved.", productList);
}

function readProductRecordId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw validationError([{ field: "id", message: "Use the id returned by the Products API." }]);
  }
  return id;
}

function createProductsRouter(jwtSecret) {
  const router = Router();
  const authenticate = requireAuth(jwtSecret);

  router.get("/", (request, response) => listProducts(response, {}));
  router.get("/featured", (request, response) => listProducts(response, { featured: true }));
  router.get("/price", (request, response) => {
    const priceLimit = readThreshold(request.query.lt, "lt");
    return listProducts(response, { price: { $lt: priceLimit } });
  });
  router.get("/rating", (request, response) => {
    const ratingLimit = readThreshold(request.query.gt, "gt", 5);
    return listProducts(response, { rating: { $gt: ratingLimit } });
  });

  router.post("/", authenticate, async (request, response) => {
    const product = await Product.create(readProduct(request.body));
    return sendSuccess(response, 201, "Product added.", publicProduct(product));
  });

  router.put("/:id", authenticate, async (request, response) => {
    const id = readProductRecordId(request.params.id);
    const replacement = readProduct(request.body);
    const update = { $set: replacement };
    if (replacement.rating === undefined) {
      update.$unset = { rating: 1 };
    }
    const product = await Product.findByIdAndUpdate(id, update, {
      returnDocument: "after",
      runValidators: true
    });
    if (!product) {
      throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }
    return sendSuccess(response, 200, "Product updated.", publicProduct(product));
  });

  router.delete("/:id", authenticate, async (request, response) => {
    const product = await Product.findByIdAndDelete(readProductRecordId(request.params.id));
    if (!product) {
      throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product not found.");
    }
    return sendSuccess(response, 200, "Product deleted.", { id: product.id });
  });

  return router;
}

module.exports = { createProductsRouter };
