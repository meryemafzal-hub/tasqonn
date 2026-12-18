// Every ":id"-style URL parameter must be a positive whole number.
// Without this, "/api/tasks/abc" reaches Prisma as NaN and fails with a 500 error.
const ID_PARAMS = ["id", "projectId", "taskId", "skillId", "teamId"];

function isValidId(value) {
  return /^[1-9]\d{0,9}$/.test(String(value)) && Number(value) <= 2147483647; // Postgres INT limit
}

// Register the check on a router: addIdChecks(router).
function addIdChecks(router) {
  ID_PARAMS.forEach((name) => {
    router.param(name, (req, res, next, value) => {
      if (!isValidId(value)) {
        return res.status(400).json({ error: `${name} must be a positive whole number` });
      }
      next();
    });
  });
}

module.exports = { addIdChecks, isValidId };
