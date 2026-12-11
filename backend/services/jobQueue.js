// Minimal in-process background queue.
// Slow work (image hashing, GitHub checks) is queued here so the HTTP response
// is sent first. Jobs run one at a time; a failing job is logged and skipped.
const jobs = [];
let running = false;
let idleWaiters = [];

function enqueue(name, fn) {
  jobs.push({ name, fn });
  if (!running) setImmediate(drain);
}

async function drain() {
  running = true;
  while (jobs.length > 0) {
    const job = jobs.shift();
    try {
      await job.fn();
    } catch (err) {
      console.error(`job "${job.name}" failed:`, err);
    }
  }
  running = false;
  idleWaiters.forEach((resolve) => resolve());
  idleWaiters = [];
}

// Resolves when the queue is empty (used by tests).
function whenIdle() {
  if (!running && jobs.length === 0) return Promise.resolve();
  return new Promise((resolve) => idleWaiters.push(resolve));
}

module.exports = { enqueue, whenIdle };
