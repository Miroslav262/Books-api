import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';

import { QuotesService } from './quotes.service';
import { CreateQuoteDto } from '../../dto/create-quote.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    username: string;
  };
}

@Controller('books/:bookId')
export class QuotesController {
  constructor(private readonly quotesService: QuotesService) {}

  @Get('quotes')
  async getQuotes(@Param('bookId', ParseIntPipe) bookId: number) {
    return this.quotesService.getQuotes(bookId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('quotes')
  async addQuote(
    @Param('bookId', ParseIntPipe) bookId: number,
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateQuoteDto,
  ) {
    return this.quotesService.addQuote(bookId, req.user.userId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('quotes/:quoteId/like')
  async likeQuote(
    @Param('bookId', ParseIntPipe) bookId: number,
    @Param('quoteId', ParseIntPipe) quoteId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.quotesService.likeQuote(bookId, quoteId, req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('quotes/:quoteId/dislike')
  async dislikeQuote(
    @Param('bookId', ParseIntPipe) bookId: number,
    @Param('quoteId', ParseIntPipe) quoteId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.quotesService.dislikeQuote(bookId, quoteId, req.user.userId);
  }
}
