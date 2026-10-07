import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma.service';
import { FilesService } from '../files/files.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
  ) {}

  async getUserById(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        email: true,
        bio: true,
        avatar: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async getUserBooks(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.book.findMany({
      where: {
        ownerId: id,
      },
    });
  }

  async updateUser(
    id: number,
    data: {
      username?: string;
      email?: string;
      bio?: string;
    },
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (data.email && data.email !== user.email) {
      const emailExists = await this.prisma.user.findUnique({
        where: {
          email: data.email,
        },
      });

      if (emailExists) {
        throw new ConflictException('Email already registered');
      }
    }

    if (data.username && data.username !== user.username) {
      const usernameExists = await this.prisma.user.findUnique({
        where: {
          username: data.username,
        },
      });

      if (usernameExists) {
        throw new ConflictException('Username already registered');
      }
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        username: data.username,
        email: data.email,
        bio: data.bio,
      },
      select: {
        id: true,
        username: true,
        email: true,
        bio: true,
        avatar: true,
      },
    });
  }

  async register(username: string, email: string, passwordHash: string) {
    const emailExists = await this.prisma.user.findUnique({
      where: { email },
    });

    if (emailExists) {
      throw new ConflictException('Email already registered');
    }

    const usernameExists = await this.prisma.user.findUnique({
      where: { username },
    });

    if (usernameExists) {
      throw new ConflictException('Username already registered');
    }

    return this.prisma.user.create({
      data: {
        username,
        email,
        passwordHash,
      },
      select: {
        id: true,
        username: true,
        email: true,
        bio: true,
        avatar: true,
      },
    });
  }

  async getById(id: number) {
    return this.getUserById(id);
  }

  async updateAvatar(userId: number, buffer: Buffer, extension: string) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.avatar) {
      await this.filesService.deleteFile(user.avatar);
    }

    const avatarPath = await this.filesService.saveAvatar(
      userId,
      buffer,
      extension,
    );

    const updatedUser = await this.prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        avatar: avatarPath,
      },
      select: {
        id: true,
        username: true,
        email: true,
        bio: true,
        avatar: true,
      },
    });

    return updatedUser;
  }

  async getAvatarPath(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        avatar: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.avatar) {
      throw new NotFoundException('Avatar not found');
    }

    return user.avatar;
  }

  async getAvatarFile(userId: number) {
    const avatarPath = await this.getAvatarPath(userId);

    const file = await this.filesService.getAvatar(avatarPath);

    return {
      file,
      path: avatarPath,
    };
  }
}
