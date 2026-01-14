// Polyfills for browser environment
import { Buffer } from 'buffer'
import process from 'process'

// Make Buffer available globally before any other code runs
if (typeof window !== 'undefined') {
  (window as any).Buffer = Buffer
}
if (typeof globalThis !== 'undefined') {
  (globalThis as any).Buffer = Buffer
}

// Also set it on global for Node.js compatibility
if (typeof global !== 'undefined') {
  (global as any).Buffer = Buffer
}

// Make process available globally for libraries that expect it
if (typeof window !== 'undefined') {
  (window as any).process = process
}
if (typeof globalThis !== 'undefined') {
  (globalThis as any).process = process
}
if (typeof global !== 'undefined') {
  (global as any).process = process
}

export {}

