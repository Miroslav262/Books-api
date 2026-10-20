import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import * as path from 'path';

import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiConsumes,
  ApiBody,
  ApiResponse,
} from '@nestjs/swagger';

import { BooksService } from './books.service';
import { CreateBookDto } from '../../dto/create-book.dto';
import { UpdateBookDto } from '../../dto/update-book.dto';

import {
  imageUploadOptions,
  getImageExtension,
} from '../files/image-upload.config';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Books')
@Controller('books')
export class BooksController {
  constructor(private readonly booksService: BooksService) {}

  @Get()
  @ApiOperation({ summary: 'Получить список книг' })
  async getBooks(@Query('query') query?: string) {
    return this.booksService.getBooks(query);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  @ApiOperation({ summary: 'Создать книгу' })
  async createBook(
    @Body() dto: CreateBookDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.booksService.createBook(dto, Number(userId));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Получить книгу по ID' })
  @ApiParam({ name: 'id', description: 'ID книги' })
  async getBook(@Param('id', ParseIntPipe) id: number) {
    return this.booksService.getBook(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/buy')
  @ApiOperation({ summary: 'Купить книгу' })
  async buy(
    @Param('id', ParseIntPipe) id: number,
    @Headers('x-user-id') userId: string,
  ) {
    return this.booksService.buyBook(id, Number(userId));
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/publish')
  @ApiOperation({ summary: 'Опубликовать книгу' })
  async publishBook(
    @Param('id', ParseIntPipe) id: number,
    @Headers('x-user-id') userId: string,
  ) {
    return this.booksService.publishBook(id, Number(userId));
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  @ApiOperation({ summary: 'Обновить книгу' })
  async updateBook(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBookDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.booksService.updateBook(id, dto, Number(userId));
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  @ApiOperation({ summary: 'Удалить книгу' })
  async deleteBook(
    @Param('id', ParseIntPipe) id: number,
    @Headers('x-user-id') userId: string,
  ) {
    return this.booksService.deleteBook(id, Number(userId));
  }

  @Get(':id/image')
  @ApiOperation({ summary: 'Получить изображение книги' })
  @ApiParam({ name: 'id', description: 'ID книги' })
  @ApiResponse({ status: 200, description: 'Изображение книги' })
  async getBookImage(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const result = await this.booksService.getBookImage(id);

    const extension = path.extname(result.path).toLowerCase();

    res
      .status(200)
      .header('Content-Type', 'application/octet-stream')
      .send(result.file);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/image')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  @ApiOperation({ summary: 'Загрузить изображение книги' })
  @ApiParam({ name: 'id', description: 'ID книги' })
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
  @ApiResponse({ status: 200, description: 'Изображение загружено' })
  async uploadBookImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    const extension = getImageExtension(file.mimetype);

    return this.booksService.updateBookImage(id, file.buffer, extension);
  }
}
