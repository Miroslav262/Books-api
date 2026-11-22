// @ts-ignore
import { NotFoundException } from '@nestjs/common';

import * as fs from 'fs';

import { FilesService } from '../../src/modules/files/files.service';

jest.mock('fs', () => ({
  mkdirSync: jest.fn(),
  promises: {
    writeFile: jest.fn(),
    readFile: jest.fn(),
    unlink: jest.fn(),
  },
}));

describe('FilesService', () => {
  let service: FilesService;

  const buffer = Buffer.from('test file content');

  beforeEach(() => {
    jest.clearAllMocks();

    service = new FilesService();
  });

  describe('constructor', () => {
    it('should create avatars and books directories', () => {
      expect(fs.mkdirSync).toHaveBeenCalledTimes(2);

      expect(fs.mkdirSync).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining('avatars'),
        { recursive: true },
      );

      expect(fs.mkdirSync).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining('books'),
        { recursive: true },
      );
    });
  });

  it('should save avatar and return relative path', async () => {
    (fs.promises.writeFile as jest.Mock).mockResolvedValue(undefined);

    const result = await service.saveAvatar(1, buffer, '.jpg');

    expect(fs.mkdirSync).toHaveBeenCalledTimes(4);

    expect(fs.promises.writeFile).toHaveBeenCalledWith(
      expect.stringContaining(pathJoin('avatars', '1.jpg')),
      buffer,
    );

    expect(result).toBe(pathJoin('uploads', 'avatars', '1.jpg'));
  });

  describe('getAvatar', () => {
    it('should return avatar content', async () => {
      (fs.promises.readFile as jest.Mock).mockResolvedValue(buffer);

      const result = await service.getAvatar(
        pathJoin('uploads', 'avatars', '1.jpg'),
      );

      expect(fs.promises.readFile).toHaveBeenCalledWith(
        expect.stringContaining(pathJoin('uploads', 'avatars', '1.jpg')),
      );

      expect(result).toBe(buffer);
    });

    it('should throw NotFoundException if avatar does not exist', async () => {
      (fs.promises.readFile as jest.Mock).mockRejectedValue(
        new Error('File not found'),
      );

      await expect(
        service.getAvatar(pathJoin('uploads', 'avatars', '1.jpg')),
      ).rejects.toThrow(new NotFoundException('Avatar not found'));
    });
  });

  describe('deleteFile', () => {
    it('should delete a file', async () => {
      (fs.promises.unlink as jest.Mock).mockResolvedValue(undefined);

      await expect(
        service.deleteFile(pathJoin('uploads', 'avatars', '1.jpg')),
      ).resolves.toBeUndefined();

      expect(fs.promises.unlink).toHaveBeenCalledWith(
        expect.stringContaining(pathJoin('uploads', 'avatars', '1.jpg')),
      );
    });

    it('should not throw an error if file does not exist', async () => {
      (fs.promises.unlink as jest.Mock).mockRejectedValue(
        new Error('File not found'),
      );

      await expect(
        service.deleteFile(pathJoin('uploads', 'avatars', '1.jpg')),
      ).resolves.toBeUndefined();
    });
  });

  describe('saveBookImage', () => {
    it('should save book image and return relative path', async () => {
      (fs.promises.writeFile as jest.Mock).mockResolvedValue(undefined);

      const result = await service.saveBookImage(10, buffer, '.png');

      expect(fs.mkdirSync).toHaveBeenCalledTimes(4);

      expect(fs.promises.writeFile).toHaveBeenCalledWith(
        expect.stringContaining(pathJoin('books', '10.png')),
        buffer,
      );

      expect(result).toBe(pathJoin('uploads', 'books', '10.png'));
    });

    it('should propagate an error if writing book image fails', async () => {
      const error = new Error('File write failed');

      (fs.promises.writeFile as jest.Mock).mockRejectedValue(error);

      await expect(service.saveBookImage(10, buffer, '.png')).rejects.toThrow(
        error,
      );
    });
  });

  describe('getBookImage', () => {
    it('should return book image content', async () => {
      (fs.promises.readFile as jest.Mock).mockResolvedValue(buffer);

      const result = await service.getBookImage(
        pathJoin('uploads', 'books', '10.png'),
      );

      expect(fs.promises.readFile).toHaveBeenCalledWith(
        expect.stringContaining(pathJoin('uploads', 'books', '10.png')),
      );

      expect(result).toBe(buffer);
    });

    it('should throw NotFoundException if book image does not exist', async () => {
      (fs.promises.readFile as jest.Mock).mockRejectedValue(
        new Error('File not found'),
      );

      await expect(
        service.getBookImage(pathJoin('uploads', 'books', '10.png')),
      ).rejects.toThrow(new NotFoundException('Book image not found'));
    });
  });
});

function pathJoin(...parts: string[]): string {
  return require('path').join(...parts);
}
