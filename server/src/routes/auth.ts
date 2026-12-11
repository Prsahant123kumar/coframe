import bcrypt from 'bcryptjs';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/requireAuth';
import { validate } from '../middleware/validate';
import { User, publicUser, type UserDoc } from '../models/User';
import { asyncHandler } from '../utils/asyncHandler';
import { HttpError } from '../utils/httpError';
import {
  REFRESH_COOKIE,
  refreshCookieOptions,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens';

const router = Router();

// Distinct colours used for collaborator cursors and avatars (Milestone 5).
const COLORS = ['#2F54EB', '#D6336C', '#0CA678', '#F08C00', '#7048E8', '#1098AD', '#E8590C', '#5C940D'];
const pickColor = () => COLORS[Math.floor(Math.random() * COLORS.length)];

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(8, 'Use at least 8 characters').max(72, 'Use 72 characters or fewer'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

function startSession(res: Response, user: UserDoc) {
  res.cookie(REFRESH_COOKIE, signRefreshToken(user.id), refreshCookieOptions);
  return { user: publicUser(user), accessToken: signAccessToken(user.id) };
}

router.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body as z.infer<typeof registerSchema>;
    if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists');

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash, color: pickColor() });
    res.status(201).json(startSession(res, user));
  }),
);

router.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await User.findOne({ email });
    // Same message for unknown email and wrong password.
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!user || !ok) throw new HttpError(401, 'Email or password is incorrect');
    res.json(startSession(res, user));
  }),
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (!token) throw new HttpError(401, 'Not signed in');
    let userId: string;
    try {
      userId = verifyRefreshToken(token);
    } catch {
      throw new HttpError(401, 'Session expired');
    }
    const user = await User.findById(userId);
    if (!user) throw new HttpError(401, 'Session expired');
    res.json(startSession(res, user));
  }),
);

router.post('/logout', (_req, res) => {
  res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions, maxAge: undefined });
  res.status(204).end();
});

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) throw new HttpError(401, 'Account no longer exists');
    res.json({ user: publicUser(user) });
  }),
);

export default router;