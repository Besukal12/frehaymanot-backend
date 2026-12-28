import type { Request } from "express";
import { BadRequestError } from "../core/CustomError.js";

export function singleParam(req: Request, name: string): string {
  const value = req.params[name];
  if (typeof value !== "string" || value.length === 0) {
    throw new BadRequestError(`Invalid ${name}.`);
  }
  return value;
}
