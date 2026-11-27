"""Bake the phone download variants from the original island. Requires NumPy and Pillow."""
import gzip
import io
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
catalog = {}


def compact_json(value):
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False).encode()


def save(name, data, *, packed=False, filename=None):
    path = "phone/" + (filename or name)
    if packed:
        path += ".gz.bin"
        data = gzip.compress(data, compresslevel=7, mtime=0)
    target = ASSETS / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    catalog[name] = {"gzip" if packed else "path": path, "size": len(data)}


def metadata(name):
    return json.loads((ASSETS / name).read_bytes())


def terrain():
    name = "terrain/meta.json"
    meta = metadata(name)
    n = meta["n"]
    grid = np.fromfile(ASSETS / "terrain/height.u16", dtype="<u2").reshape(n, n)
    # Average each 2x2 footprint so texel centres still align with CPU collision queries.
    heights = grid.reshape(n // 2, 2, n // 2, 2).mean(axis=(1, 3))
    heights = np.clip(np.rint(heights / 4) * 4, 0, 65535).astype("<u2").ravel()
    delta = np.diff(heights, prepend=np.uint16(0)).astype("<u2")
    save("terrain/height.u16", delta.tobytes(), packed=True)
    meta.update(n=n // 2, cell=meta["cell"] * 2, heightEncoding="delta16")
    save(name, compact_json(meta))


def webp(image, edge, quality=None):
    image.thumbnail((edge, edge), Image.Resampling.LANCZOS)
    out = io.BytesIO()
    image.save(out, format="WEBP", lossless=quality is None, quality=quality or 90,
               method=5, exact=True)
    return out.getvalue()


def surface_textures():
    # Splat includes the flower species channel. Keep the original, lossless map.
    # Each light-map channel stores independent data, including RGB under zero alpha.
    with Image.open(ASSETS / "terrain/light.png") as image:
        bands = [band.resize((2048, 2048), Image.Resampling.BOX) for band in image.split()]
        out = io.BytesIO()
        Image.merge("RGBA", bands).save(out, format="PNG", optimize=True)
        save("terrain/light.png", out.getvalue())
    with Image.open(ASSETS / "terrain/tint.png") as image:
        save("terrain/tint.png", webp(image, 1024, 90), filename="terrain/tint.webp")
    for folder, size in [("textures", 768), ("town/tex", 512)]:
        path = f"{folder}/materials.json"
        meta = metadata(path)
        meta["size"] = min(size, meta["size"])
        save(path, compact_json(meta))
        for name in meta["order"]:
            for channel, quality in [("c", 88), ("n", 92)]:
                path = f"{folder}/{name}_{channel}.webp"
                with Image.open(ASSETS / path) as image:
                    original_size = image.size
                    if image.mode == "RGBA" and image.width > meta["size"]:
                        # Colour tiles pack a material parameter into alpha as well.
                        side = (meta["size"], meta["size"])
                        image = Image.merge("RGBA", [band.resize(side, Image.Resampling.LANCZOS)
                                                     for band in image.split()])
                    encoded = webp(image, meta["size"], quality)
                    if image.size != original_size or len(encoded) < (ASSETS / path).stat().st_size:
                        save(path, encoded)


def town(name):
    path = f"town/{name}"
    meta = metadata(path + ".json")
    original = (ASSETS / (path + ".bin")).read_bytes()
    output = bytearray()

    def append(data):
        offset = len(output)
        output.extend(data)
        output.extend(bytes(-len(output) % 4))
        return offset

    # Keep collision grids and delivery pad metadata at full precision.
    for solid in meta["solids"]:
        start = solid["offset"]
        solid["offset"] = append(original[start:start + solid["nx"] * solid["nz"] * 2])
    for group in ["chunks", "floaters", "spinners"]:
        for mesh in meta.get(group, []):
            low, mid, high = mesh["index"]
            count = (mid or high) if group == "chunks" else high
            indices = np.frombuffer(original, "<u4" if mesh["index32"] else "<u2", count, mesh["idx"])
            used, remap = np.unique(indices, return_inverse=True)
            for attr, stride in [("pos", 8), ("nrm", 4), ("uv", 4), ("col", 4)]:
                data = np.frombuffer(original, np.uint8, mesh["verts"] * stride, mesh[attr])
                mesh[attr] = append(data.reshape(-1, stride)[used].tobytes())
            mesh["verts"] = len(used)
            mesh["index32"] = len(used) > 65535
            mesh["idx"] = append(remap.astype("<u4" if mesh["index32"] else "<u2").tobytes())
            mesh["index"] = [low, mid, count]
    meta["bytes"] = len(output)
    save(path + ".json", compact_json(meta))
    save(path + ".bin", output, packed=True)


def model(name):
    # Preserve geometry, UVs, wind weights and the original material assignments.
    # Quantize float precision before gzip; the browser still receives a standard GLB.
    path = f"models/{name}.glb"
    source = (ASSETS / path).read_bytes()
    json_length = struct.unpack_from("<I", source, 12)[0]
    gltf = json.loads(source[20:20 + json_length])
    binary = source[28 + json_length:]
    views = gltf["bufferViews"]
    data = [binary[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]] for v in views]
    for mesh in gltf["meshes"]:
        for primitive in mesh["primitives"]:
            for key, index in primitive["attributes"].items():
                accessor = gltf["accessors"][index]
                if accessor["componentType"] != 5126:
                    continue
                view = accessor["bufferView"]
                values = np.frombuffer(data[view], "<f4")
                scale = {"_WIND": 255, "NORMAL": 1024, "TANGENT": 1024}.get(key, 8192)
                rounded = np.rint(values * scale) / scale
                data[view] = rounded.astype("<f4").tobytes()
                if key == "POSITION":
                    xyz = rounded.reshape(-1, 3)
                    accessor.update(min=xyz.min(axis=0).tolist(), max=xyz.max(axis=0).tolist())
    for image in gltf["images"]:
        view = image["bufferView"]
        with Image.open(io.BytesIO(data[view])) as bitmap:
            encoded = webp(bitmap, 1024, 90)
        if len(encoded) < len(data[view]):
            data[view] = encoded
    payload = bytearray()
    for view, chunk in zip(views, data):
        view.update(byteOffset=len(payload), byteLength=len(chunk))
        payload.extend(chunk)
        payload.extend(bytes(-len(payload) % 4))
    gltf["buffers"][0]["byteLength"] = len(payload)
    header = compact_json(gltf)
    header += b" " * (-len(header) % 4)
    total = 28 + len(header) + len(payload)
    glb = struct.pack("<4sIII4s", b"glTF", 2, total, len(header), b"JSON") + header
    glb += struct.pack("<I4s", len(payload), b"BIN\0") + payload
    save(path, glb, packed=True)


if __name__ == "__main__":
    terrain()
    surface_textures()
    for entry in metadata("town/index.json")["towns"]:
        town(entry["id"])
    for name in ["rider", "rider_stand", *metadata("terrain/props.json")]:
        model(name)
    manifest = ROOT / "src/core/phone-assets.js"
    manifest.write_bytes(b"// Generated by tools/bake-phone.py\nexport default " +
                         json.dumps(catalog, indent=2, sort_keys=True).encode() + b";\n")
    print(f"Baked {len(catalog)} phone resources.")
