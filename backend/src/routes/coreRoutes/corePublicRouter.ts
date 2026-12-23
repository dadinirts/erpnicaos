const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();

import type { Request, Response } from 'express';
const { isPathInside } = require('../../utils/is-path-inside');
const { getUploadRoot } = require('../../config/uploads');

router.route('/:subPath/:directory/:file').get(function (req: Request, res: Response) {
  try {
    const { subPath, directory, file } = req.params;
    const decodedSubPath = decodeURIComponent(String(subPath));
    const decodedDirectory = decodeURIComponent(String(directory));
    const decodedFile = decodeURIComponent(String(file));
    const relativePath = path.join(decodedSubPath, decodedDirectory, decodedFile);

    const uploadPublicRoot = path.join(getUploadRoot(), 'public');
    const bundledPublicRoot = path.join(__dirname, '../../public');

    const uploadCandidate = path.join(uploadPublicRoot, relativePath);
    if (isPathInside(uploadCandidate, uploadPublicRoot) && fs.existsSync(uploadCandidate)) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.sendFile(uploadCandidate);
    }

    const bundledCandidate = path.join(bundledPublicRoot, relativePath);
    if (!isPathInside(bundledCandidate, bundledPublicRoot)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid filepath',
      });
    }

    return res.sendFile(bundledCandidate, (error: unknown) => {
      if (error) {
        return res.status(404).json({
          success: false,
          result: null,
          message: 'we could not find : ' + file,
        });
      }
    });
  } catch (error: unknown) {
    const err = error as { message?: string };
    return res.status(503).json({
      success: false,
      result: null,
      message: err?.message,
      error: err,
    });
  }
});

module.exports = router;
export {};
