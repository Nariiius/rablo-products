const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const { Router } = require("express");
const jwt = require("jsonwebtoken");
const { User } = require("../models");
const { ApiError, sendSuccess } = require("../responses");
const { readCredentials } = require("../validation");

const derivePasswordHash = promisify(scrypt);
const tokenIssuer = "rablo-products";
const tokenAudience = "rablo-products-api";
const hashLength = 64;
const missingUserSalt = randomBytes(16).toString("hex");
const missingUserHash = randomBytes(hashLength);

function createAuthRouter(jwtSecret) {
  const router = Router();

  router.post("/signup", async (request, response) => {
    const { email, password } = readCredentials(request.body);
    const passwordSalt = randomBytes(16).toString("hex");
    const passwordHash = await derivePasswordHash(password, passwordSalt, hashLength);
    const user = await User.create({ email, passwordSalt, passwordHash: passwordHash.toString("hex") });
    return sendSuccess(response, 201, "Account created. You can now sign in.", { email: user.email });
  });

  router.post("/login", async (request, response) => {
    const { email, password } = readCredentials(request.body);
    const user = await User.findOne({ email }).select("+passwordSalt +passwordHash");

    // Derive a hash for unknown emails as well to keep the login paths similar.
    const passwordSalt = user?.passwordSalt ?? missingUserSalt;
    const storedHash = user ? Buffer.from(user.passwordHash, "hex") : missingUserHash;
    const submittedHash = await derivePasswordHash(password, passwordSalt, hashLength);
    if (!timingSafeEqual(submittedHash, storedHash) || !user) {
      throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
    }

    const token = jwt.sign({}, jwtSecret, {
      algorithm: "HS256",
      subject: user.id,
      issuer: tokenIssuer,
      audience: tokenAudience,
      expiresIn: "1h"
    });
    return sendSuccess(response, 200, "Signed in.", { token });
  });

  return router;
}

function requireAuth(jwtSecret) {
  return (request, response, next) => {
    const authorization = request.get("Authorization") ?? "";
    const bearer = /^Bearer\s+(\S+)$/i.exec(authorization);

    if (!bearer) {
      response.set("WWW-Authenticate", "Bearer");
      return next(new ApiError(401, "AUTH_REQUIRED", "Sign in and send a Bearer token."));
    }
    try {
      jwt.verify(bearer[1], jwtSecret, {
        algorithms: ["HS256"],
        issuer: tokenIssuer,
        audience: tokenAudience
      });
    } catch {
      response.set("WWW-Authenticate", 'Bearer error="invalid_token"');
      return next(new ApiError(401, "INVALID_TOKEN", "Your token is invalid or expired. Sign in again."));
    }
    return next();
  };
}

module.exports = { createAuthRouter, requireAuth };
