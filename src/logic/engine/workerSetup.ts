/**
 * Must be imported before anything else in the worker.
 * TensorFlow.js reads `window` without checking it exists, which throws in a worker.
 * Declaring it as undefined makes the library take its non-page path.
 */
if (!('window' in self)) Object.defineProperty(self, 'window', { value: undefined });

export {};
