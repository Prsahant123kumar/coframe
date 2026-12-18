import { Router } from 'express';
import { z } from 'zod';
import { closeRoom } from '../collab/rooms';
import { Asset } from '../models/Asset';
import { deleteImage } from '../services/storage';
import { requireAuth } from '../middleware/requireAuth';
import { requireDocRole } from '../middleware/requireDocRole';
import { validate } from '../middleware/validate';
import { DocumentModel, type DocumentDoc } from '../models/Document';
import { Permission, type Role } from '../models/Permission';
import { asyncHandler } from '../utils/asyncHandler';
import { HttpError } from '../utils/httpError';

const router = Router();
router.use(requireAuth);

const titleSchema = z.object({
  title: z.string().trim().min(1, 'Enter a name').max(120, 'Use 120 characters or fewer'),
});
const createSchema = titleSchema.partial();

const toDto = (d: DocumentDoc, role: Role) => ({
  id: d.id as string,
  title: d.title,
  visibility: d.visibility,
  role,
  createdAt: d.createdAt,
  updatedAt: d.updatedAt,
});

// List every design the user can open, newest first.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const perms = await Permission.find({ userId: req.userId });
    const roleByDoc = new Map(perms.map((p) => [p.docId.toString(), p.role]));
    const docs = await DocumentModel.find({ _id: { $in: [...roleByDoc.keys()] } }).sort({ updatedAt: -1 });
    res.json({ documents: docs.map((d) => toDto(d, roleByDoc.get(d.id)!)) });
  }),
);

// Create a design and make the creator its owner.
router.post(
  '/',
  validate(createSchema),
  asyncHandler(async (req, res) => {
    const doc = await DocumentModel.create({
      ownerId: req.userId,
      ...(req.body.title ? { title: req.body.title } : {}),
    });
    try {
      await Permission.create({ docId: doc._id, userId: req.userId, role: 'owner' });
    } catch (err) {
      await doc.deleteOne(); // don't leave a design nobody can open
      throw err;
    }
    res.status(201).json({ document: toDto(doc, 'owner') });
  }),
);

router.get(
  '/:id',
  requireDocRole('owner', 'editor', 'viewer'),
  asyncHandler(async (req, res) => {
    const doc = await DocumentModel.findById(req.params.id);
    if (!doc) throw new HttpError(404, 'Design not found');
    res.json({ document: toDto(doc, req.docRole!) });
  }),
);

router.patch(
  '/:id',
  requireDocRole('owner', 'editor'),
  validate(titleSchema),
  asyncHandler(async (req, res) => {
    const doc = await DocumentModel.findByIdAndUpdate(
      req.params.id,
      { title: req.body.title },
      { new: true },
    );
    if (!doc) throw new HttpError(404, 'Design not found');
    res.json({ document: toDto(doc, req.docRole!) });
  }),
);

router.delete(
  '/:id',
  requireDocRole('owner'),
  asyncHandler(async (req, res) => {
    // Remove the design's uploaded image files first.
    const assets = await Asset.find({ docId: req.params.id });
    await Promise.all(assets.map((a) => deleteImage(a.key)));
    await Asset.deleteMany({ docId: req.params.id });
    await Permission.deleteMany({ docId: req.params.id });
    await DocumentModel.findByIdAndDelete(req.params.id);
    closeRoom(req.params.id); // disconnect anyone still editing it
    // Milestone 4+: also delete updates, snapshots, versions and comments here.
    res.status(204).end();
  }),
);

export default router;