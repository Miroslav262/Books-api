import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
  Req,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';

import type { Request } from 'express';

import {
  ApiBearerAuth,
  ApiBody,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';

import { UsersService } from './users.service';
import { UpdateUserDto } from '../../dto/update-user.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    username: string;
  };
}

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Получить пользователя по ID' })
  @ApiParam({ name: 'id', description: 'ID пользователя', type: Number })
  @ApiOkResponse({ description: 'Данные пользователя получены' })
  @ApiNotFoundResponse({ description: 'Пользователь не найден' })
  async getUser(@Param('id', ParseIntPipe) id: number) {
    const user = await this.usersService.getUserById(id);

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      bio: user.bio,
      avatar: `http://localhost:3000/avatars/${user.id}`,
    };
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Обновить профиль пользователя' })
  @ApiParam({ name: 'id', description: 'ID пользователя', type: Number })
  @ApiBody({ type: UpdateUserDto })
  @ApiOkResponse({ description: 'Профиль успешно обновлён' })
  @ApiUnauthorizedResponse({
    description: 'Отсутствует или недействителен JWT-токен',
  })
  @ApiForbiddenResponse({ description: 'Нельзя редактировать чужой профиль' })
  async updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
    @Body() updated: UpdateUserDto,
  ) {
    if (id !== req.user.userId) {
      throw new ForbiddenException('Access denied');
    }

    return this.usersService.updateUser(id, updated);
  }

  @Get(':id/books')
  @ApiOperation({ summary: 'Получить книги пользователя' })
  @ApiParam({ name: 'id', description: 'ID пользователя', type: Number })
  @ApiOkResponse({ description: 'Список книг пользователя' })
  async getUserBooks(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.getUserBooks(id);
  }
}
