import {
  Body,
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
  BadRequestException,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';

import { BooksService } from './books.service';
import { CreateBookDto } from '../../dto/create-book.dto';
import { UpdateBookDto } from '../../dto/update-book.dto';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';

import * as path from 'path';

@Controller('books')
export class BooksController {
  constructor(private readonly booksService: BooksService) {}

  @Get()
  async getBooks(@Query('query') query?: string) {
    return this.booksService.getBooks(query);
  }

  @Post()
  async createBook(
    @Body() dto: CreateBookDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.booksService.createBook(dto, Number(userId));
  }

  @Get(':id')
  async getBook(@Param('id', ParseIntPipe) id: number) {
    return this.booksService.getBook(id);
  }

  @Post(':id/buy')
  async buy(
    @Param('id', ParseIntPipe) id: number,
    @Headers('x-user-id') userId: string,
  ) {
    return this.booksService.buyBook(id, Number(userId));
  }

  @Post(':id/publish')
  async publishBook(
    @Param('id', ParseIntPipe) id: number,
    @Headers('x-user-id') userId: string,
  ) {
    return this.booksService.publishBook(id, Number(userId));
  }

  @Put(':id')
  async updateBook(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBookDto,
    @Headers('x-user-id') userId: string,
  ) {
    return this.booksService.updateBook(id, dto, Number(userId));
  }

  @Delete(':id')
  async deleteBook(
    @Param('id', ParseIntPipe) id: number,
    @Headers('x-user-id') userId: string,
  ) {
    return this.booksService.deleteBook(id, Number(userId));
  }

  @Get(':id/image')
  async getBookImage(
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    const result = await this.booksService.getBookImage(id);

    const extension = path.extname(result.path).toLowerCase();

    res
      .status(200)
      .header('Content-Type', this.getImageContentType(extension))
      .send(result.file);
  }

  private getImageContentType(extension: string): string {
    switch (extension) {
      case '.jpg':
      case '.jpeg':
        return 'image/jpeg';

      case '.png':
        return 'image/png';

      case '.webp':
        return 'image/webp';

      case '.gif':
        return 'image/gif';

      default:
        return 'application/octet-stream';
    }
  }
  @Post(':id/image')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },

      fileFilter: (req, file, cb) => {
        const allowedTypes = [
          'image/jpeg',
          'image/png',
          'image/webp',
          'image/gif',
        ];

        if (!allowedTypes.includes(file.mimetype)) {
          return cb(
            new BadRequestException(
              'Only JPG, PNG, WEBP and GIF images are allowed',
            ),
            false,
          );
        }

        cb(null, true);
      },
    }),
  )
  async uploadBookImage(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: any,
  ) {
    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    const extension = this.getExtension(file.mimetype);

    return this.booksService.updateBookImage(id, file.buffer, extension);
  }

  private getExtension(mimetype: string): string {
    switch (mimetype) {
      case 'image/jpeg':
        return '.jpg';

      case 'image/png':
        return '.png';

      case 'image/webp':
        return '.webp';

      case 'image/gif':
        return '.gif';

      default:
        throw new BadRequestException('Unsupported image type');
    }
  }
}
