import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Put,
  ForbiddenException,
} from '@nestjs/common';

import { UsersService } from './users.service';
import { UpdateUserDto } from '../../dto/update-user.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':id')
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
  async updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Headers('x-user-id') userId: string,
    @Body() updated: UpdateUserDto,
  ) {
    if (id !== Number(userId)) {
      throw new ForbiddenException('Access denied');
    }

    return this.usersService.updateUser(id, updated);
  }

  @Get(':id/books')
  async getUserBooks(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.getUserBooks(id);
  }
}
