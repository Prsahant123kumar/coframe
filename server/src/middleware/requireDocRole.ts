import { isValidObjectId } from 'mongoose';
import type { NextFunction, Request, Response } from 'express';
import { Permission, type Role } from '../models/Permission';
import { HttpError } from '../utils/httpError';

// Checks that the logged-in user has one of the allowed roles on :id.
// This is the single place where document access is decided for REST routes.
export const requireDocRole =
  (...allowed: Role[]) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      if (!isValidObjectId(id)) throw new HttpError(404, 'Design not found');

      const perm = await Permission.findOne({ docId: id, userId: req.userId });
      if (!perm) throw new HttpError(403, 'You do not have access to this design');
      if (!allowed.includes(perm.role)) {
        throw new HttpError(403, `This action needs the ${allowed.join(' or ')} role`);
      }
      req.docRole = perm.role;
      next();
    } catch (err) {
      next(err);
    }
  };