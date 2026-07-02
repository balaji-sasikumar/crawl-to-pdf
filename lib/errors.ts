export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class InvalidUrlError extends AppError {
  constructor(message = "The provided URL is not a valid ChatGPT shared conversation link.") {
    super(message, 400, "INVALID_URL");
  }
}

export class ConversationNotFoundError extends AppError {
  constructor(message = "This shared conversation could not be found. It may have been deleted or the link is incorrect.") {
    super(message, 404, "CONVERSATION_NOT_FOUND");
  }
}

export class PrivateConversationError extends AppError {
  constructor(message = "This conversation is private or is no longer publicly shared.") {
    super(message, 403, "CONVERSATION_PRIVATE");
  }
}

export class CrawlTimeoutError extends AppError {
  constructor(message = "Timed out while loading the conversation. Please try again.") {
    super(message, 504, "CRAWL_TIMEOUT");
  }
}

export class NetworkError extends AppError {
  constructor(message = "A network error occurred while fetching the conversation.") {
    super(message, 502, "NETWORK_ERROR");
  }
}

export class UnsupportedPageStructureError extends AppError {
  constructor(message = "The conversation page structure is not recognized. ChatGPT may have changed its layout.") {
    super(message, 422, "UNSUPPORTED_PAGE_STRUCTURE");
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests. Please wait a moment and try again.") {
    super(message, 429, "RATE_LIMITED");
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof Error && error.name === "TimeoutError") {
    return new CrawlTimeoutError();
  }
  const message = error instanceof Error ? error.message : "An unexpected error occurred.";
  return new AppError(message, 500, "INTERNAL_ERROR");
}
