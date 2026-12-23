// Runs the numerics off the main thread on GitHub Pages.
importScripts('physics.js', 'inverse.js');
self.onmessage = ({data: {op, args}}) => {
  try {
    const value = op === 'experiment' ? Physics.experiment(...args) :
      op === 'burst' ? Physics.burst(...args) : Inverse.solve(...args);
    self.postMessage({ value });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
