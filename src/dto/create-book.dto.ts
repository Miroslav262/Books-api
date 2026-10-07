import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { Condition } from '@prisma/client';

export class CreateBookDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  author: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  genre: string;

  @IsEnum(Condition)
  condition: Condition;

  @IsNumber()
  price: number;

  @IsBoolean()
  exchangeAvailable: boolean;

  @IsOptional()
  @IsString()
  description?: string;
}
