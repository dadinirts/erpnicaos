const bcrypt = require('bcryptjs');
const { generate: uniqueId } = require('shortid');

import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const updateProfilePassword = async (userModel: string, req: Request, res: Response) => {
  const reqUserName = userModel.toLowerCase();
  const userProfile = (req as unknown as Record<string, unknown>)[reqUserName] as {
    _id: string;
    id?: string;
    email: string;
  };
  const userId = userProfile.id || userProfile._id;

  const { password, passwordCheck } = req.body as { password?: string; passwordCheck?: string };
  if (!password || !passwordCheck) {
    return res.status(400).json({ msg: 'Not all fields have been entered.' });
  }
  if (password.length < 8) {
    return res.status(400).json({
      msg: 'The password needs to be at least 8 characters long.',
    });
  }
  if (password !== passwordCheck) {
    return res.status(400).json({ msg: 'Enter the same password twice for verification.' });
  }

  const isDemo = process.env.DEMO === 'true';
  if (isDemo || userProfile.email === 'admin@admin.com') {
    return res.status(403).json({
      success: false,
      result: null,
      message: "you couldn't update demo password",
    });
  }

  const salt = uniqueId();
  const passwordHash = bcrypt.hashSync(salt + password);

  const updated = await prisma.adminPassword.updateMany({
    where: { userId, removed: false },
    data: {
      password: passwordHash,
      salt,
    },
  });

  if (updated.count < 1) {
    return res.status(403).json({
      success: false,
      result: null,
      message: "User Password couldn't save correctly",
    });
  }

  return res.status(200).json({
    success: true,
    result: {},
    message: `we update the password by this id: ${userId}`,
  });
};

module.exports = updateProfilePassword;
export {};
