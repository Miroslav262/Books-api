import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  MaxLength,
} from 'class-validator';

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(255)
  username: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(2)
  @MaxLength(255)
  password: string;
}
