// The ayah's picture cards to Android's share sheet, all at once (modules/share-images).

import { requireNativeModule } from 'expo';

const ShareImages = requireNativeModule<{ share(uris: readonly string[]): void }>('ShareImages');

/** Opens the share sheet with the PNGs at `uris` (file:// in the cache's share/ folder), in order. */
export function shareImages(uris: readonly string[]): void {
  ShareImages.share(uris);
}
