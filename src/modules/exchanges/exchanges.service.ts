import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma.service';
import { CreateExchangeDto } from '../../dto/create-exchange.dto';
import { ExchangeStatus } from '@prisma/client';

@Injectable()
export class ExchangesService {
  constructor(private readonly prisma: PrismaService) {}

  async createRequest(dto: CreateExchangeDto, userId: number) {
    if (dto.fromUserId !== userId) {
      throw new ForbiddenException(
        'You cannot create an exchange request for another user',
      );
    }
    const requester = await this.prisma.user.findUnique({
      where: {
        id: dto.fromUserId,
      },
    });

    if (!requester) {
      throw new NotFoundException('Requester not found');
    }

    const owner = await this.prisma.user.findUnique({
      where: {
        id: dto.toUserId,
      },
    });

    if (!owner) {
      throw new NotFoundException('Owner not found');
    }

    const requesterBook = await this.prisma.book.findUnique({
      where: {
        id: dto.offeredBookId,
      },
    });

    if (!requesterBook) {
      throw new NotFoundException('Offered book not found');
    }

    const ownerBook = await this.prisma.book.findUnique({
      where: {
        id: dto.requestedBookId,
      },
    });

    if (!ownerBook) {
      throw new NotFoundException('Requested book not found');
    }

    // Проверяем владельцев книг
    if (requesterBook.ownerId !== dto.fromUserId) {
      throw new ForbiddenException('You do not own the offered book');
    }

    if (ownerBook.ownerId !== dto.toUserId) {
      throw new ForbiddenException(
        'The requested book does not belong to the owner',
      );
    }

    return this.prisma.exchange.create({
      data: {
        requesterId: dto.fromUserId,
        ownerId: dto.toUserId,
        requesterBookId: dto.offeredBookId,
        ownerBookId: dto.requestedBookId,
        status: ExchangeStatus.PENDING,
      },
      include: {
        requester: {
          select: {
            id: true,
            username: true,
          },
        },
        owner: {
          select: {
            id: true,
            username: true,
          },
        },
        requesterBook: true,
        ownerBook: true,
      },
    });
  }

  async getUserExchanges(userId: number) {
    return this.prisma.exchange.findMany({
      where: {
        status: ExchangeStatus.PENDING,

        OR: [
          {
            ownerId: userId,
          },
          {
            requesterId: userId,
          },
        ],
      },

      include: {
        requester: {
          select: {
            id: true,
            username: true,
          },
        },

        owner: {
          select: {
            id: true,
            username: true,
          },
        },

        requesterBook: true,
        ownerBook: true,
      },

      orderBy: {
        id: 'desc',
      },
    });
  }

  async acceptExchange(id: number, userId: number) {
    const exchange = await this.prisma.exchange.findUnique({
      where: {
        id,
      },
    });

    if (!exchange) {
      throw new NotFoundException('Exchange not found');
    }

    if (exchange.ownerId !== userId) {
      throw new ForbiddenException(
        'Only the book owner can accept the exchange',
      );
    }

    if (exchange.status !== ExchangeStatus.PENDING) {
      throw new BadRequestException('Exchange is not pending');
    }

    const requesterBook = await this.prisma.book.findUnique({
      where: {
        id: exchange.requesterBookId,
      },
    });

    const ownerBook = await this.prisma.book.findUnique({
      where: {
        id: exchange.ownerBookId,
      },
    });

    if (!requesterBook || !ownerBook) {
      throw new NotFoundException('Exchange books not found');
    }

    // Меняем владельцев книг местами
    const requesterBookOwnerId = requesterBook.ownerId;

    await this.prisma.$transaction([
      this.prisma.book.update({
        where: {
          id: requesterBook.id,
        },
        data: {
          ownerId: ownerBook.ownerId,
          exchangeAvailable: false,
          inCatalog: false,
        },
      }),

      this.prisma.book.update({
        where: {
          id: ownerBook.id,
        },
        data: {
          ownerId: requesterBookOwnerId,
          exchangeAvailable: false,
          inCatalog: false,
        },
      }),

      this.prisma.exchange.update({
        where: {
          id,
        },
        data: {
          status: ExchangeStatus.ACCEPTED,
        },
      }),
    ]);

    return {
      success: true,
      message: 'Exchange accepted',
    };
  }

  async rejectExchange(id: number, userId: number) {
    const exchange = await this.prisma.exchange.findUnique({
      where: {
        id,
      },
    });

    if (!exchange) {
      throw new NotFoundException('Exchange not found');
    }

    if (exchange.ownerId !== userId && exchange.requesterId !== userId) {
      throw new ForbiddenException(
        'You are not a participant of this exchange',
      );
    }

    if (exchange.status !== ExchangeStatus.PENDING) {
      throw new BadRequestException('Exchange is not pending');
    }

    await this.prisma.exchange.update({
      where: {
        id,
      },
      data: {
        status: ExchangeStatus.REJECTED,
      },
    });

    return {
      success: true,
      message: 'Exchange rejected',
    };
  }
}
