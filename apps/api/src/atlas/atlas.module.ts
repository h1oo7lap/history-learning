import { Module } from '@nestjs/common';
import { AtlasController } from './atlas.controller';
import { AdminAtlasController } from './admin-atlas.controller';
import { AtlasService } from './atlas.service';

@Module({
  controllers: [AtlasController, AdminAtlasController],
  providers: [AtlasService],
  exports: [AtlasService],
})
export class AtlasModule {}
