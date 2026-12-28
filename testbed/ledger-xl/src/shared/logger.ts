export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

export type LogFields = Record<string, unknown>;

export interface Logger {
  level: LogLevel;
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  child(bindings: LogFields): Logger;
}

export interface LogSink {
  write(line: string): void;
}

const levelWeight: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

export function isLogLevel(value: string): value is LogLevel {
  return value in levelWeight;
}

const consoleSink: LogSink = {
  write(line) {
    process.stdout.write(`${line}\n`);
  },
};

function serializeFields(fields: LogFields): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) {
      continue;
    }
    if (value instanceof Error) {
      parts.push(`${key}=${JSON.stringify(value.message)}`);
      continue;
    }
    parts.push(`${key}=${typeof value === 'string' ? JSON.stringify(value) : JSON.stringify(value)}`);
  }
  return parts.join(' ');
}

export function createLogger(level: LogLevel = 'info', sink: LogSink = consoleSink, bindings: LogFields = {}): Logger {
  const threshold = levelWeight[level];

  function emit(entryLevel: Exclude<LogLevel, 'silent'>, message: string, fields: LogFields = {}): void {
    if (levelWeight[entryLevel] < threshold) {
      return;
    }
    const merged = { ...bindings, ...fields };
    const timestamp = new Date().toISOString();
    const suffix = Object.keys(merged).length > 0 ? ` ${serializeFields(merged)}` : '';
    sink.write(`${timestamp} ${entryLevel.toUpperCase().padEnd(5)} ${message}${suffix}`);
  }

  return {
    level,
    debug: (message, fields) => emit('debug', message, fields),
    info: (message, fields) => emit('info', message, fields),
    warn: (message, fields) => emit('warn', message, fields),
    error: (message, fields) => emit('error', message, fields),
    child(extra) {
      return createLogger(level, sink, { ...bindings, ...extra });
    },
  };
}

export const silentLogger: Logger = createLogger('silent');

export function createMemorySink(): LogSink & { lines: string[] } {
  const lines: string[] = [];
  return {
    lines,
    write(line) {
      lines.push(line);
    },
  };
}
