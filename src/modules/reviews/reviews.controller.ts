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

import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from '../../dto/create-review.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    username: string;
  };
}

@Controller('books/:bookId')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('reviews')
  async getReviews(@Param('bookId', ParseIntPipe) bookId: number) {
    return this.reviewsService.getReviews(bookId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('reviews')
  async addReview(
    @Param('bookId', ParseIntPipe) bookId: number,
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewsService.addReview(bookId, req.user.userId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('reviews/:reviewId/like')
  async likeReview(
    @Param('bookId', ParseIntPipe) bookId: number,
    @Param('reviewId', ParseIntPipe) reviewId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.reviewsService.likeReview(bookId, reviewId, req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('reviews/:reviewId/dislike')
  async dislikeReview(
    @Param('bookId', ParseIntPipe) bookId: number,
    @Param('reviewId', ParseIntPipe) reviewId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.reviewsService.dislikeReview(bookId, reviewId, req.user.userId);
  }
}
