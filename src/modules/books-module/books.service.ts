import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma.service';
import { CreateBookDto } from '../../dto/create-book.dto';
import { UpdateBookDto } from '../../dto/update-book.dto';

@Injectable()
export class BooksService {
  constructor(private readonly prisma: PrismaService) {}

  async getBooks(query?: string) {
    return this.prisma.book.findMany({
      where: query
        ? {
            OR: [
              {
                title: {
                  contains: query,
                  mode: 'insensitive',
                },
              },
              {
                author: {
                  contains: query,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : undefined,

      orderBy: {
        id: 'asc',
      },
    });
  }

  async getBook(id: number) {
    const book = await this.prisma.book.findUnique({
      where: {
        id,
      },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    return book;
  }

  async createBook(dto: CreateBookDto, ownerId: number) {
    const owner = await this.prisma.user.findUnique({
      where: {
        id: ownerId,
      },
    });

    if (!owner) {
      throw new NotFoundException('Owner not found');
    }

    return this.prisma.book.create({
      data: {
        title: dto.title,
        author: dto.author,
        genre: dto.genre,
        condition: dto.condition,
        price: dto.price,
        exchangeAvailable: dto.exchangeAvailable,
        description: dto.description ?? '',
        ownerId,
        inCatalog: false,
      },
    });
  }

  async buyBook(id: number, userId: number) {
    const book = await this.prisma.book.findUnique({
      where: {
        id,
      },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    if (book.ownerId === userId) {
      throw new BadRequestException('You cannot buy your own book');
    }

    return this.prisma.book.update({
      where: {
        id,
      },
      data: {
        ownerId: userId,
        inCatalog: false,
      },
    });
  }

  async publishBook(id: number, userId: number) {
    const book = await this.prisma.book.findUnique({
      where: {
        id,
      },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    if (book.ownerId !== userId) {
      throw new ForbiddenException('You are not the owner of this book');
    }

    return this.prisma.book.update({
      where: {
        id,
      },
      data: {
        inCatalog: true,
        exchangeAvailable: true,
      },
    });
  }

  async updateBook(id: number, dto: UpdateBookDto, userId: number) {
    const book = await this.prisma.book.findUnique({
      where: {
        id,
      },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    if (book.ownerId !== userId) {
      throw new ForbiddenException('You are not the owner of this book');
    }

    return this.prisma.book.update({
      where: {
        id,
      },
      data: {
        ...dto,
      },
    });
  }

  async deleteBook(id: number, userId: number) {
    const book = await this.prisma.book.findUnique({
      where: {
        id,
      },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    if (book.ownerId !== userId) {
      throw new ForbiddenException('You are not the owner of this book');
    }

    return this.prisma.book.delete({
      where: {
        id,
      },
    });
  }
}
