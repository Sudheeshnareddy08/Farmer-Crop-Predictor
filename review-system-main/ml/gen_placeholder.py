#!/usr/bin/env python3
"""Generate a default product placeholder PNG."""
import os
try:
    from PIL import Image, ImageDraw
    img = Image.new('RGB', (400, 300), color=(30, 35, 54))
    draw = ImageDraw.Draw(img)
    draw.rectangle([150, 80, 250, 220], fill=(42, 48, 80), outline=(52, 61, 96), width=2)
    output_dir = os.path.join(os.path.dirname(__file__), '..', 'static', 'images')
    os.makedirs(output_dir, exist_ok=True)
    img.save(os.path.join(output_dir, 'default_product.png'))
    print("Default product image created")
except ImportError:
    # Create a minimal valid PNG using raw bytes
    import struct, zlib
    def create_png(width, height, color):
        def make_chunk(name, data):
            c = zlib.crc32(name + data) & 0xffffffff
            return struct.pack('>I', len(data)) + name + data + struct.pack('>I', c)
        signature = b'\x89PNG\r\n\x1a\n'
        ihdr = make_chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0))
        row = b'\x00' + bytes(color) * width
        raw = row * height
        idat = make_chunk(b'IDAT', zlib.compress(raw))
        iend = make_chunk(b'IEND', b'')
        return signature + ihdr + idat + iend

    output_dir = os.path.join(os.path.dirname(__file__), '..', 'static', 'images')
    os.makedirs(output_dir, exist_ok=True)
    with open(os.path.join(output_dir, 'default_product.png'), 'wb') as f:
        f.write(create_png(400, 300, [30, 35, 54]))
    print("Default product PNG created (raw)")
