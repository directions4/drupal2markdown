import { BaseError } from './errors';

export enum LogLevel {
  ERROR = 0,
  WARN = 1,
  INFO = 2,
  DEBUG = 3,
}

export interface LogContext {
  [key: string]: unknown;
}

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: Date;
  context?: LogContext;
  error?: BaseError | Error;
}

/**
 * Structured logger for consistent logging across the application
 */
export class Logger {
  private readonly componentName: string;
  private readonly minLevel: LogLevel;

  constructor(componentName: string, minLevel: LogLevel = LogLevel.INFO) {
    this.componentName = componentName;
    this.minLevel = minLevel;
  }

  /**
   * Log error level messages
   */
  error(message: string, error?: BaseError | Error, context?: LogContext): void {
    if (this.shouldLog(LogLevel.ERROR)) {
      this.writeLog({
        level: LogLevel.ERROR,
        message,
        timestamp: new Date(),
        context,
        error,
      });
    }
  }

  /**
   * Log warning level messages
   */
  warn(message: string, context?: LogContext): void {
    if (this.shouldLog(LogLevel.WARN)) {
      this.writeLog({
        level: LogLevel.WARN,
        message,
        timestamp: new Date(),
        context,
      });
    }
  }

  /**
   * Log info level messages
   */
  info(message: string, context?: LogContext): void {
    if (this.shouldLog(LogLevel.INFO)) {
      this.writeLog({
        level: LogLevel.INFO,
        message,
        timestamp: new Date(),
        context,
      });
    }
  }

  /**
   * Log debug level messages
   */
  debug(message: string, context?: LogContext): void {
    if (this.shouldLog(LogLevel.DEBUG)) {
      this.writeLog({
        level: LogLevel.DEBUG,
        message,
        timestamp: new Date(),
        context,
      });
    }
  }

  /**
   * Create a child logger with additional context
   */
  child(additionalContext: LogContext): Logger {
    const childLogger = new Logger(this.componentName, this.minLevel);
    childLogger.writeLog = (entry: LogEntry) => {
      this.writeLog({
        ...entry,
        context: { ...entry.context, ...additionalContext },
      });
    };
    return childLogger;
  }

  private shouldLog(level: LogLevel): boolean {
    return level <= this.minLevel;
  }

  private writeLog(entry: LogEntry): void {
    const logData = this.formatLogEntry(entry);
    
    switch (entry.level) {
      case LogLevel.ERROR:
        console.error(logData);
        break;
      case LogLevel.WARN:
        console.warn(logData);
        break;
      case LogLevel.INFO:
        console.info(logData);
        break;
      case LogLevel.DEBUG:
        console.debug(logData);
        break;
    }
  }

  private formatLogEntry(entry: LogEntry): string {
    const levelNames = {
      [LogLevel.ERROR]: 'ERROR',
      [LogLevel.WARN]: 'WARN',
      [LogLevel.INFO]: 'INFO',
      [LogLevel.DEBUG]: 'DEBUG',
    };

    const baseLog: any = {
      timestamp: entry.timestamp.toISOString(),
      level: levelNames[entry.level],
      component: this.componentName,
      message: entry.message,
      ...(entry.context && { context: entry.context }),
    };

    if (entry.error) {
      if (entry.error instanceof BaseError) {
        baseLog.error = entry.error.toJSON();
      } else {
        baseLog.error = {
          name: entry.error.name,
          message: entry.error.message,
          stack: entry.error.stack,
        };
      }
    }

    return JSON.stringify(baseLog, null, 2);
  }
}

/**
 * Logger factory for consistent logger creation
 */
export class LoggerFactory {
  private static logLevel: LogLevel = process.env.NODE_ENV === 'development' ? LogLevel.DEBUG : LogLevel.INFO;

  static getLogger(componentName: string): Logger {
    return new Logger(componentName, this.logLevel);
  }

  static setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }
}