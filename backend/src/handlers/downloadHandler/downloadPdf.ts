import path from 'node:path';
import type { Request, Response } from 'express';
import { modelRegistry } from '@/models/prismaRegistry';
import { withMongoCompat } from '@/utils/serialize';
import { getDownloadDir } from '@/config/uploads';

const custom = require('@/controllers/pdfController');

const downloadPdf = async (
  _req: Request,
  res: Response,
  { directory, id }: { directory: string; id: string }
) => {
  try {
    const normalized = directory.slice(0, 1).toUpperCase() + directory.slice(1);
    const matchedKey = Object.keys(modelRegistry).find(
      (k) => k.toLowerCase() === normalized.toLowerCase()
    );
    if (!matchedKey) {
      return res.status(404).json({
        success: false,
        result: null,
        message: `Model '${directory}' does not exist`,
      });
    }

    const config = modelRegistry[matchedKey];
    const row = await config.delegate.findFirst({
      where: { id },
      include: config.defaultInclude,
    });

    if (!row) {
      return res.status(404).json({
        success: false,
        result: null,
        message: 'No document found',
      });
    }

    const result = withMongoCompat(row);
    const folderPath = matchedKey.toLowerCase();
    const fileId = `${folderPath}-${result._id}.pdf`;
    const targetLocation = path.join(getDownloadDir(folderPath), fileId);

    await custom.generatePdf(
      matchedKey,
      { filename: folderPath, format: 'A4', targetLocation },
      result,
      async () => {
        return res.download(targetLocation, (error: unknown) => {
          if (error) {
            return res.status(500).json({
              success: false,
              result: null,
              message: "Couldn't find file",
              error: (error as { message?: string }).message,
            });
          }
        });
      }
    );
  } catch (error: unknown) {
    const err = error as { name?: string; message?: string };
    return res.status(500).json({
      success: false,
      result: null,
      error: err?.message,
      message: err?.message || 'Error generating PDF',
      controller: 'downloadPdf.ts',
    });
  }
};

module.exports = downloadPdf;
export {};
