"""Upscales artwork 4x with Real-ESRGAN, so the heart's jasmine crown stays sharp when the heart is
zoomed in.

Real-ESRGAN (Wang et al. 2021; github.com/xinntao/Real-ESRGAN, BSD-3-Clause) restores detail
rather than enlarging pixels. Its network (RRDBNet) is defined here, so only its weights are
needed; they are loaded as plain tensors (weights_only), never run as code. Put them in tmp/models/:
  RealESRGAN_x4plus.pth             (v0.1.0 release, 23 blocks: general images)
  RealESRGAN_x4plus_anime_6B.pth    (v0.2.2.4 release, 6 blocks: drawn line art, 4x faster)

Usage: python scripts/upscale-art.py IN OUT [--model PATH] [--box X0 Y0 X1 Y1]
  --box upscales only that part of IN (to try a model on a crop).
Works in overlapping tiles, on the GPU when PyTorch has one, else on the processor.
"""
import argparse
import time

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image
from torch import nn


class ResidualDenseBlock(nn.Module):
    def __init__(self, feat=64, grow=32):
        super().__init__()
        self.conv1 = nn.Conv2d(feat, grow, 3, 1, 1)
        self.conv2 = nn.Conv2d(feat + grow, grow, 3, 1, 1)
        self.conv3 = nn.Conv2d(feat + 2 * grow, grow, 3, 1, 1)
        self.conv4 = nn.Conv2d(feat + 3 * grow, grow, 3, 1, 1)
        self.conv5 = nn.Conv2d(feat + 4 * grow, feat, 3, 1, 1)
        self.lrelu = nn.LeakyReLU(0.2, inplace=True)

    def forward(self, x):
        x1 = self.lrelu(self.conv1(x))
        x2 = self.lrelu(self.conv2(torch.cat((x, x1), 1)))
        x3 = self.lrelu(self.conv3(torch.cat((x, x1, x2), 1)))
        x4 = self.lrelu(self.conv4(torch.cat((x, x1, x2, x3), 1)))
        x5 = self.conv5(torch.cat((x, x1, x2, x3, x4), 1))
        return x5 * 0.2 + x


class RRDB(nn.Module):
    def __init__(self, feat=64, grow=32):
        super().__init__()
        self.rdb1 = ResidualDenseBlock(feat, grow)
        self.rdb2 = ResidualDenseBlock(feat, grow)
        self.rdb3 = ResidualDenseBlock(feat, grow)

    def forward(self, x):
        return self.rdb3(self.rdb2(self.rdb1(x))) * 0.2 + x


class RRDBNet(nn.Module):
    """Real-ESRGAN's generator at 4x."""

    def __init__(self, blocks):
        super().__init__()
        self.conv_first = nn.Conv2d(3, 64, 3, 1, 1)
        self.body = nn.Sequential(*[RRDB() for _ in range(blocks)])
        self.conv_body = nn.Conv2d(64, 64, 3, 1, 1)
        self.conv_up1 = nn.Conv2d(64, 64, 3, 1, 1)
        self.conv_up2 = nn.Conv2d(64, 64, 3, 1, 1)
        self.conv_hr = nn.Conv2d(64, 64, 3, 1, 1)
        self.conv_last = nn.Conv2d(64, 3, 3, 1, 1)
        self.lrelu = nn.LeakyReLU(0.2, inplace=True)

    def forward(self, x):
        feat = self.conv_first(x)
        feat = feat + self.conv_body(self.body(feat))
        feat = self.lrelu(self.conv_up1(F.interpolate(feat, scale_factor=2, mode='nearest')))
        feat = self.lrelu(self.conv_up2(F.interpolate(feat, scale_factor=2, mode='nearest')))
        return self.conv_last(self.lrelu(self.conv_hr(feat)))


def load(path):
    state = torch.load(path, map_location='cpu', weights_only=True)
    state = state.get('params_ema', state.get('params', state))
    blocks = 1 + max(int(key.split('.')[1]) for key in state if key.startswith('body.'))
    model = RRDBNet(blocks)
    model.load_state_dict(state, strict=True)
    return model.eval()


@torch.inference_mode()
def upscale(model, rgb, tile=192, pad=12, device='cpu', alpha=None):
    """rgb: H x W x 3 uint8. Returns 4H x 4W x 3 uint8, built from overlapping tiles. With `alpha`
    (a sheet with transparency), a tile with nothing visible on it is left out."""
    image = torch.from_numpy(rgb.astype(np.float32) / 255).permute(2, 0, 1)[None]
    _, _, h, w = image.shape
    out = torch.zeros((1, 3, h * 4, w * 4))
    tiles = [(y, x) for y in range(0, h, tile) for x in range(0, w, tile)]
    # Bare paper needs no network: a tile with nothing on it is filled with the paper's colour.
    paper = torch.from_numpy(np.median(rgb.reshape(-1, 3), axis=0).astype(np.float32) / 255)
    started = time.time()
    for done, (y, x) in enumerate(tiles):
        y0, x0 = max(0, y - pad), max(0, x - pad)
        y1, x1 = min(h, y + tile + pad), min(w, x + tile + pad)
        part = image[:, :, y0:y1, x0:x1]
        if alpha is not None:
            if alpha[y0:y1, x0:x1].max() < 60:
                continue
        elif (part - paper[None, :, None, None]).abs().max() < 10 / 255:
            out[:, :, y * 4:(y + tile) * 4, x * 4:(x + tile) * 4] = paper[None, :, None, None]
            continue
        piece = model(part.to(device)).cpu()
        # Keep only the tile's own part, without the overlap.
        oy, ox = (y - y0) * 4, (x - x0) * 4
        th, tw = (min(h, y + tile) - y) * 4, (min(w, x + tile) - x) * 4
        out[:, :, y * 4:y * 4 + th, x * 4:x * 4 + tw] = piece[:, :, oy:oy + th, ox:ox + tw]
        if done % 10 == 9 or done == len(tiles) - 1:
            elapsed = time.time() - started
            print(f'{done + 1}/{len(tiles)} tiles, {elapsed:.0f} s, about {elapsed / (done + 1) * (len(tiles) - done - 1):.0f} s left',
                  flush=True)
    return (out[0].clamp(0, 1).permute(1, 2, 0).numpy() * 255).round().astype(np.uint8)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('source')
    parser.add_argument('out')
    parser.add_argument('--model', default='tmp/models/RealESRGAN_x4plus.pth')
    parser.add_argument('--box', type=int, nargs=4)
    args = parser.parse_args()
    source = Image.open(args.source)
    rgb = np.array(source.convert('RGB'))
    alpha = np.array(source)[..., 3] if source.mode == 'RGBA' else None
    if args.box:
        x0, y0, x1, y1 = args.box
        rgb = rgb[y0:y1, x0:x1]
        alpha = None if alpha is None else alpha[y0:y1, x0:x1]
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    torch.set_num_threads(max(1, torch.get_num_threads()))
    model = load(args.model).to(device)
    Image.fromarray(upscale(model, rgb, device=device, alpha=alpha)).save(args.out)
    print(f'written to {args.out}')


if __name__ == '__main__':
    main()
