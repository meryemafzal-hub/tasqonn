const test = require("node:test");
const assert = require("node:assert");
const { enqueue, whenIdle } = require("../services/jobQueue");

test("jobs run in order, after the caller returns, and a failing job does not stop the queue", async () => {
  const order = [];
  const originalError = console.error;
  console.error = () => {}; // hide the expected error log
  enqueue("a", async () => order.push("a"));
  enqueue("boom", async () => {
    throw new Error("expected failure");
  });
  enqueue("b", async () => order.push("b"));
  order.push("sync");
  await whenIdle();
  console.error = originalError;
  assert.deepStrictEqual(order, ["sync", "a", "b"]);
});
