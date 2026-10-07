import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  Req,
  Res,
} from '@nestjs/common';

import type { Request, Response } from 'express';
import * as path from 'path';

import { UsersService } from './users.service';

@Controller('avatars')
export class AvatarController {
  constructor(private readonly usersService: UsersService) {}

  @Post(':userId')
  async uploadAvatar(
    @Param('userId', ParseIntPipe)
    userId: number,

    @Headers('x-user-id')
    headerId: string,

    @Req() req: Request,
  ) {
    if (userId !== Number(headerId)) {
      throw new ForbiddenException('Access denied');
    }

    const file = (req as any).file;

    if (!file) {
      throw new BadRequestException('File is required');
    }

    const extension = path.extname(file.originalname).toLowerCase();

    return this.usersService.updateAvatar(userId, file.buffer, extension);
  }

  @Get(':userId')
  async getAvatar(
    @Param('userId', ParseIntPipe)
    userId: number,

    @Res() res: Response,
  ) {
    const result = await this.usersService.getAvatarFile(userId);

    const extension = path.extname(result.path).toLowerCase();

    res
      .status(200)
      .header('Content-Type', this.getContentType(extension))
      .send(result.file);
  }

  private getContentType(extension: string): string {
    switch (extension) {
      case '.jpg':
      case '.jpeg':
        return 'image/jpeg';

      case '.png':
        return 'image/png';

      case '.gif':
        return 'image/gif';

      case '.webp':
        return 'image/webp';

      default:
        return 'application/octet-stream';
    }
  }
}
