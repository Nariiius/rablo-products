const { createServer } = require("node:http");
const { createApp } = require("./app");
const { connectDatabase } = require("./models");

async function start() {
  const mongodbUri = process.env.MONGODB_URI;
  const jwtSecret = process.env.JWT_SECRET;
  const port = Number(process.env.PORT || 3000);
  const allowedOrigins = [];
  for (const origin of (process.env.CORS_ORIGINS ?? "").split(",")) {
    const trimmedOrigin = origin.trim();
    if (trimmedOrigin !== "") {
      allowedOrigins.push(trimmedOrigin);
    }
  }

  if (!mongodbUri || !jwtSecret || Buffer.byteLength(jwtSecret) < 32) {
    console.error("Set MONGODB_URI and a randomly generated JWT_SECRET of at least 32 bytes.");
    process.exitCode = 1;
    return;
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error("Set PORT to a valid port number.");
    process.exitCode = 1;
    return;
  }
  try {
    await connectDatabase(mongodbUri);
  } catch (error) {
    console.error("Could not connect to MongoDB or initialise its indexes:", error.name);
    process.exit(1);
  }

  const app = createApp({ jwtSecret, allowedOrigins });
  const server = createServer(app);
  server.on("error", (error) => {
    console.error("Could not start the HTTP server:", error.code);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () => console.log("Products app listening on port", port));
}

start();
