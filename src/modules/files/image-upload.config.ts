import { BadRequestException } from '@nestjs/common';
import { diskStorage, memoryStorage } from 'multer';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

const allowedMimeTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const imageUploadOptions: MulterOptions = {
  storage: memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },

  fileFilter: (req, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return callback(
        new BadRequestException(
          'Разрешены только JPEG, PNG и WebP',
        ),
        false,
      );
    }

    callback(null, true);
  },
};

export function getImageExtension(mimetype: string): string {
  const extensions: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
  };

  const extension = extensions[mimetype];

  if (!extension) {
    throw new BadRequestException('Неподдерживаемый формат изображения');
  }

  return extension;
}