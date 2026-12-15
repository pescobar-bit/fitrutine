import os
import struct
import zlib

# Guarda los iconos generados dentro de la carpeta que referencia el manifiesto.
OUTPUT_DIR = os.path.join("img", "icons")
# Colores RGB compartidos con la identidad visual de la aplicación.
DARK = (9, 9, 9)
LIME = (200, 250, 69)


def write_png(path, size):
    # Calcula el área de dibujo de la F en proporción al tamaño final del icono.
    left = int(size * 0.30)
    right = int(size * 0.72)
    top = int(size * 0.24)
    bottom = int(size * 0.76)
    middle = int(size * 0.49)
    stroke = max(12, int(size * 0.11))

    # PNG espera cada fila precedida por un byte de filtro; 0 indica fila sin filtrar.
    scanlines = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            vertical = left <= x < left + stroke and top - stroke // 2 <= y < bottom
            upper = left - stroke // 2 <= x < right and top - stroke // 2 <= y < top + stroke // 2
            middle_bar = left - stroke // 2 <= x < middle and middle - stroke // 2 <= y < middle + stroke // 2
            row.extend(LIME if vertical or upper or middle_bar else DARK)
        scanlines.append(bytes(row))

    def make_chunk(chunk_type, data):
        # Cada bloque PNG lleva su longitud y CRC para que el archivo sea verificable.
        return (
            struct.pack(">I", len(data))
            + chunk_type
            + data
            + struct.pack(">I", zlib.crc32(chunk_type + data) & 0xffffffff)
        )

    # Construye el PNG mínimo con encabezado, píxeles comprimidos y marcador final.
    png = b"\x89PNG\r\n\x1a\n"
    png += make_chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
    png += make_chunk(b"IDAT", zlib.compress(b"".join(scanlines), 9))
    png += make_chunk(b"IEND", b"")

    # Escribe los bytes en modo binario para conservar intacta la estructura PNG.
    with open(path, "wb") as file:
        file.write(png)


# Crea la carpeta si falta y genera los dos tamaños usados por la PWA.
os.makedirs(OUTPUT_DIR, exist_ok=True)
write_png(os.path.join(OUTPUT_DIR, "icon-192.png"), 192)
write_png(os.path.join(OUTPUT_DIR, "icon-512.png"), 512)
write_png(os.path.join(OUTPUT_DIR, "icon-maskable-512.png"), 512)
print("Iconos PNG creados")
