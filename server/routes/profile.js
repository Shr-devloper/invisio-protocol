import { Router } from 'express';
import mongoose from 'mongoose';
import { Profile } from '../models/Profile.js';

export const profileRouter = Router();

profileRouter.get('/profile/:id', async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database not available' });
    }
    const { id } = req.params;
    const doc = await Profile.findById(id).lean();
    if (!doc) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    res.json({
      id: doc._id.toString(),
      input: doc.input,
      skills: doc.skills,
      result: doc.result,
      country: doc.country,
      createdAt: doc.createdAt
    });
  } catch (e) {
    next(e);
  }
});
