import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { AuthService } from './auth.service';
import { RegisterDto } from '../../dto/register.dto';
import { LoginDto } from '../../dto/login.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Регистрация нового пользователя' })
  @ApiCreatedResponse({ description: 'Пользователь успешно зарегистрирован' })
  @ApiBadRequestResponse({ description: 'Некорректные данные регистрации' })
  @ApiConflictResponse({
    description: 'Пользователь уже существует, если это предусмотрено сервисом',
  })
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto.username, dto.email, dto.password);
  }

  @Post('login')
  @ApiOperation({ summary: 'Авторизация пользователя' })
  @ApiOkResponse({
    description: 'Успешная авторизация; формат ответа определяется AuthService',
  })
  @ApiBadRequestResponse({ description: 'Некорректные данные запроса' })
  @ApiUnauthorizedResponse({
    description: 'Неверный email или пароль, если сервис возвращает 401',
  })
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Получение пользователя по ID' })
  @ApiOkResponse({ description: 'Пользователь найден' })
  @ApiBadRequestResponse({ description: 'ID должен быть целым числом' })
  @ApiNotFoundResponse({ description: 'Пользователь не найден' })
  async getUser(@Param('id', ParseIntPipe) id: number) {
    return this.authService.getUserById(id);
  }
}
