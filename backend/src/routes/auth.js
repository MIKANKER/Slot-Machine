import express from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { User } from "../models/User.js";
import { HttpError } from "../http/errors.js";
import { validate } from "../http/validate.js";
import { signJwt } from "../auth/jwt.js";
import { authRequired } from "../middleware/authRequired.js";

export const authRouter = express.Router();

authRouter.post(
  "/register",
  validate(
    z.object({
      username: z.string().min(2).max(40),
      email: z.string().email(),
      password: z.string().min(6).max(200)
    })
  ),
  async (req, res, next) => {
    try {
      const { username, email, password } = req.validated;
      const existing = await User.findOne({ email: email.toLowerCase() }).lean();
      if (existing) throw new HttpError(409, "EMAIL_TAKEN", "Email already registered");

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await User.create({ username, email, passwordHash });

      const token = signJwt({ sub: user._id.toString(), email: user.email, username: user.username });
      res.json({ token, user: { id: user._id.toString(), username: user.username, email: user.email } });
    } catch (e) {
      next(e);
    }
  }
);

authRouter.post(
  "/login",
  validate(
    z.object({
      email: z.string().email(),
      password: z.string().min(1)
    })
  ),
  async (req, res, next) => {
    try {
      const { email, password } = req.validated;
      const user = await User.findOne({ email: email.toLowerCase() });
      if (!user) throw new HttpError(401, "INVALID_CREDENTIALS", "Invalid credentials");

      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) throw new HttpError(401, "INVALID_CREDENTIALS", "Invalid credentials");

      const token = signJwt({ sub: user._id.toString(), email: user.email, username: user.username });
      res.json({ token, user: { id: user._id.toString(), username: user.username, email: user.email } });
    } catch (e) {
      next(e);
    }
  }
);

authRouter.get("/me", authRequired, async (req, res) => {
  res.json({ user: req.user });
});

