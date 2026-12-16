// validate({ query, params, body }) -> parsed values on req.validated
module.exports = (schemas) => (req, res, next) => {
  try {
    req.validated = {};
    for (const part of ['params', 'query', 'body']) {
      if (schemas[part]) req.validated[part] = schemas[part].parse(req[part]);
    }
    next();
  } catch (err) { next(err); }
};
