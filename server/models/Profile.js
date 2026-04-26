import mongoose from 'mongoose';

const profileSchema = new mongoose.Schema(
  {
    input: { type: String, required: true },
    skills: { type: mongoose.Schema.Types.Mixed, default: [] },
    result: { type: mongoose.Schema.Types.Mixed, default: {} },
    country: { type: String, required: true }
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } }
);

export const Profile = mongoose.model('Profile', profileSchema);
