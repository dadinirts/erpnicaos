import type { Request, Response } from 'express';

const multer = require('multer');
const {
  MAX_PRODUCT_IMAGE_BYTES,
  buildPublicFileUrl,
  fetchRemoteImage,
  isAllowedImageMime,
  saveProductImage,
} = require('@/services/productImageService');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PRODUCT_IMAGE_BYTES,
    files: 1,
    fields: 10,
    parts: 12,
  },
}).single('file');

type MulterRequest = Request & {
  file?: { buffer: Buffer; mimetype?: string; size?: number };
};

function respondWithImage(res: Response, saved: { publicPath: string; relativePath: string }, req: Request) {
  const url = buildPublicFileUrl(
    { protocol: req.protocol, host: req.get('host') || undefined },
    saved.publicPath
  );
  return res.status(200).json({
    success: true,
    result: { url, path: saved.publicPath, relativePath: saved.relativePath },
    message: 'Product image stored successfully',
  });
}

const uploadProductImage = (req: MulterRequest, res: Response) => {
  upload(req, res, async (error: any) => {
    if (error) {
      if (error?.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          success: false,
          result: null,
          message: 'Image exceeds the 5MB size limit',
        });
      }
      if (error?.code === 'LIMIT_UNEXPECTED_FILE' || error?.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({
          success: false,
          result: null,
          message: 'Only one image file is allowed in the "file" field',
        });
      }
      return res.status(400).json({
        success: false,
        result: null,
        message: error?.message || 'Invalid image upload',
      });
    }

    const file = req.file;
    if (!file || !file.buffer) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'No file provided',
      });
    }
    const claimed = (file.mimetype || '').toLowerCase();
    if (!isAllowedImageMime(claimed)) {
      return res.status(415).json({
        success: false,
        result: null,
        message: 'Unsupported image type. Allowed types: JPEG, PNG, WebP',
      });
    }

    try {
      const saved = await saveProductImage(file.buffer, claimed);
      return respondWithImage(res, saved, req);
    } catch (saveError: any) {
      return res.status(400).json({
        success: false,
        result: null,
        message: saveError?.message || 'Invalid image file',
      });
    }
  });
};

const importProductImage = async (req: Request, res: Response) => {
  try {
    const { buffer } = await fetchRemoteImage(req.body?.url);
    const saved = await saveProductImage(buffer);
    return respondWithImage(res, saved, req);
  } catch (error: any) {
    return res.status(400).json({
      success: false,
      result: null,
      message: error?.message || 'Could not import remote image',
    });
  }
};

module.exports = { uploadProductImage, importProductImage };
export {};
