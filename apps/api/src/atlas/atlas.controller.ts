import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public';
import { AtlasService } from './atlas.service';

@ApiTags('Atlas')
@Public()
@Controller('atlas')
export class AtlasController {
  constructor(private readonly atlasService: AtlasService) {}

  @Get()
  @ApiOperation({
    summary: 'Get Atlas timeline, scenes, portraits, relations and family trees (public)',
  })
  async getOverview() {
    return this.atlasService.getOverview();
  }

  @Get('profile')
  @ApiOperation({
    summary: 'Get Atlas profile, related lessons and knowledge graph links (public)',
  })
  @ApiQuery({ name: 'kind', required: true, enum: ['character', 'event', 'period'] })
  @ApiQuery({ name: 'name', required: false, type: String })
  @ApiQuery({ name: 'id', required: false, type: String })
  async profile(
    @Query('kind') kind: string,
    @Query('name') name?: string,
    @Query('id') idQuery?: string,
  ) {
    return this.atlasService.getProfile(kind, name, idQuery);
  }
}
