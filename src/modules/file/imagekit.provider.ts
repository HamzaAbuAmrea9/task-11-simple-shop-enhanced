import ImageKit from '@imagekit/nodejs';
import { ConfigService } from '@nestjs/config';
import { EnvVariables } from 'src/types/declartion-mergin';

export const imageKitToken = 'ImageKitProvider';
export const ImageKitProvider = {
  provide: imageKitToken,
  useFactory: (configService: ConfigService<EnvVariables>) => {
    // Use optional get() instead of getOrThrow() to allow app to start without ImageKit
    return new ImageKit({
      privateKey: configService.get(
        'IMAGEKIT_PRIVATE_KEY',
        'dummy-private-key',
      ),
    });
  },
  inject: [ConfigService],
};
