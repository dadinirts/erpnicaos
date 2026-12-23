const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const authUser = async (
  req: Request,
  res: Response,
  {
    user,
    databasePassword,
    password,
  }: {
    user: any;
    databasePassword: any;
    password: string;
  }
) => {
  if (!databasePassword) {
    return res.status(403).json({
      success: false,
      result: null,
      message: 'Invalid credentials.',
    });
  }

  const isMatch = await bcrypt.compare(
    databasePassword.salt + password,
    databasePassword.password
  );

  if (!isMatch) {
    return res.status(403).json({
      success: false,
      result: null,
      message: 'Invalid credentials.',
    });
  }

  const sessionVersion = Number.isInteger(databasePassword.sessionVersion)
    ? databasePassword.sessionVersion
    : 0;

  const userId = user.id || user._id;
  const token = jwt.sign(
    {
      id: userId,
      sessionVersion,
    },
    process.env.JWT_SECRET,
    { expiresIn: req.body?.remember ? `${365 * 24}h` : '24h' }
  );

  // Guard against concurrent password reset bumping sessionVersion
  const updated = await prisma.adminPassword.updateMany({
    where: {
      userId,
      removed: false,
      sessionVersion,
    },
    data: {
      loggedSessions: { push: token },
    },
  });

  if (updated.count < 1) {
    return res.status(403).json({
      success: false,
      result: null,
      message: 'Invalid credentials.',
    });
  }

  return res.status(200).json({
    success: true,
    result: {
      _id: userId,
      id: userId,
      name: user.name,
      surname: user.surname,
      role: user.role,
      email: user.email,
      photo: user.photo,
      token,
      maxAge: req.body?.remember ? 365 : null,
    },
    message: 'Successfully login user',
  });
};

module.exports = authUser;
export {};
