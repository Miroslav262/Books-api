import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';

import { ExchangesService } from './exchanges.service';
import { CreateExchangeDto } from '../../dto/create-exchange.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    username: string;
  };
}

@Controller('exchange')
export class ExchangesController {
  constructor(private readonly exchangesService: ExchangesService) {}

  @UseGuards(JwtAuthGuard)
  @Post('request')
  async createRequest(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateExchangeDto,
  ) {
    return this.exchangesService.createRequest(dto, req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':userId')
  async getUserExchanges(
    @Param('userId', ParseIntPipe) userId: number,
    @Req() req: AuthenticatedRequest,
  ) {
    if (userId !== req.user.userId) {
      throw new ForbiddenException('Cannot view another user exchanges');
    }

    return this.exchangesService.getUserExchanges(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/accept')
  async accept(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.exchangesService.acceptExchange(id, req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/reject')
  async reject(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.exchangesService.rejectExchange(id, req.user.userId);
  }
}
