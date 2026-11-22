// @ts-ignore
import { BadRequestException, NotFoundException } from '@nestjs/common';
// @ts-ignore
import { Test, TestingModule } from '@nestjs/testing';

import { QuotesService } from '../../src/modules/quotes/quotes.service';
import { PrismaService } from '../../src/prisma.service';

describe('QuotesService', () => {
  let service: QuotesService;

  const mockPrisma = {
    book: {
      findUnique: jest.fn(),
    },
    quote: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    quoteLike: {
      findUnique: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      create: jest.fn(),
    },
    quoteDislike: {
      findUnique: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      create: jest.fn(),
    },
  };

  const bookId = 1;
  const quoteId = 10;
  const userId = 2;

  const existingBook = {
    id: bookId,
    title: 'Test Book',
  };

  const existingQuote = {
    id: quoteId,
    text: 'A meaningful quote',
    createdAt: new Date('2026-01-01T12:00:00Z'),
    userId,
    bookId,
  };

  const quoteWithRelations = {
    ...existingQuote,
    likes: [{ userId: 3 }, { userId: 4 }],
    dislikes: [{ userId: 5 }],
    user: {
      id: userId,
      username: 'testuser',
      avatar: null,
    },
  };

  const expectedQuote = {
    id: quoteId,
    text: 'A meaningful quote',
    createdAt: existingQuote.createdAt,
    userId,
    bookId,
    user: quoteWithRelations.user,
    likes: 2,
    dislikes: 1,
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuotesService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile();

    service = module.get<QuotesService>(QuotesService);
  });

  describe('getQuotes', () => {
    it('should return quotes with like and dislike counts', async () => {
      mockPrisma.book.findUnique.mockResolvedValue(existingBook);
      mockPrisma.quote.findMany.mockResolvedValue([quoteWithRelations]);

      const result = await service.getQuotes(bookId);

      expect(mockPrisma.book.findUnique).toHaveBeenCalledWith({
        where: { id: bookId },
      });

      expect(mockPrisma.quote.findMany).toHaveBeenCalledWith({
        where: { bookId },
        include: {
          likes: true,
          dislikes: true,
          user: {
            select: {
              id: true,
              username: true,
              avatar: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      expect(result).toEqual([expectedQuote]);
    });

    it('should return an empty array if book has no quotes', async () => {
      mockPrisma.book.findUnique.mockResolvedValue(existingBook);
      mockPrisma.quote.findMany.mockResolvedValue([]);

      const result = await service.getQuotes(bookId);

      expect(result).toEqual([]);
    });

    it('should throw NotFoundException if book does not exist', async () => {
      mockPrisma.book.findUnique.mockResolvedValue(null);

      await expect(service.getQuotes(bookId)).rejects.toThrow(
        new NotFoundException('Book not found'),
      );

      expect(mockPrisma.quote.findMany).not.toHaveBeenCalled();
    });

    it('should propagate an error if database query fails', async () => {
      const error = new Error('Database error');

      mockPrisma.book.findUnique.mockResolvedValue(existingBook);
      mockPrisma.quote.findMany.mockRejectedValue(error);

      await expect(service.getQuotes(bookId)).rejects.toThrow(error);
    });
  });

  describe('addQuote', () => {
    const dto = {
      text: 'A new quote',
    };

    it('should successfully add a quote', async () => {
      const createdQuote = {
        id: quoteId,
        text: dto.text,
        bookId,
        userId,
        createdAt: new Date(),
      };

      mockPrisma.book.findUnique.mockResolvedValue(existingBook);
      mockPrisma.quote.create.mockResolvedValue(createdQuote);

      const result = await service.addQuote(bookId, userId, dto);

      expect(mockPrisma.book.findUnique).toHaveBeenCalledWith({
        where: { id: bookId },
      });

      expect(mockPrisma.quote.create).toHaveBeenCalledWith({
        data: {
          text: dto.text,
          bookId,
          userId,
        },
      });

      expect(result).toEqual(createdQuote);
    });

    it('should throw NotFoundException if book does not exist', async () => {
      mockPrisma.book.findUnique.mockResolvedValue(null);

      await expect(service.addQuote(bookId, userId, dto)).rejects.toThrow(
        new NotFoundException('Book not found'),
      );

      expect(mockPrisma.quote.create).not.toHaveBeenCalled();
    });

    it('should propagate an error if quote creation fails', async () => {
      const error = new Error('Database error');

      mockPrisma.book.findUnique.mockResolvedValue(existingBook);
      mockPrisma.quote.create.mockRejectedValue(error);

      await expect(service.addQuote(bookId, userId, dto)).rejects.toThrow(
        error,
      );
    });
  });

  describe('likeQuote', () => {
    it('should add a like if it does not exist and remove an existing dislike', async () => {
      mockPrisma.quote.findUnique
        .mockResolvedValueOnce(existingQuote)
        .mockResolvedValueOnce(quoteWithRelations);

      mockPrisma.quoteLike.findUnique.mockResolvedValue(null);
      mockPrisma.quoteDislike.deleteMany.mockResolvedValue({ count: 1 });
      mockPrisma.quoteLike.create.mockResolvedValue({
        quoteId,
        userId,
      });

      const result = await service.likeQuote(bookId, quoteId, userId);

      expect(mockPrisma.quoteLike.findUnique).toHaveBeenCalledWith({
        where: {
          quoteId_userId: {
            quoteId,
            userId,
          },
        },
      });

      expect(mockPrisma.quoteDislike.deleteMany).toHaveBeenCalledWith({
        where: {
          quoteId,
          userId,
        },
      });

      expect(mockPrisma.quoteLike.create).toHaveBeenCalledWith({
        data: {
          quoteId,
          userId,
        },
      });

      expect(result).toEqual(expectedQuote);
    });

    it('should remove an existing like', async () => {
      mockPrisma.quote.findUnique
        .mockResolvedValueOnce(existingQuote)
        .mockResolvedValueOnce(quoteWithRelations);

      mockPrisma.quoteLike.findUnique.mockResolvedValue({
        quoteId,
        userId,
      });

      mockPrisma.quoteLike.delete.mockResolvedValue({
        quoteId,
        userId,
      });

      const result = await service.likeQuote(bookId, quoteId, userId);

      expect(mockPrisma.quoteLike.delete).toHaveBeenCalledWith({
        where: {
          quoteId_userId: {
            quoteId,
            userId,
          },
        },
      });

      expect(mockPrisma.quoteDislike.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.quoteLike.create).not.toHaveBeenCalled();

      expect(result).toEqual(expectedQuote);
    });

    it('should throw NotFoundException if quote does not exist', async () => {
      mockPrisma.quote.findUnique.mockResolvedValue(null);

      await expect(service.likeQuote(bookId, quoteId, userId)).rejects.toThrow(
        new NotFoundException('Quote not found'),
      );

      expect(mockPrisma.quoteLike.findUnique).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if quote belongs to another book', async () => {
      mockPrisma.quote.findUnique.mockResolvedValue({
        ...existingQuote,
        bookId: 999,
      });

      await expect(service.likeQuote(bookId, quoteId, userId)).rejects.toThrow(
        new BadRequestException('Quote does not belong to this book'),
      );

      expect(mockPrisma.quoteLike.findUnique).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if quote disappears before statistics are loaded', async () => {
      mockPrisma.quote.findUnique
        .mockResolvedValueOnce(existingQuote)
        .mockResolvedValueOnce(null);

      mockPrisma.quoteLike.findUnique.mockResolvedValue(null);
      mockPrisma.quoteDislike.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.quoteLike.create.mockResolvedValue({
        quoteId,
        userId,
      });

      await expect(service.likeQuote(bookId, quoteId, userId)).rejects.toThrow(
        new NotFoundException('Quote not found'),
      );
    });
  });

  describe('dislikeQuote', () => {
    it('should add a dislike if it does not exist and remove an existing like', async () => {
      mockPrisma.quote.findUnique
        .mockResolvedValueOnce(existingQuote)
        .mockResolvedValueOnce(quoteWithRelations);

      mockPrisma.quoteDislike.findUnique.mockResolvedValue(null);
      mockPrisma.quoteLike.deleteMany.mockResolvedValue({ count: 1 });
      mockPrisma.quoteDislike.create.mockResolvedValue({
        quoteId,
        userId,
      });

      const result = await service.dislikeQuote(bookId, quoteId, userId);

      expect(mockPrisma.quoteDislike.findUnique).toHaveBeenCalledWith({
        where: {
          quoteId_userId: {
            quoteId,
            userId,
          },
        },
      });

      expect(mockPrisma.quoteLike.deleteMany).toHaveBeenCalledWith({
        where: {
          quoteId,
          userId,
        },
      });

      expect(mockPrisma.quoteDislike.create).toHaveBeenCalledWith({
        data: {
          quoteId,
          userId,
        },
      });

      expect(result).toEqual(expectedQuote);
    });

    it('should remove an existing dislike', async () => {
      mockPrisma.quote.findUnique
        .mockResolvedValueOnce(existingQuote)
        .mockResolvedValueOnce(quoteWithRelations);

      mockPrisma.quoteDislike.findUnique.mockResolvedValue({
        quoteId,
        userId,
      });

      mockPrisma.quoteDislike.delete.mockResolvedValue({
        quoteId,
        userId,
      });

      const result = await service.dislikeQuote(bookId, quoteId, userId);

      expect(mockPrisma.quoteDislike.delete).toHaveBeenCalledWith({
        where: {
          quoteId_userId: {
            quoteId,
            userId,
          },
        },
      });

      expect(mockPrisma.quoteLike.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.quoteDislike.create).not.toHaveBeenCalled();

      expect(result).toEqual(expectedQuote);
    });

    it('should throw NotFoundException if quote does not exist', async () => {
      mockPrisma.quote.findUnique.mockResolvedValue(null);

      await expect(
        service.dislikeQuote(bookId, quoteId, userId),
      ).rejects.toThrow(new NotFoundException('Quote not found'));

      expect(mockPrisma.quoteDislike.findUnique).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if quote belongs to another book', async () => {
      mockPrisma.quote.findUnique.mockResolvedValue({
        ...existingQuote,
        bookId: 999,
      });

      await expect(
        service.dislikeQuote(bookId, quoteId, userId),
      ).rejects.toThrow(
        new BadRequestException('Quote does not belong to this book'),
      );

      expect(mockPrisma.quoteDislike.findUnique).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if quote disappears before statistics are loaded', async () => {
      mockPrisma.quote.findUnique
        .mockResolvedValueOnce(existingQuote)
        .mockResolvedValueOnce(null);

      mockPrisma.quoteDislike.findUnique.mockResolvedValue(null);
      mockPrisma.quoteLike.deleteMany.mockResolvedValue({ count: 0 });
      mockPrisma.quoteDislike.create.mockResolvedValue({
        quoteId,
        userId,
      });

      await expect(
        service.dislikeQuote(bookId, quoteId, userId),
      ).rejects.toThrow(new NotFoundException('Quote not found'));
    });
  });
});
