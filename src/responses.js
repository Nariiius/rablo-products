class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function sendSuccess(response, status, message, payload) {
  return response.status(status).json({ success: true, message, data: payload });
}

function sendError(response, apiError) {
  return response.status(apiError.status).json({
    success: false,
    message: apiError.message,
    error: { code: apiError.code, details: apiError.details }
  });
}

function handleError(error, request, response, next) {
  if (response.headersSent) {
    return next(error);
  }
  if (error instanceof ApiError) {
    return sendError(response, error);
  }
  if (error.code === 11000 && error.keyPattern?.productId) {
    return sendError(response, new ApiError(409, "DUPLICATE_PRODUCT_ID", "That Product ID already exists."));
  }
  if (error.code === 11000 && error.keyPattern?.email) {
    return sendError(response, new ApiError(409, "DUPLICATE_EMAIL", "An account with that email already exists."));
  }
  if (error.name === "ValidationError") {
    const details = [];
    for (const issue of Object.values(error.errors)) {
      details.push({ field: issue.path, message: issue.message });
    }
    return sendError(response, new ApiError(400, "VALIDATION_ERROR", "Validation failed.", details));
  }
  if (error.type === "entity.parse.failed") {
    return sendError(response, new ApiError(400, "INVALID_JSON", "The request body must contain valid JSON."));
  }
  if (error.type === "entity.too.large") {
    return sendError(response, new ApiError(413, "BODY_TOO_LARGE", "The request body is too large."));
  }
  if (error.status === 415) {
    return sendError(response, new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "The request encoding or media type is unsupported."));
  }
  if (error.status === 400) {
    return sendError(response, new ApiError(400, "INVALID_REQUEST", "The request could not be read."));
  }
  const databaseErrors = [
    "MongooseServerSelectionError", "MongoServerSelectionError",
    "MongoNetworkError", "MongoNetworkTimeoutError", "MongoNotConnectedError"
  ];
  if (databaseErrors.includes(error.name)) {
    return sendError(response, new ApiError(503, "DATABASE_UNAVAILABLE", "The database is temporarily unavailable."));
  }

  console.error("Request failed:", request.method, error.name);
  return sendError(response, new ApiError(500, "INTERNAL_ERROR", "The server could not complete the request."));
}

module.exports = { ApiError, sendSuccess, handleError };
