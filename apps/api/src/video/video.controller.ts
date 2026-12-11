import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ZodValidationPipe } from 'nestjs-zod';
import {
  videoInput,
  videoQuery,
  videoStart,
  videoHeartbeat,
  videoTranscript,
  videoQuestion,
  type VideoInput,
  type VideoQuery,
  type VideoContext,
  type VideoHeartbeat,
  type VideoTranscriptInput,
} from '@history-learning/shared';
import { CurrentUser } from '../common/decorators/current-user';
import { Roles } from '../common/decorators/roles';
import { VideoThrottlerGuard } from './video-throttler.guard';
import type { User } from '../generated/prisma/client';
import { VideoService } from './video.service';

@Controller('videos')
export class VideoController {
  constructor(private readonly videos: VideoService) {}

  @Get()
  list(
    @CurrentUser() user: User,
    @Query(new ZodValidationPipe(videoQuery)) query: VideoQuery,
  ) {
    return this.videos.list(user, query);
  }

  @Get('options')
  options() {
    return this.videos.options();
  }

  @Get(':slug')
  detail(@CurrentUser() user: User, @Param('slug') slug: string) {
    return this.videos.detail(user, slug);
  }

  @Put(':slug/favorite')
  save(@CurrentUser() user: User, @Param('slug') slug: string) {
    return this.videos.favorite(user.id, slug, true);
  }

  @Delete(':slug/favorite')
  remove(@CurrentUser() user: User, @Param('slug') slug: string) {
    return this.videos.favorite(user.id, slug, false);
  }

  @Post(':slug/start')
  @UseGuards(VideoThrottlerGuard)
  @Throttle({ global: { limit: 24, ttl: 60000 } })
  start(
    @CurrentUser() user: User,
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(videoStart)) body: { context?: VideoContext },
  ) {
    return this.videos.start(user.id, slug, body.context);
  }

  @Post(':slug/heartbeat')
  @UseGuards(VideoThrottlerGuard)
  @Throttle({ global: { limit: 90, ttl: 60000 } })
  heartbeat(
    @CurrentUser() user: User,
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(videoHeartbeat)) body: VideoHeartbeat,
  ) {
    return this.videos.heartbeat(user.id, slug, body);
  }

  @Post(':slug/ask')
  @UseGuards(VideoThrottlerGuard)
  @Throttle({ global: { limit: 10, ttl: 60000 } })
  ask(
    @CurrentUser() user: User,
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(videoQuestion)) body: { question: string },
  ) {
    return this.videos.ask(slug, body.question, user);
  }
}

@Roles('ADMIN')
@Controller('admin/videos')
export class AdminVideoController {
  constructor(private readonly videos: VideoService) {}

  @Get()
  list(
    @CurrentUser() user: User,
    @Query(new ZodValidationPipe(videoQuery)) query: VideoQuery,
  ) {
    return this.videos.list(user, query, true);
  }

  @Get('options')
  options() {
    return this.videos.options(true);
  }

  @Get(':slug')
  detail(@CurrentUser() user: User, @Param('slug') slug: string) {
    return this.videos.detail(user, slug, true);
  }

  @Post()
  create(@Body(new ZodValidationPipe(videoInput)) input: VideoInput) {
    return this.videos.save(input);
  }

  @Patch(':slug')
  edit(
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(videoInput)) input: VideoInput,
  ) {
    return this.videos.save(input, slug);
  }

  @Put(':slug/transcript')
  transcript(
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(videoTranscript)) input: VideoTranscriptInput,
  ) {
    return this.videos.saveTranscript(slug, input);
  }
}
