// @ts-ignore
import { BadRequestException, NotFoundException } from '@nestjs/common';
// @ts-ignore
import { Test, TestingModule } from '@nestjs/testing';

import { ReviewsService } from '../../src/modules/reviews/reviews.service';
import { PrismaService } from '../../src/prisma.service';

describe('ReviewsService', () => {
  let service: ReviewsService;

  const mockPrisma = {
    book: {
      findUnique: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
    review: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    reviewLike: {
      findUnique: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      create: jest.fn(),
    },
    reviewDislike: {
      findUnique: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      create: jest.fn(),
    },
  };

  const bookId = 1;
  const reviewId = 10;
  const userId = 2;

  const existingBook = {
    id: bookId,
    title: 'Test Book',
  };

  const existingUser = {
    id: userId,
    username: 'testuser',
  };

  const existingReview = {
    id: reviewId,
    bookId,
    userId,
    text: 'An interesting review',
    rating: 5,
    createdAt: new Date('2026-01-01T12:00:00Z'),
  };

  const reviewWithReactions = {
    ...existingReview,
    likes: [{ userId: 3 }, { userId: 4 }],
    dislikes: [{ userId: 5 }],
  };

  const expectedReview = {
    ...existingReview,
    likes: 2,
    dislikes: 1,
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewsService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile();

    service = module.get<ReviewsService>(ReviewsService);
  });

  describe('getReviews', () => {
    it('should return reviews with like and dislike counts', async () => {
      mockPrisma.book.findUnique.mockResolvedValue(existingBook);
      mockPrisma.review.findMany.mockResolvedValue([reviewWithReactions]);

      const result = await service.getReviews(bookId);

      expect(mockPrisma.book.findUnique).toHaveBeenCalledWith({
        where: { id: bookId },
      });

      expect(mockPrisma.review.findMany).toHaveBeenCalledWith({
        where: { bookId },
        include: {
          likes: true,
          dislikes: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      expect(result).toEqual([expectedReview]);
    });

    it('should return an empty array if book has no reviews', async () => {
      mockPrisma.book.findUnique.mockResolvedValue(existingBook);
      mockPrisma.review.findMany.mockResolvedValue([]);

      const result = await service.getReviews(bookId);

      expect(result).toEqual([]);
    });

    it('should throw NotFoundException if book does not exist', async () => {
      mockPrisma.book.findUnique.mockResolvedValue(null);

      await expect(service.getReviews(bookId)).rejects.toThrow(
        new NotFoundException('Book not found'),
      );

      expect(mockPrisma.review.findMany).not.toHaveBeenCalled();
    });

    it('should propagate an error if database query fails', async () => {
      const error = new Error('Database error');

      mockPrisma.book.findUnique.mockResolvedValue(existingBook);
      mockPrisma.review.findMany.mockRejectedValue(error);

      await expect(service.getReviews(bookId)).rejects.toThrow(error);
    });
  });

  describe('addReview', () => {
    const dto = {
      text: 'An interesting review',
      rating: 5,
    };

    it('should successfully add a review', async () => {
      mockPrisma.book.findUnique.mockResolvedValue(existingBook);
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      mockPrisma.review.create.mockResolvedValue(existingReview);

      const result = await service.addReview(bookId, userId, dto);

      expect(mockPrisma.book.findUnique).toHaveBeenCalledWith({
        where: { id: bookId },
      });

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: userId },
      });

      expect(mockPrisma.review.create).toHaveBeenCalledWith({
        data: {
          bookId,
          userId,
          text: dto.text,
          rating: dto.rating,
        },
      });

      expect(result).toEqual(existingReview);
    });

    it('should throw NotFoundException if book does not exist', async () => {
      mockPrisma.book.findUnique.mockResolvedValue(null);

      await expect(service.addReview(bookId, userId, dto)).rejects.toThrow(
        new NotFoundException('Book not found'),
      );

      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.review.create).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if user does not exist', async () => {
      mockPrisma.book.findUnique.mockResolvedValue(existingBook);
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.addReview(bookId, userId, dto)).rejects.toThrow(
        new NotFoundException('User not found'),
      );

      expect(mockPrisma.review.create).not.toHaveBeenCalled();
    });

    it('should propagate an error if review creation fails', async () => {
      const error = new Error('Database error');

      mockPrisma.book.findUnique.mockResolvedValue(existingBook);
      mockPrisma.user.findUnique.mockResolvedValue(existingUser);
      mockPrisma.review.create.mockRejectedValue(error);

      await expect(service.addReview(bookId, userId, dto)).rejects.toThrow(
        error,
      );
    });
  });

  describe('likeReview', () => {
    it('should add a like and remove an existing dislike', async () => {
      mockPrisma.review.findUnique
        .mockResolvedValueOnce(existingReview)
        .mockResolvedValueOnce(reviewWithReactions);

      mockPrisma.reviewLike.findUnique.mockResolvedValue(null);
      mockPrisma.reviewDislike.deleteMany.mockResolvedValue({
        count: 1,
      });
      mockPrisma.reviewLike.create.mockResolvedValue({
        reviewId,
        userId,
      });

      const result = await service.likeReview(bookId, reviewId, userId);

      expect(mockPrisma.reviewLike.findUnique).toHaveBeenCalledWith({
        where: {
          reviewId_userId: {
            reviewId,
            userId,
          },
        },
      });

      expect(mockPrisma.reviewDislike.deleteMany).toHaveBeenCalledWith({
        where: {
          reviewId,
          userId,
        },
      });

      expect(mockPrisma.reviewLike.create).toHaveBeenCalledWith({
        data: {
          reviewId,
          userId,
        },
      });

      expect(result).toEqual(expectedReview);
    });

    it('should remove an existing like', async () => {
      mockPrisma.review.findUnique
        .mockResolvedValueOnce(existingReview)
        .mockResolvedValueOnce(reviewWithReactions);

      mockPrisma.reviewLike.findUnique.mockResolvedValue({
        reviewId,
        userId,
      });

      mockPrisma.reviewLike.delete.mockResolvedValue({
        reviewId,
        userId,
      });

      const result = await service.likeReview(bookId, reviewId, userId);

      expect(mockPrisma.reviewLike.delete).toHaveBeenCalledWith({
        where: {
          reviewId_userId: {
            reviewId,
            userId,
          },
        },
      });

      expect(mockPrisma.reviewDislike.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.reviewLike.create).not.toHaveBeenCalled();

      expect(result).toEqual(expectedReview);
    });

    it('should throw NotFoundException if review does not exist', async () => {
      mockPrisma.review.findUnique.mockResolvedValue(null);

      await expect(
        service.likeReview(bookId, reviewId, userId),
      ).rejects.toThrow(new NotFoundException('Review not found'));

      expect(mockPrisma.reviewLike.findUnique).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if review belongs to another book', async () => {
      mockPrisma.review.findUnique.mockResolvedValue({
        ...existingReview,
        bookId: 999,
      });

      await expect(
        service.likeReview(bookId, reviewId, userId),
      ).rejects.toThrow(
        new BadRequestException('Review does not belong to this book'),
      );

      expect(mockPrisma.reviewLike.findUnique).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if review disappears before reactions are loaded', async () => {
      mockPrisma.review.findUnique
        .mockResolvedValueOnce(existingReview)
        .mockResolvedValueOnce(null);

      mockPrisma.reviewLike.findUnique.mockResolvedValue(null);
      mockPrisma.reviewDislike.deleteMany.mockResolvedValue({
        count: 0,
      });
      mockPrisma.reviewLike.create.mockResolvedValue({
        reviewId,
        userId,
      });

      await expect(
        service.likeReview(bookId, reviewId, userId),
      ).rejects.toThrow(new NotFoundException('Review not found'));
    });
  });

  describe('dislikeReview', () => {
    it('should add a dislike and remove an existing like', async () => {
      mockPrisma.review.findUnique
        .mockResolvedValueOnce(existingReview)
        .mockResolvedValueOnce(reviewWithReactions);

      mockPrisma.reviewDislike.findUnique.mockResolvedValue(null);
      mockPrisma.reviewLike.deleteMany.mockResolvedValue({
        count: 1,
      });
      mockPrisma.reviewDislike.create.mockResolvedValue({
        reviewId,
        userId,
      });

      const result = await service.dislikeReview(bookId, reviewId, userId);

      expect(mockPrisma.reviewDislike.findUnique).toHaveBeenCalledWith({
        where: {
          reviewId_userId: {
            reviewId,
            userId,
          },
        },
      });

      expect(mockPrisma.reviewLike.deleteMany).toHaveBeenCalledWith({
        where: {
          reviewId,
          userId,
        },
      });

      expect(mockPrisma.reviewDislike.create).toHaveBeenCalledWith({
        data: {
          reviewId,
          userId,
        },
      });

      expect(result).toEqual(expectedReview);
    });

    it('should remove an existing dislike', async () => {
      mockPrisma.review.findUnique
        .mockResolvedValueOnce(existingReview)
        .mockResolvedValueOnce(reviewWithReactions);

      mockPrisma.reviewDislike.findUnique.mockResolvedValue({
        reviewId,
        userId,
      });

      mockPrisma.reviewDislike.delete.mockResolvedValue({
        reviewId,
        userId,
      });

      const result = await service.dislikeReview(bookId, reviewId, userId);

      expect(mockPrisma.reviewDislike.delete).toHaveBeenCalledWith({
        where: {
          reviewId_userId: {
            reviewId,
            userId,
          },
        },
      });

      expect(mockPrisma.reviewLike.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.reviewDislike.create).not.toHaveBeenCalled();

      expect(result).toEqual(expectedReview);
    });

    it('should throw NotFoundException if review does not exist', async () => {
      mockPrisma.review.findUnique.mockResolvedValue(null);

      await expect(
        service.dislikeReview(bookId, reviewId, userId),
      ).rejects.toThrow(new NotFoundException('Review not found'));

      expect(mockPrisma.reviewDislike.findUnique).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if review belongs to another book', async () => {
      mockPrisma.review.findUnique.mockResolvedValue({
        ...existingReview,
        bookId: 999,
      });

      await expect(
        service.dislikeReview(bookId, reviewId, userId),
      ).rejects.toThrow(
        new BadRequestException('Review does not belong to this book'),
      );

      expect(mockPrisma.reviewDislike.findUnique).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if review disappears before reactions are loaded', async () => {
      mockPrisma.review.findUnique
        .mockResolvedValueOnce(existingReview)
        .mockResolvedValueOnce(null);

      mockPrisma.reviewDislike.findUnique.mockResolvedValue(null);
      mockPrisma.reviewLike.deleteMany.mockResolvedValue({
        count: 0,
      });
      mockPrisma.reviewDislike.create.mockResolvedValue({
        reviewId,
        userId,
      });

      await expect(
        service.dislikeReview(bookId, reviewId, userId),
      ).rejects.toThrow(new NotFoundException('Review not found'));
    });
  });
});
