function formatIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body || {});
    if (!result.success) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: formatIssues(result.error.issues),
      });
    }
    req.body = result.data;
    return next();
  };
}

function validateParams(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      return res.status(400).json({
        message: 'Invalid URL parameters',
        errors: formatIssues(result.error.issues),
      });
    }
    req.params = result.data;
    return next();
  };
}

module.exports = {
  validateBody,
  validateParams,
};
