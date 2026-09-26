import { Controller, Post, Get, Patch, Delete, Param, Query, Body, UseGuards, UseInterceptors, UploadedFile, ParseUUIDPipe } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { MediaService } from './media.service';
import { UploadMediaDto, RenameMediaDto } from './dto/media.dto';
import { UploadCleanupInterceptor } from './upload-cleanup.filter';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('admin/media')
@UseGuards(JwtAuthGuard)
export class AdminMediaController {
  constructor(private mediaService: MediaService) {}

  @Post('upload')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @UseInterceptors(FileInterceptor('file'), UploadCleanupInterceptor)
  async upload(@UploadedFile() file: Express.Multer.File, @CurrentUser() user: { id: string }, @Body() body: UploadMediaDto) {
    return this.mediaService.upload(file, user.id, body?.customName);
  }

  @Get()
  async getMediaList(@Query('page') page?: string, @Query('pageSize') pageSize?: string, @Query('type') type?: string, @Query('q') q?: string) {
    return this.mediaService.getMediaList({
      page: page ? parseInt(page) : 1,
      pageSize: pageSize ? parseInt(pageSize) : 20,
      type,
      q,
    });
  }

  @Post('generate-variants')
  @Throttle({ default: { limit: 1, ttl: 60000 } })
  async generateVariants() {
    return this.mediaService.generateMissingVariants();
  }

  @Patch(':id/rename')
  async renameMedia(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RenameMediaDto) {
    return this.mediaService.renameMedia(id, dto.fileName);
  }

  @Delete(':id')
  async deleteMedia(@Param('id', ParseUUIDPipe) id: string) {
    return this.mediaService.deleteMedia(id);
  }
}
