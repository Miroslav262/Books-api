// @ts-ignore
import { ConflictException, UnauthorizedException } from '@nestjs/common';
// @ts-ignore
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
// @ts-ignore
import { JwtService } from '@nestjs/jwt';

import { AuthService } from '../../src/modules/auth/auth.service';
import { PrismaService } from '../../src/prisma.service';
import { RabbitMQService } from '../../src/modules/rabbitmq/rabbitmq.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  const mockJwtService = {
    signAsync: jest.fn(),
  };

  const mockRabbitMQService = {
    publish: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    mockRabbitMQService.publish.mockReset();
    mockRabbitMQService.publish.mockReturnValue(true);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: RabbitMQService,
          useValue: mockRabbitMQService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    const username = 'testuser';
    const email = 'test@example.com';
    const password = 'password123';

    const createdUser = {
      id: 1,
      username,
      email,
      bio: null,
      avatar: null,
    };

    it('should successfully register a user', async () => {
      mockPrisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');
      mockPrisma.user.create.mockResolvedValue(createdUser);
      mockJwtService.signAsync.mockResolvedValue('access-token');

      const result = await service.register(username, email, password);

      expect(mockPrisma.user.findUnique).toHaveBeenNthCalledWith(1, {
        where: { email },
      });

      expect(mockPrisma.user.findUnique).toHaveBeenNthCalledWith(2, {
        where: { username },
      });

      expect(bcrypt.hash).toHaveBeenCalledWith(password, 10);

      expect(mockPrisma.user.create).toHaveBeenCalledWith({
        data: {
          username,
          email,
          passwordHash: 'hashedPassword',
        },
        select: {
          id: true,
          username: true,
          email: true,
          bio: true,
          avatar: true,
        },
      });

      expect(mockRabbitMQService.publish).toHaveBeenCalledWith(
        'user.registered',
        expect.objectContaining({
          userId: createdUser.id,
          email: createdUser.email,
          username: createdUser.username,
          createdAt: expect.any(String),
        }),
      );

      expect(mockJwtService.signAsync).toHaveBeenCalledWith({
        sub: createdUser.id,
        username: createdUser.username,
      });

      expect(result).toEqual({
        access_token: 'access-token',
        user: createdUser,
      });

      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user).not.toHaveProperty('password');
    });

    it('should throw ConflictException if email is already registered', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 1,
        email,
      });

      await expect(service.register(username, email, password)).rejects.toThrow(
        new ConflictException('Email already registered'),
      );

      expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(1);
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
      expect(mockRabbitMQService.publish).not.toHaveBeenCalled();
    });

    it('should throw ConflictException if username is already registered', async () => {
      mockPrisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 1,
          username,
        });

      await expect(service.register(username, email, password)).rejects.toThrow(
        new ConflictException('Username already registered'),
      );

      expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(2);
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
      expect(mockRabbitMQService.publish).not.toHaveBeenCalled();
    });

    it('should propagate an error if password hashing fails', async () => {
      const error = new Error('Hashing failed');

      mockPrisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      (bcrypt.hash as jest.Mock).mockRejectedValue(error);

      await expect(service.register(username, email, password)).rejects.toThrow(
        error,
      );

      expect(mockPrisma.user.create).not.toHaveBeenCalled();
      expect(mockRabbitMQService.publish).not.toHaveBeenCalled();
    });

    it('should propagate an error if user creation fails', async () => {
      const error = new Error('Database error');

      mockPrisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');
      mockPrisma.user.create.mockRejectedValue(error);

      await expect(service.register(username, email, password)).rejects.toThrow(
        error,
      );

      expect(mockJwtService.signAsync).not.toHaveBeenCalled();
      expect(mockRabbitMQService.publish).not.toHaveBeenCalled();
    });

    it('should propagate an error if RabbitMQ publishing fails', async () => {
      const error = new Error('RabbitMQ publishing failed');

      mockPrisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');
      mockPrisma.user.create.mockResolvedValue(createdUser);

      mockRabbitMQService.publish.mockImplementation(() => {
        throw error;
      });

      await expect(service.register(username, email, password)).rejects.toThrow(
        error,
      );

      expect(mockJwtService.signAsync).not.toHaveBeenCalled();
    });

    it('should propagate an error if JWT generation fails', async () => {
      const error = new Error('JWT generation failed');

      mockPrisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');
      mockPrisma.user.create.mockResolvedValue(createdUser);
      mockJwtService.signAsync.mockRejectedValue(error);

      await expect(service.register(username, email, password)).rejects.toThrow(
        error,
      );

      expect(mockRabbitMQService.publish).toHaveBeenCalledTimes(1);
    });
  });

  describe('login', () => {
    const email = 'test@example.com';
    const password = 'password123';

    const existingUser = {
      id: 1,
      username: 'testuser',
      email,
      passwordHash: 'hashedPassword',
      bio: null,
      avatar: null,
    };

    it('should successfully log in a user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockJwtService.signAsync.mockResolvedValue('access-token');

      const result = await service.login(email, password);

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email },
      });

      expect(bcrypt.compare).toHaveBeenCalledWith(
        password,
        existingUser.passwordHash,
      );

      expect(mockJwtService.signAsync).toHaveBeenCalledWith({
        sub: existingUser.id,
        username: existingUser.username,
      });

      expect(result).toEqual({
        access_token: 'access-token',
        user: {
          id: existingUser.id,
          username: existingUser.username,
          email: existingUser.email,
          bio: existingUser.bio,
          avatar: existingUser.avatar,
        },
      });

      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user).not.toHaveProperty('password');
    });

    it('should throw UnauthorizedException if user does not exist', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login(email, password)).rejects.toThrow(
        new UnauthorizedException('Invalid email or password'),
      );

      expect(bcrypt.compare).not.toHaveBeenCalled();
      expect(mockJwtService.signAsync).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException if password is incorrect', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.login(email, password)).rejects.toThrow(
        new UnauthorizedException('Invalid email or password'),
      );

      expect(mockJwtService.signAsync).not.toHaveBeenCalled();
    });

    it('should propagate an error if password comparison fails', async () => {
      const error = new Error('Password comparison failed');

      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      (bcrypt.compare as jest.Mock).mockRejectedValue(error);

      await expect(service.login(email, password)).rejects.toThrow(error);
    });

    it('should propagate an error if JWT generation fails', async () => {
      const error = new Error('JWT generation failed');

      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockJwtService.signAsync.mockRejectedValue(error);

      await expect(service.login(email, password)).rejects.toThrow(error);
    });
  });

  describe('getUserById', () => {
    const userId = 1;

    const existingUser = {
      id: userId,
      username: 'testuser',
      email: 'test@example.com',
      bio: null,
      avatar: null,
    };

    it('should return a user by ID', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);

      const result = await service.getUserById(userId);

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: userId },
        select: {
          id: true,
          username: true,
          email: true,
          bio: true,
          avatar: true,
        },
      });

      expect(result).toEqual(existingUser);
    });

    it('should throw UnauthorizedException if user does not exist', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getUserById(userId)).rejects.toThrow(
        new UnauthorizedException('User not found'),
      );
    });

    it('should propagate an error if database query fails', async () => {
      const error = new Error('Database error');

      mockPrisma.user.findUnique.mockRejectedValue(error);

      await expect(service.getUserById(userId)).rejects.toThrow(error);
    });
  });
});
