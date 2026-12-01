import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const validated = { ...(req.validated ?? {}) };

      if (schemas.params) {
        validated.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        validated.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        const parsedBody = schemas.body.parse(req.body);
        validated.body = parsedBody;
        req.body = parsedBody;
      }

      req.validated = validated;
      next();
    } catch (error) {
      next(error);
    }
  };
}
