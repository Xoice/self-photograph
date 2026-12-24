import { Controller, Get, Param, Query } from '@nestjs/common';
import { GalleryService } from './gallery.service';

@Controller('gallery')
export class GalleryController {
  constructor(private galleryService: GalleryService) {}

  @Get('categories')
  async getCategories() {
    // 可见性开关不对公开请求开放：隐藏分类只有 admin 接口能拿到
    return this.galleryService.getCategories(true);
  }

  @Get('works')
  async getWorks(@Query() query: Record<string, string>) {
    return this.galleryService.getWorks(query);
  }

  @Get('works/featured-images')
  async getFeaturedImages(@Query() query: Record<string, string>) {
    return this.galleryService.getFeaturedImages(query);
  }

  @Get('works/wall-items')
  async getWallItems(@Query() query: Record<string, string>) {
    return this.galleryService.getWallItems(query);
  }

  @Get('works/:slug')
  async getWorkBySlug(@Param('slug') slug: string) {
    return this.galleryService.getWorkBySlug(slug);
  }
}
