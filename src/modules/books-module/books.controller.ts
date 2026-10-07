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
} from '@nestjs/common';

import { BooksService } from './books.service';
import { CreateBookDto } from '../../dto/create-book.dto';
import { UpdateBookDto } from '../../dto/update-book.dto';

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
}
