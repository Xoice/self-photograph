import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UploadMediaDto {
  @IsOptional()
  @IsString({ message: '自定义文件名必须是字符串' })
  @MaxLength(200, { message: '自定义文件名不能超过 200 字符' })
  customName?: string;
}

export class RenameMediaDto {
  @IsString({ message: '文件名必须是字符串' })
  @IsNotEmpty({ message: '文件名不能为空' })
  @MaxLength(200, { message: '文件名不能超过 200 字符' })
  fileName: string;
}
