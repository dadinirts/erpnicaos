import fs from 'node:fs';
import path from 'node:path';

export const getUploadRoot = (): string => {
  const configured = String(process.env.UPLOAD_DIR || '').trim();
  const root = configured ? path.resolve(configured) : path.join(process.cwd(), 'uploads');
  if (!fs.existsSync(root)) {
    fs.mkdirSync(root, { recursive: true });
  }
  return root;
};

export const getDownloadDir = (folder = ''): string => {
  const dir = path.join(getUploadRoot(), 'download', folder);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

export const getPublicUploadsDir = (folder = ''): string => {
  const dir = path.join(getUploadRoot(), 'public', folder);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

module.exports = { getUploadRoot, getDownloadDir, getPublicUploadsDir };
