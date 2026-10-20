import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';

import { QuotesService } from './quotes.service';
import { CreateQuoteDto } from '../../dto/create-quote.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('books/:bookId')
export class QuotesController {
  constructor(private readonly quotesService: QuotesService) {}

  @Get('quotes')
  async getQuotes(
    @Param('bookId', ParseIntPipe)
    bookId: number,
  ) {
    return this.quotesService.getQuotes(bookId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('quotes')
  async addQuote(
    @Param('bookId', ParseIntPipe)
    bookId: number,

    @Headers('x-user-id')
    userId: string,

    @Body()
    dto: CreateQuoteDto,
  ) {
    return this.quotesService.addQuote(bookId, Number(userId), dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('quotes/:quoteId/like')
  async likeQuote(
    @Param('bookId', ParseIntPipe)
    bookId: number,

    @Param('quoteId', ParseIntPipe)
    quoteId: number,

    @Headers('x-user-id')
    userId: string,
  ) {
    return this.quotesService.likeQuote(bookId, quoteId, Number(userId));
  }

  @UseGuards(JwtAuthGuard)
  @Post('quotes/:quoteId/dislike')
  async dislikeQuote(
    @Param('bookId', ParseIntPipe)
    bookId: number,

    @Param('quoteId', ParseIntPipe)
    quoteId: number,

    @Headers('x-user-id')
    userId: string,
  ) {
    return this.quotesService.dislikeQuote(bookId, quoteId, Number(userId));
  }
}
