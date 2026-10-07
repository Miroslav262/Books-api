import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { CreateReviewDto } from '../../dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async getReviews(bookId: number) {
    const book = await this.prisma.book.findUnique({
      where: { id: bookId },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    const reviews = await this.prisma.review.findMany({
      where: { bookId },
      include: {
        likes: true,
        dislikes: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return reviews.map((review) => ({
      id: review.id,
      bookId: review.bookId,
      userId: review.userId,
      text: review.text,
      rating: review.rating,
      createdAt: review.createdAt,
      likes: review.likes.length,
      dislikes: review.dislikes.length,
    }));
  }

  async addReview(bookId: number, userId: number, dto: CreateReviewDto) {
    const book = await this.prisma.book.findUnique({
      where: { id: bookId },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.prisma.review.create({
      data: {
        bookId,
        userId,
        text: dto.text,
        rating: dto.rating,
      },
    });
  }

  async likeReview(bookId: number, reviewId: number, userId: number) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.bookId !== bookId) {
      throw new BadRequestException('Review does not belong to this book');
    }

    const existingLike = await this.prisma.reviewLike.findUnique({
      where: {
        reviewId_userId: {
          reviewId,
          userId,
        },
      },
    });

    if (existingLike) {
      await this.prisma.reviewLike.delete({
        where: {
          reviewId_userId: {
            reviewId,
            userId,
          },
        },
      });
    } else {
      // Если был dislike — удаляем его
      await this.prisma.reviewDislike.deleteMany({
        where: {
          reviewId,
          userId,
        },
      });

      await this.prisma.reviewLike.create({
        data: {
          reviewId,
          userId,
        },
      });
    }

    return this.getReviewWithReactions(reviewId);
  }

  async dislikeReview(bookId: number, reviewId: number, userId: number) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.bookId !== bookId) {
      throw new BadRequestException('Review does not belong to this book');
    }

    const existingDislike = await this.prisma.reviewDislike.findUnique({
      where: {
        reviewId_userId: {
          reviewId,
          userId,
        },
      },
    });

    if (existingDislike) {
      await this.prisma.reviewDislike.delete({
        where: {
          reviewId_userId: {
            reviewId,
            userId,
          },
        },
      });
    } else {
      // Если был like — удаляем его
      await this.prisma.reviewLike.deleteMany({
        where: {
          reviewId,
          userId,
        },
      });

      await this.prisma.reviewDislike.create({
        data: {
          reviewId,
          userId,
        },
      });
    }

    return this.getReviewWithReactions(reviewId);
  }

  private async getReviewWithReactions(reviewId: number) {
    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
      include: {
        likes: true,
        dislikes: true,
      },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    return {
      id: review.id,
      bookId: review.bookId,
      userId: review.userId,
      text: review.text,
      rating: review.rating,
      createdAt: review.createdAt,
      likes: review.likes.length,
      dislikes: review.dislikes.length,
    };
  }
}
