// @ts-ignore
import { ConflictException, NotFoundException } from '@nestjs/common';

import { UsersService } from '../../src/modules/users/users.service';
import { PrismaService } from '../../src/prisma.service';
import { FilesService } from '../../src/modules/files/files.service';

describe('UsersService', () => {
  let service: UsersService;

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    book: {
      findMany: jest.fn(),
    },
  };

  const mockFilesService = {
    deleteFile: jest.fn(),
    saveAvatar: jest.fn(),
    getAvatar: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    service = new UsersService(
      mockPrisma as unknown as PrismaService,
      mockFilesService as unknown as FilesService,
    );
  });

  describe('getUserById', () => {
    it('should return user by id', async () => {
      const user = {
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
        bio: 'Test bio',
        avatar: null,
      };

      mockPrisma.user.findUnique.mockResolvedValue(user);

      const result = await service.getUserById(1);

      expect(result).toEqual(user);
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        select: {
          id: true,
          username: true,
          email: true,
          bio: true,
          avatar: true,
        },
      });
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getUserById(1)).rejects.toThrow(
        new NotFoundException('User not found'),
      );
    });

    it('should propagate database errors', async () => {
      const error = new Error('Database error');

      mockPrisma.user.findUnique.mockRejectedValue(error);

      await expect(service.getUserById(1)).rejects.toThrow(error);
    });
  });

  describe('getUserBooks', () => {
    it('should return books owned by user', async () => {
      const books = [
        { id: 1, title: 'Book 1', ownerId: 1 },
        { id: 2, title: 'Book 2', ownerId: 1 },
      ];

      mockPrisma.user.findUnique.mockResolvedValue({ id: 1 });
      mockPrisma.book.findMany.mockResolvedValue(books);

      const result = await service.getUserBooks(1);

      expect(result).toEqual(books);
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(mockPrisma.book.findMany).toHaveBeenCalledWith({
        where: { ownerId: 1 },
      });
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getUserBooks(1)).rejects.toThrow(
        new NotFoundException('User not found'),
      );

      expect(mockPrisma.book.findMany).not.toHaveBeenCalled();
    });

    it('should return an empty array if user has no books', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ id: 1 });
      mockPrisma.book.findMany.mockResolvedValue([]);

      const result = await service.getUserBooks(1);

      expect(result).toEqual([]);
    });
  });

  describe('updateUser', () => {
    const existingUser = {
      id: 1,
      username: 'oldname',
      email: 'old@example.com',
    };

    it('should update user data', async () => {
      const updatedUser = {
        id: 1,
        username: 'newname',
        email: 'new@example.com',
        bio: 'New bio',
        avatar: null,
      };

      mockPrisma.user.findUnique
        .mockResolvedValueOnce(existingUser)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      mockPrisma.user.update.mockResolvedValue(updatedUser);

      const result = await service.updateUser(1, {
        username: 'newname',
        email: 'new@example.com',
        bio: 'New bio',
      });

      expect(result).toEqual(updatedUser);
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          username: 'newname',
          email: 'new@example.com',
          bio: 'New bio',
        },
        select: {
          id: true,
          username: true,
          email: true,
          bio: true,
          avatar: true,
        },
      });
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.updateUser(1, { bio: 'New bio' })).rejects.toThrow(
        new NotFoundException('User not found'),
      );

      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('should throw ConflictException if email is already registered', async () => {
      mockPrisma.user.findUnique
        .mockResolvedValueOnce(existingUser)
        .mockResolvedValueOnce({ id: 2 });

      await expect(
        service.updateUser(1, { email: 'taken@example.com' }),
      ).rejects.toThrow(new ConflictException('Email already registered'));

      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('should throw ConflictException if username is already registered', async () => {
      mockPrisma.user.findUnique
        .mockResolvedValueOnce(existingUser)
        .mockResolvedValueOnce({ id: 2 });

      await expect(
        service.updateUser(1, { username: 'takenname' }),
      ).rejects.toThrow(new ConflictException('Username already registered'));

      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('should not check email or username if they are unchanged', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      mockPrisma.user.update.mockResolvedValue(existingUser);

      await service.updateUser(1, {
        username: 'oldname',
        email: 'old@example.com',
      });

      expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrisma.user.update).toHaveBeenCalled();
    });

    it('should allow updating only bio', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      mockPrisma.user.update.mockResolvedValue({
        ...existingUser,
        bio: 'Updated bio',
      });

      await service.updateUser(1, { bio: 'Updated bio' });

      expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            username: undefined,
            email: undefined,
            bio: 'Updated bio',
          },
        }),
      );
    });
  });

  describe('register', () => {
    it('should register a new user', async () => {
      const user = {
        id: 1,
        username: 'newuser',
        email: 'new@example.com',
        bio: null,
        avatar: null,
      };

      mockPrisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      mockPrisma.user.create.mockResolvedValue(user);

      const result = await service.register(
        'newuser',
        'new@example.com',
        'hashed-password',
      );

      expect(result).toEqual(user);
      expect(mockPrisma.user.create).toHaveBeenCalledWith({
        data: {
          username: 'newuser',
          email: 'new@example.com',
          passwordHash: 'hashed-password',
        },
        select: {
          id: true,
          username: true,
          email: true,
          bio: true,
          avatar: true,
        },
      });
    });

    it('should throw ConflictException if email already exists', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ id: 2 });

      await expect(
        service.register('newuser', 'taken@example.com', 'hash'),
      ).rejects.toThrow(new ConflictException('Email already registered'));

      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });

    it('should throw ConflictException if username already exists', async () => {
      mockPrisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 2 });

      await expect(
        service.register('takenname', 'new@example.com', 'hash'),
      ).rejects.toThrow(new ConflictException('Username already registered'));

      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('getById', () => {
    it('should delegate to getUserById', async () => {
      const user = {
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
        bio: null,
        avatar: null,
      };

      mockPrisma.user.findUnique.mockResolvedValue(user);

      const result = await service.getById(1);

      expect(result).toEqual(user);
      expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(1);
    });
  });

  describe('updateAvatar', () => {
    const buffer = Buffer.from('avatar-data');

    it('should save and update avatar if user has no previous avatar', async () => {
      const user = {
        id: 1,
        avatar: null,
      };

      const updatedUser = {
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
        bio: null,
        avatar: 'uploads/avatars/1.jpg',
      };

      mockPrisma.user.findUnique.mockResolvedValue(user);
      mockFilesService.saveAvatar.mockResolvedValue('uploads/avatars/1.jpg');
      mockPrisma.user.update.mockResolvedValue(updatedUser);

      const result = await service.updateAvatar(1, buffer, 'jpg');

      expect(result).toEqual(updatedUser);
      expect(mockFilesService.deleteFile).not.toHaveBeenCalled();
      expect(mockFilesService.saveAvatar).toHaveBeenCalledWith(
        1,
        buffer,
        'jpg',
      );
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { avatar: 'uploads/avatars/1.jpg' },
        select: {
          id: true,
          username: true,
          email: true,
          bio: true,
          avatar: true,
        },
      });
    });

    it('should delete old avatar before saving a new one', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 1,
        avatar: 'uploads/avatars/old.jpg',
      });

      mockFilesService.saveAvatar.mockResolvedValue('uploads/avatars/new.jpg');

      mockPrisma.user.update.mockResolvedValue({
        id: 1,
        avatar: 'uploads/avatars/new.jpg',
      });

      await service.updateAvatar(1, buffer, 'jpg');

      expect(mockFilesService.deleteFile).toHaveBeenCalledWith(
        'uploads/avatars/old.jpg',
      );
      expect(mockFilesService.saveAvatar).toHaveBeenCalledWith(
        1,
        buffer,
        'jpg',
      );
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.updateAvatar(1, buffer, 'jpg')).rejects.toThrow(
        new NotFoundException('User not found'),
      );

      expect(mockFilesService.saveAvatar).not.toHaveBeenCalled();
      expect(mockFilesService.deleteFile).not.toHaveBeenCalled();
    });

    it('should propagate file saving errors', async () => {
      const error = new Error('File saving failed');

      mockPrisma.user.findUnique.mockResolvedValue({
        id: 1,
        avatar: null,
      });

      mockFilesService.saveAvatar.mockRejectedValue(error);

      await expect(service.updateAvatar(1, buffer, 'jpg')).rejects.toThrow(
        error,
      );

      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('should propagate database update errors', async () => {
      const error = new Error('Database update failed');

      mockPrisma.user.findUnique.mockResolvedValue({
        id: 1,
        avatar: null,
      });

      mockFilesService.saveAvatar.mockResolvedValue('uploads/avatars/1.jpg');

      mockPrisma.user.update.mockRejectedValue(error);

      await expect(service.updateAvatar(1, buffer, 'jpg')).rejects.toThrow(
        error,
      );
    });
  });

  describe('getAvatarPath', () => {
    it('should return avatar path', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        avatar: 'uploads/avatars/1.jpg',
      });

      const result = await service.getAvatarPath(1);

      expect(result).toBe('uploads/avatars/1.jpg');
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        select: { avatar: true },
      });
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getAvatarPath(1)).rejects.toThrow(
        new NotFoundException('User not found'),
      );
    });

    it('should throw NotFoundException if user has no avatar', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        avatar: null,
      });

      await expect(service.getAvatarPath(1)).rejects.toThrow(
        new NotFoundException('Avatar not found'),
      );
    });
  });

  describe('getAvatarFile', () => {
    it('should return avatar file and path', async () => {
      const avatarPath = 'uploads/avatars/1.jpg';
      const file = Buffer.from('avatar-data');

      mockPrisma.user.findUnique.mockResolvedValue({
        avatar: avatarPath,
      });
      mockFilesService.getAvatar.mockResolvedValue(file);

      const result = await service.getAvatarFile(1);

      expect(result).toEqual({
        file,
        path: avatarPath,
      });
      expect(mockFilesService.getAvatar).toHaveBeenCalledWith(avatarPath);
    });

    it('should propagate errors from getAvatarPath', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getAvatarFile(1)).rejects.toThrow(
        new NotFoundException('User not found'),
      );

      expect(mockFilesService.getAvatar).not.toHaveBeenCalled();
    });

    it('should propagate file reading errors', async () => {
      const error = new Error('File reading failed');

      mockPrisma.user.findUnique.mockResolvedValue({
        avatar: 'uploads/avatars/1.jpg',
      });
      mockFilesService.getAvatar.mockRejectedValue(error);

      await expect(service.getAvatarFile(1)).rejects.toThrow(error);
    });
  });
});
