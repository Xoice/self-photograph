import { Type } from 'class-transformer';
import { IsString, IsOptional, IsBoolean, IsNumber, IsNotEmpty, IsISO8601, IsUUID, IsArray, ArrayMaxSize, ValidateNested, Matches, IsInt, Min } from 'class-validator';

export class WorkImageDto {
  @IsString({ message: '图片地址必须是字符串' })
  @IsNotEmpty({ message: '图片地址不能为空' })
  @Matches(/^(\/uploads\/|https?:\/\/)/, { message: '图片地址必须以 /uploads/、http:// 或 https:// 开头' })
  url: string;

  @IsInt({ message: '图片排序必须是整数' })
  @Min(0, { message: '图片排序不能小于0' })
  @IsOptional()
  sortOrder?: number;

  @IsBoolean({ message: '精选状态必须是布尔值' })
  @IsOptional()
  isFeatured?: boolean;

  @IsBoolean({ message: '展墙显示必须是布尔值' })
  @IsOptional()
  inGallery?: boolean;
}

export class CreateCategoryDto {
  @IsString({ message: '名称必须是字符串' })
  @IsNotEmpty({ message: '名称不能为空' })
  name: string;

  @IsString({ message: 'URL标识必须是字符串' })
  @IsNotEmpty({ message: 'URL标识不能为空' })
  slug: string;

  @IsUUID('4', { message: '父分类ID必须是有效的UUID' })
  @IsOptional()
  parentId?: string;

  @IsNumber({}, { message: '排序必须是数字' })
  @IsOptional()
  sortOrder?: number;

  @IsBoolean({ message: '可见性必须是布尔值' })
  @IsOptional()
  isVisible?: boolean;
}

export class UpdateCategoryDto {
  @IsString({ message: '名称必须是字符串' })
  @IsOptional()
  name?: string;

  @IsString({ message: 'URL标识必须是字符串' })
  @IsOptional()
  slug?: string;

  @IsUUID('4', { message: '父分类ID必须是有效的UUID' })
  @IsOptional()
  parentId?: string | null;

  @IsNumber({}, { message: '排序必须是数字' })
  @IsOptional()
  sortOrder?: number;

  @IsBoolean({ message: '可见性必须是布尔值' })
  @IsOptional()
  isVisible?: boolean;
}

export class CreateWorkDto {
  @IsString({ message: '标题必须是字符串' })
  @IsNotEmpty({ message: '标题不能为空' })
  title: string;

  @IsString({ message: 'URL标识必须是字符串' })
  @IsNotEmpty({ message: 'URL标识不能为空' })
  slug: string;

  @IsString({ message: '摘要必须是字符串' })
  @IsNotEmpty({ message: '摘要不能为空' })
  summary: string;

  @IsString({ message: '描述必须是字符串' })
  @IsOptional()
  description?: string;

  @IsString({ message: '封面图必须是字符串' })
  @IsNotEmpty({ message: '封面图不能为空' })
  coverImage: string;

  @IsUUID('4', { message: '分类ID必须是有效的UUID' })
  @IsOptional()
  categoryId?: string | null;

  @IsString({ message: '缩略图必须是字符串' })
  @IsOptional()
  thumbnailImage?: string;

  @IsISO8601({}, { message: '拍摄日期必须是有效的ISO8601日期' })
  @IsOptional()
  shootDate?: string;

  @IsString({ message: '拍摄地点必须是字符串' })
  @IsOptional()
  location?: string;

  @IsString({ message: '相机信息必须是字符串' })
  @IsOptional()
  cameraInfo?: string;

  @IsBoolean({ message: '精选必须是布尔值' })
  @IsOptional()
  isFeatured?: boolean;

  @IsBoolean({ message: '发布状态必须是布尔值' })
  @IsOptional()
  isPublished?: boolean;

  @IsNumber({}, { message: '排序必须是数字' })
  @IsOptional()
  sortOrder?: number;

  @IsArray({ message: '组图必须是数组' })
  @ArrayMaxSize(100, { message: '单组最多100张图片' })
  @ValidateNested({ each: true })
  @Type(() => WorkImageDto)
  @IsOptional()
  images?: WorkImageDto[];
}

export class UpdateWorkDto {
  @IsString({ message: '标题必须是字符串' })
  @IsOptional()
  title?: string;

  @IsString({ message: 'URL标识必须是字符串' })
  @IsOptional()
  slug?: string;

  @IsString({ message: '摘要必须是字符串' })
  @IsOptional()
  summary?: string;

  @IsString({ message: '描述必须是字符串' })
  @IsOptional()
  description?: string;

  @IsString({ message: '封面图必须是字符串' })
  @IsOptional()
  coverImage?: string;

  @IsUUID('4', { message: '分类ID必须是有效的UUID' })
  @IsOptional()
  categoryId?: string | null;

  @IsString({ message: '缩略图必须是字符串' })
  @IsOptional()
  thumbnailImage?: string;

  @IsISO8601({}, { message: '拍摄日期必须是有效的ISO8601日期' })
  @IsOptional()
  shootDate?: string;

  @IsString({ message: '拍摄地点必须是字符串' })
  @IsOptional()
  location?: string;

  @IsString({ message: '相机信息必须是字符串' })
  @IsOptional()
  cameraInfo?: string;

  @IsBoolean({ message: '精选必须是布尔值' })
  @IsOptional()
  isFeatured?: boolean;

  @IsBoolean({ message: '发布状态必须是布尔值' })
  @IsOptional()
  isPublished?: boolean;

  @IsNumber({}, { message: '排序必须是数字' })
  @IsOptional()
  sortOrder?: number;

  @IsArray({ message: '组图必须是数组' })
  @ArrayMaxSize(100, { message: '单组最多100张图片' })
  @ValidateNested({ each: true })
  @Type(() => WorkImageDto)
  @IsOptional()
  images?: WorkImageDto[];
}
