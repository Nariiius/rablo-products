const path = require("node:path");
const express = require("express");
const cors = require("cors");
const { createAuthRouter } = require("./routes/auth");
const { createProductsRouter } = require("./routes/products");
const { ApiError, handleError } = require("./responses");

function createApp({ jwtSecret, allowedOrigins = [] }) {
  const app = express();

  const api = express.Router();
  api.use(cors({
    origin: allowedOrigins,
    methods: ["GET", "HEAD", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
  }));
  api.use((request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });
  api.use(express.json({ limit: "16kb" }));
  api.use("/auth", createAuthRouter(jwtSecret));
  api.use("/products", createProductsRouter(jwtSecret));
  api.use((request, response, next) => {
    next(new ApiError(404, "ROUTE_NOT_FOUND", "API route not found."));
  });
  app.use("/api", api);

  const publicFolder = path.join(__dirname, "..", "public");
  app.use(express.static(publicFolder, { extensions: ["html"] }));
  app.use(handleError);
  return app;
}

module.exports = { createApp };
