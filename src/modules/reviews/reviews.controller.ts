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
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from '../../dto/create-review.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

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
    @Headers('x-user-id') userId: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewsService.addReview(bookId, Number(userId), dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('reviews/:reviewId/like')
  async likeReview(
    @Param('bookId', ParseIntPipe) bookId: number,
    @Param('reviewId', ParseIntPipe) reviewId: number,
    @Headers('x-user-id') userId: string,
  ) {
    return this.reviewsService.likeReview(bookId, reviewId, Number(userId));
  }

  @UseGuards(JwtAuthGuard)
  @Post('reviews/:reviewId/dislike')
  async dislikeReview(
    @Param('bookId', ParseIntPipe) bookId: number,
    @Param('reviewId', ParseIntPipe) reviewId: number,
    @Headers('x-user-id') userId: string,
  ) {
    return this.reviewsService.dislikeReview(bookId, reviewId, Number(userId));
  }
}
