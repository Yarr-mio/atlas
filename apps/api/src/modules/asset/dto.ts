import {
  AssetParam,
  CopyAssetsInput,
  CreateAssetInput,
  ProjectParam,
} from '@polaris/schema';
import { createZodDto } from '@/common/validation/zod-dto.ts';

export class AssetProjectParamDto extends createZodDto(ProjectParam) {}
export class AssetParamDto extends createZodDto(AssetParam) {}
export class CreateAssetDto extends createZodDto(CreateAssetInput) {}
export class CopyAssetsDto extends createZodDto(CopyAssetsInput) {}
