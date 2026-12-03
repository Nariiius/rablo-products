const { ApiError } = require("./responses");

function validationError(details) {
  return new ApiError(400, "VALIDATION_ERROR", "Validation failed.", details);
}

function readBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw validationError([{ field: "body", message: "Send a JSON object." }]);
  }
  return body;
}

function readRequiredText(value, field, details) {
  if (typeof value !== "string" || value.trim() === "") {
    details.push({ field, message: "Enter a non-empty string." });
    return undefined;
  }
  return value.trim();
}

function readCreatedAt(value) {
  const datePattern = /^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/;
  if (typeof value !== "string" || !datePattern.test(value)) {
    return undefined;
  }

  // Date can roll an impossible day into the next month, so check the calendar date first.
  const calendarDate = value.slice(0, 10);
  const midnight = new Date(calendarDate + "T00:00:00.000Z");
  const timestamp = new Date(value);
  if (Number.isNaN(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== calendarDate) {
    return undefined;
  }
  if (Number.isNaN(timestamp.getTime())) {
    return undefined;
  }
  return timestamp;
}

function readProduct(requestBody) {
  const body = readBody(requestBody);
  const details = [];
  const productId = readRequiredText(body.productId, "productId", details);
  const name = readRequiredText(body.name, "name", details);
  const company = readRequiredText(body.company, "company", details);
  const { price, featured, rating } = body;
  const createdAt = readCreatedAt(body.createdAt);

  if (!Number.isFinite(price) || price < 0) {
    details.push({ field: "price", message: "Enter a number greater than or equal to 0." });
  }
  if (typeof featured !== "boolean") {
    details.push({ field: "featured", message: "Enter true or false." });
  }
  if (rating !== undefined && (!Number.isFinite(rating) || rating < 0 || rating > 5)) {
    details.push({ field: "rating", message: "Enter a number from 0 to 5 or omit the field." });
  }
  if (!createdAt) {
    details.push({ field: "createdAt", message: "Enter a real date using YYYY-MM-DD or an ISO timestamp with a timezone." });
  }
  if (details.length > 0) {
    throw validationError(details);
  }

  const productFields = { productId, name, price, featured, createdAt, company };
  if (rating !== undefined) {
    productFields.rating = rating;
  }
  return productFields;
}

function readCredentials(requestBody) {
  const body = readBody(requestBody);
  const details = [];
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = body.password;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    details.push({ field: "email", message: "Enter a valid email address." });
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    details.push({ field: "password", message: "Use 8 to 128 characters." });
  }
  if (details.length > 0) {
    throw validationError(details);
  }
  return { email, password };
}

function readThreshold(value, field, maximum = Infinity) {
  if (typeof value === "string" && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) {
    const threshold = Number(value);
    if (Number.isFinite(threshold) && threshold >= 0 && threshold <= maximum) {
      return threshold;
    }
  }
  const message = maximum === Infinity ? "Enter a non-negative number." : "Enter a number from 0 to 5.";
  throw validationError([{ field, message }]);
}

module.exports = { readProduct, readCredentials, readThreshold, validationError };
