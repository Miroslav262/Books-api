import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import * as path from 'path';

import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { UsersService } from './users.service';
import { imageUploadOptions, getImageExtension } from '../files/image-upload.config';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Avatars')
@Controller('avatars')
export class AvatarController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(JwtAuthGuard)
  @Post(':userId')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  @ApiOperation({ summary: 'Загрузить аватар пользователя' })
  @ApiParam({ name: 'userId', description: 'ID пользователя' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Аватар загружен' })
  @ApiResponse({ status: 403, description: 'Доступ запрещён' })
  @ApiResponse({
    status: 400,
    description: 'Файл не передан или имеет неподдерживаемый формат',
  })
  async uploadAvatar(
    @Param('userId', ParseIntPipe)
    userId: number,

    @Headers('x-user-id')
    headerId: string,

    @UploadedFile()
    file: Express.Multer.File,
  ) {
    if (!headerId || userId !== Number(headerId)) {
      throw new ForbiddenException('Access denied');
    }

    if (!file) {
      throw new BadRequestException('File is required');
    }

    const extension = getImageExtension(file.mimetype);

    return this.usersService.updateAvatar(userId, file.buffer, extension);
  }

  @Get(':userId')
  @ApiOperation({ summary: 'Получить аватар пользователя' })
  @ApiParam({ name: 'userId', description: 'ID пользователя' })
  @ApiResponse({ status: 200, description: 'Файл аватара' })
  @ApiResponse({ status: 404, description: 'Аватар не найден' })
  async getAvatar(
    @Param('userId', ParseIntPipe)
    userId: number,

    @Res()
    res: Response,
  ) {
    const result = await this.usersService.getAvatarFile(userId);

    const extension = path.extname(result.path).toLowerCase();

    res
      .status(200)
      .header('Content-Type', 'application/octet-stream')
      .send(result.file);
  }
}