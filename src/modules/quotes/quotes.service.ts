import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma.service';
import { CreateQuoteDto } from '../../dto/create-quote.dto';

@Injectable()
export class QuotesService {
  constructor(private readonly prisma: PrismaService) {}

  async getQuotes(bookId: number) {
    const book = await this.prisma.book.findUnique({
      where: {
        id: bookId,
      },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    const quotes = await this.prisma.quote.findMany({
      where: {
        bookId,
      },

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

    return quotes.map((quote) => ({
      id: quote.id,
      text: quote.text,
      createdAt: quote.createdAt,
      userId: quote.userId,
      bookId: quote.bookId,

      user: quote.user,

      likes: quote.likes.length,
      dislikes: quote.dislikes.length,
    }));

  }

  async addQuote(bookId: number, userId: number, dto: CreateQuoteDto) {
    const book = await this.prisma.book.findUnique({
      where: {
        id: bookId,
      },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    return this.prisma.quote.create({
      data: {
        text: dto.text,
        bookId,
        userId,
      },
    });
  }

  async likeQuote(bookId: number, quoteId: number, userId: number) {
    const quote = await this.prisma.quote.findUnique({
      where: {
        id: quoteId,
      },
    });

    if (!quote) {
      throw new NotFoundException('Quote not found');
    }

    if (quote.bookId !== bookId) {
      throw new BadRequestException('Quote does not belong to this book');
    }

    const existingLike = await this.prisma.quoteLike.findUnique({
      where: {
        quoteId_userId: {
          quoteId,
          userId,
        },
      },
    });

    if (existingLike) {
      await this.prisma.quoteLike.delete({
        where: {
          quoteId_userId: {
            quoteId,
            userId,
          },
        },
      });
    } else {
      await this.prisma.quoteDislike.deleteMany({
        where: {
          quoteId,
          userId,
        },
      });

      await this.prisma.quoteLike.create({
        data: {
          quoteId,
          userId,
        },
      });
    }

    return this.getQuoteWithStats(quoteId);
  }

  async dislikeQuote(bookId: number, quoteId: number, userId: number) {
    const quote = await this.prisma.quote.findUnique({
      where: {
        id: quoteId,
      },
    });

    if (!quote) {
      throw new NotFoundException('Quote not found');
    }

    if (quote.bookId !== bookId) {
      throw new BadRequestException('Quote does not belong to this book');
    }

    const existingDislike = await this.prisma.quoteDislike.findUnique({
      where: {
        quoteId_userId: {
          quoteId,
          userId,
        },
      },
    });

    if (existingDislike) {
      await this.prisma.quoteDislike.delete({
        where: {
          quoteId_userId: {
            quoteId,
            userId,
          },
        },
      });
    } else {
      await this.prisma.quoteLike.deleteMany({
        where: {
          quoteId,
          userId,
        },
      });

      await this.prisma.quoteDislike.create({
        data: {
          quoteId,
          userId,
        },
      });
    }

    return this.getQuoteWithStats(quoteId);
  }

  private async getQuoteWithStats(quoteId: number) {
    const quote = await this.prisma.quote.findUnique({
      where: {
        id: quoteId,
      },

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
    });

    if (!quote) {
      throw new NotFoundException('Quote not found');
    }

    return {
      id: quote.id,
      text: quote.text,
      createdAt: quote.createdAt,
      userId: quote.userId,
      bookId: quote.bookId,

      user: quote.user,

      likes: quote.likes.length,
      dislikes: quote.dislikes.length,
    };

  }
}
