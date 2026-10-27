import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import * as path from 'path';

import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { UsersService } from './users.service';
import {
  imageUploadOptions,
  getImageExtension,
} from '../files/image-upload.config';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    username: string;
  };
}

@ApiTags('Avatars')
@Controller('avatars')
export class AvatarController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(JwtAuthGuard)
  @Post(':userId')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Загрузить аватар пользователя' })
  @ApiParam({
    name: 'userId',
    description: 'ID пользователя, чей аватар обновляется',
    type: Number,
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Файл изображения',
        },
      },
      required: ['file'],
    },
  })
  @ApiOkResponse({ description: 'Аватар успешно загружен' })
  @ApiUnauthorizedResponse({
    description: 'Отсутствует или недействителен JWT-токен',
  })
  @ApiResponse({ status: 403, description: 'Запрещено изменять чужой аватар' })
  @ApiResponse({
    status: 400,
    description: 'Файл отсутствует или имеет неподдерживаемый формат',
  })
  async uploadAvatar(
    @Param('userId', ParseIntPipe) userId: number,
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (userId !== req.user.userId) {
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
  @ApiParam({
    name: 'userId',
    description: 'ID пользователя',
    type: Number,
  })
  @ApiOkResponse({ description: 'Файл аватара пользователя' })
  @ApiNotFoundResponse({ description: 'Аватар не найден' })
  async getAvatar(
    @Param('userId', ParseIntPipe) userId: number,
    @Res() res: Response,
  ) {
    const result = await this.usersService.getAvatarFile(userId);

    const extension = path.extname(result.path).toLowerCase();

    const contentTypes: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
    };

    res
      .status(200)
      .header(
        'Content-Type',
        contentTypes[extension] ?? 'application/octet-stream',
      )
      .header('Cache-Control', 'no-cache')
      .send(result.file);
  }
}
