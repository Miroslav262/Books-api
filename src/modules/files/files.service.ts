import { Injectable, NotFoundException } from '@nestjs/common';

import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class FilesService {
  private readonly avatarsDirectory = path.join(
    process.cwd(),
    'uploads',
    'avatars',
  );

  private readonly booksDirectory = path.join(
    process.cwd(),
    'uploads',
    'books',
  );

  constructor() {
    this.ensureDirectories();
  }

  private ensureDirectories() {
    fs.mkdirSync(this.avatarsDirectory, {
      recursive: true,
    });

    fs.mkdirSync(this.booksDirectory, {
      recursive: true,
    });
  }


  async saveAvatar(
    userId: number,
    buffer: Buffer,
    extension: string,
  ): Promise<string> {
    this.ensureDirectories();

    const filename = `${userId}${extension}`;

    const filePath = path.join(this.avatarsDirectory, filename);

    await fs.promises.writeFile(filePath, buffer);

    return path.join('uploads', 'avatars', filename);
  }

  async getAvatar(relativePath: string): Promise<Buffer> {
    const filePath = path.join(process.cwd(), relativePath);

    try {
      return await fs.promises.readFile(filePath);
    } catch {
      throw new NotFoundException('Avatar not found');
    }
  }

  async deleteFile(relativePath: string): Promise<void> {
    const filePath = path.join(process.cwd(), relativePath);

    try {
      await fs.promises.unlink(filePath);
    } catch {

    }
  }


  async saveBookImage(
    bookId: number,
    buffer: Buffer,
    extension: string,
  ): Promise<string> {
    this.ensureDirectories();

    const filename = `${bookId}${extension}`;

    const filePath = path.join(this.booksDirectory, filename);

    await fs.promises.writeFile(filePath, buffer);

    return path.join('uploads', 'books', filename);
  }

  async getBookImage(relativePath: string): Promise<Buffer> {
    const filePath = path.join(process.cwd(), relativePath);

    try {
      return await fs.promises.readFile(filePath);
    } catch {
      throw new NotFoundException('Book image not found');
    }
  }
}
