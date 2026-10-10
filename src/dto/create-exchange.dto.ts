import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty } from 'class-validator';

export class CreateExchangeDto {
  @Type(() => Number)
  @IsInt()
  @IsNotEmpty()
  fromUserId: number;

  @Type(() => Number)
  @IsInt()
  @IsNotEmpty()
  toUserId: number;

  @Type(() => Number)
  @IsInt()
  @IsNotEmpty()
  offeredBookId: number;

  @Type(() => Number)
  @IsInt()
  @IsNotEmpty()
  requestedBookId: number;
}
