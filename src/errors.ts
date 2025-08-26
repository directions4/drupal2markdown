/**
 * Base error class for drupal-to-markdown application
 */
export abstract class BaseError extends Error {
  abstract readonly code: string;
  abstract readonly statusCode: number;
  readonly context?: Record<string, unknown>;
  readonly timestamp: Date;
  readonly cause?: Error;

  constructor(message: string, options?: { cause?: Error; context?: Record<string, unknown> }) {
    super(message);
    this.name = this.constructor.name;
    this.timestamp = new Date();
    this.context = options?.context;
    this.cause = options?.cause;

    // Maintain proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  /**
   * Convert error to structured format for logging
   */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      timestamp: this.timestamp.toISOString(),
      context: this.context,
      stack: this.stack,
      ...(this.cause && { cause: this.cause.toString() })
    };
  }
}

/**
 * Database-related errors
 */
export class DatabaseError extends BaseError {
  readonly code = 'DATABASE_ERROR';
  readonly statusCode = 500;

  constructor(message: string, options?: { cause?: Error; context?: Record<string, unknown> }) {
    super(message, options);
  }
}

/**
 * Database connection errors
 */
export class DatabaseConnectionError extends BaseError {
  readonly code = 'DATABASE_CONNECTION_ERROR';
  readonly statusCode = 503;

  constructor(message: string = 'Database connection failed', options?: { cause?: Error; context?: Record<string, unknown> }) {
    super(message, options);
  }
}

/**
 * Configuration-related errors
 */
export class ConfigurationError extends BaseError {
  readonly code = 'CONFIGURATION_ERROR';
  readonly statusCode = 400;

  constructor(message: string, options?: { cause?: Error; context?: Record<string, unknown> }) {
    super(message, options);
  }
}

/**
 * File system operation errors
 */
export class FileSystemError extends BaseError {
  readonly code = 'FILESYSTEM_ERROR';
  readonly statusCode = 500;

  constructor(message: string, options?: { cause?: Error; context?: Record<string, unknown> }) {
    super(message, options);
  }
}

/**
 * Content processing errors
 */
export class ContentProcessingError extends BaseError {
  readonly code = 'CONTENT_PROCESSING_ERROR';
  readonly statusCode = 422;

  constructor(message: string, options?: { cause?: Error; context?: Record<string, unknown> }) {
    super(message, options);
  }
}

/**
 * Migration process errors
 */
export class MigrationError extends BaseError {
  readonly code = 'MIGRATION_ERROR';
  readonly statusCode = 500;

  constructor(message: string, options?: { cause?: Error; context?: Record<string, unknown> }) {
    super(message, options);
  }
}

/**
 * Error factory for creating appropriate error types
 */
export class ErrorFactory {
  static createDatabaseError(message: string, cause?: Error, context?: Record<string, unknown>): DatabaseError {
    return new DatabaseError(message, { cause, context });
  }

  static createConnectionError(message?: string, cause?: Error, context?: Record<string, unknown>): DatabaseConnectionError {
    return new DatabaseConnectionError(message, { cause, context });
  }

  static createConfigError(message: string, cause?: Error, context?: Record<string, unknown>): ConfigurationError {
    return new ConfigurationError(message, { cause, context });
  }

  static createFileSystemError(message: string, cause?: Error, context?: Record<string, unknown>): FileSystemError {
    return new FileSystemError(message, { cause, context });
  }

  static createContentProcessingError(message: string, cause?: Error, context?: Record<string, unknown>): ContentProcessingError {
    return new ContentProcessingError(message, { cause, context });
  }

  static createMigrationError(message: string, cause?: Error, context?: Record<string, unknown>): MigrationError {
    return new MigrationError(message, { cause, context });
  }
}