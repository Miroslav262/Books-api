import { IsInt, IsNotEmpty } from 'class-validator';

export class CreateExchangeDto {
  @IsInt()
  @IsNotEmpty()
  fromUserId: number;

  @IsInt()
  @IsNotEmpty()
  toUserId: number;

  @IsInt()
  @IsNotEmpty()
  offeredBookId: number;

  @IsInt()
  @IsNotEmpty()
  requestedBookId: number;
}
