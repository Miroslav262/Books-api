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

import { ExchangesService } from './exchanges.service';
import { CreateExchangeDto } from '../../dto/create-exchange.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('exchange')
export class ExchangesController {
  constructor(private readonly exchangesService: ExchangesService) {}

  @UseGuards(JwtAuthGuard)
  @Post('request')
  async createRequest(@Body() dto: CreateExchangeDto) {
    return this.exchangesService.createRequest(dto);
  }

  @Get(':userId')
  async getUserExchanges(@Param('userId', ParseIntPipe) userId: number) {
    return this.exchangesService.getUserExchanges(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/accept')
  async accept(
    @Param('id', ParseIntPipe) id: number,
    @Headers('x-user-id') userId: string,
  ) {
    return this.exchangesService.acceptExchange(id, Number(userId));
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/reject')
  async reject(
    @Param('id', ParseIntPipe) id: number,
    @Headers('x-user-id') userId: string,
  ) {
    return this.exchangesService.rejectExchange(id, Number(userId));
  }
}
