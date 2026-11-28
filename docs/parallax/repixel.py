"""Re-pixela las 5 capas del parallax sobre UNA cuadricula comun.

Cada celda de la cuadricula toma la mediana de los pixeles opacos del centro
de la celda (sin los bordes, que es donde esta el desenfoque); la celda es
opaca solo si mas de la mitad lo es. Despues se reduce la paleta para limpiar
el ruido. Resultado: PNG chiquitos (NW x NH) que la web escala por enteros.
"""
import sys
import numpy as np
from PIL import Image

NW = int(sys.argv[1]) if len(sys.argv) > 1 else 400
SRC_W, SRC_H = 1983, 793
NH = round(NW * SRC_H / SRC_W)
COLORS = 40


def repixel(path):
    a = np.asarray(Image.open(path).convert("RGBA")).astype(np.float32)
    h, w = a.shape[:2]
    cw, ch = w / NW, h / NH
    out = np.zeros((NH, NW, 4), np.uint8)
    for gy in range(NH):
        y0, y1 = gy * ch, (gy + 1) * ch
        ys = slice(int(y0 + ch * 0.2), max(int(y0 + ch * 0.2) + 1, int(y1 - ch * 0.2)))
        for gx in range(NW):
            x0, x1 = gx * cw, (gx + 1) * cw
            xs = slice(int(x0 + cw * 0.2), max(int(x0 + cw * 0.2) + 1, int(x1 - cw * 0.2)))
            cell = a[ys, xs].reshape(-1, 4)
            opaque = cell[cell[:, 3] > 128]
            if len(opaque) * 2 <= len(cell):
                continue
            out[gy, gx, :3] = np.median(opaque[:, :3], axis=0)
            out[gy, gx, 3] = 255
    return out


def quantize(rgba):
    mask = rgba[..., 3] == 255
    img = Image.fromarray(rgba[..., :3])
    q = img.quantize(COLORS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    res = np.dstack([np.asarray(q), np.where(mask, 255, 0).astype(np.uint8)])
    res[~mask] = 0
    return res


def rows_with_content(rgba):
    r = np.where((rgba[..., 3] > 0).sum(axis=1) > NW * 0.02)[0]
    return int(r.min()), int(r.max())


layers = [quantize(repixel(f"layer{i}.png")) for i in range(1, 6)]

# Cielo: la banda de remolinos ocupa solo el tercio de arriba de su imagen.
# Se baja para que su borde ondulado quede escondido detras de las montanas;
# lo que queda arriba lo rellena la web con el color del cielo y estrellas.
sky = layers[0]
s_top, s_bot = rows_with_content(sky)
m_top, _ = rows_with_content(layers[1])
band = sky[s_top : s_bot + 1]
shift_to = max(0, m_top + max(4, NH // 30) - band.shape[0])  # se tapa un poco con las montanas
new = np.zeros_like(sky)
new[max(0, shift_to) : shift_to + band.shape[0]] = band[max(0, -shift_to) :]
# Por encima de la banda: color solido del cielo (la fila de arriba de la banda),
# asi el relleno de la web empalma sin costura.
top_row = band[0]
opaque_top = top_row[top_row[:, 3] == 255][:, :3]
sky_color = np.median(opaque_top, axis=0).astype(np.uint8) if len(opaque_top) else np.array([12, 22, 52], np.uint8)
new[: max(0, shift_to)] = np.append(sky_color, 255)
# Huecos transparentes dentro/arriba de la banda: tambien color del cielo.
for y in range(max(0, shift_to), min(NH, shift_to + band.shape[0] // 2)):
    row = new[y]
    row[row[:, 3] == 0] = np.append(sky_color, 255)
layers[0] = new
print("sky color", sky_color.tolist(), "band rows", s_top, s_bot, "mountain top", m_top, "shift_to", shift_to)

for i, layer in enumerate(layers, 1):
    Image.fromarray(layer, "RGBA").save(f"pixel{NW}_layer{i}.png", optimize=True)

# Vista previa compuesta a x4, con el fondo de la pagina.
comp = Image.new("RGBA", (NW, NH), (11, 12, 16, 255))
for layer in layers:
    comp.alpha_composite(Image.fromarray(layer, "RGBA"))
comp.resize((NW * 4, NH * 4), Image.NEAREST).save(f"preview{NW}.png")
